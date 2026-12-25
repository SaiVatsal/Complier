"""Create private, test-only Windows signatures. No certificate store changes."""
import argparse
import hashlib
import importlib.util
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

spec = importlib.util.spec_from_file_location('signing',Path(__file__).with_name('android-release.py'))
signing = importlib.util.module_from_spec(spec)
spec.loader.exec_module(signing)

root = Path(__file__).resolve().parents[1]
work = root/'.local/internal-win'
staging = root/'.local/internal-win-sign-staging'
output = root/'release/internal-windows'
folder = Path(os.environ['LOCALAPPDATA'])/'Complierz/Signing/WindowsInternal'
store = folder/'internal.p12'
alias = 'complierz-internal'
public = output/'Complierz-Internal.cer'
pem = folder/'public.pem'
tool = os.environ.get('COMPLIERZ_OSSLSIGNCODE') or 'osslsigncode'

def certificate(password, initialize):
    env = dict(os.environ, INTERNAL_WIN_SECRET=password)
    options = ['-alias',alias,'-keystore',store,'-storetype','PKCS12','-storepass:env','INTERNAL_WIN_SECRET']
    if initialize:
        subprocess.run(['keytool','-genkeypair',*options,'-keypass:env','INTERNAL_WIN_SECRET',
            '-keyalg','RSA','-keysize','3072','-validity','1095','-sigalg','SHA256withRSA',
            '-ext','KU:critical=digitalSignature','-ext','EKU=codeSigning',
            '-dname','CN=Complierz Internal Test Only','-noprompt'],env=env,check=True)
    der = subprocess.check_output(['keytool','-exportcert',*options],env=env)
    if public.exists() and public.read_bytes() != der:
        raise SystemExit('Internal signing certificate has changed.')
    public.write_bytes(der)
    pem.write_bytes(subprocess.check_output(['keytool','-exportcert','-rfc',*options],env=env))

def sign(path,password):
    path = path.resolve()
    # NSIS stages the portable launcher helper in TEMP before packaging.
    helper = (path.is_relative_to(staging) and path.name == 'elevate.exe'
              and hashlib.sha256(path.read_bytes()).hexdigest() ==
              '9b1fbf0c11c520ae714af8aa9af12cfd48503eedecd7398d8992ee94d1b4dc37')
    if not (path.is_relative_to(work) or path.is_relative_to(output) or helper) or path.suffix.lower() != '.exe':
        raise SystemExit('Refusing to sign outside the internal build directories.')
    with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
        signed = Path(tmp)/'signed.exe'
        subprocess.run([tool,'sign','-pkcs12',store,'-readpass','-','-h','sha256',
                        '-n','Complierz internal test','-in',path,'-out',signed],
                       input=(password+'\n').encode('ascii'),check=True)
        digest = hashlib.sha256(public.read_bytes()).hexdigest()
        subprocess.run([tool,'verify','-CAfile',pem,'-require-leaf-hash','sha256:'+digest,
                        '-in',signed],check=True)
        os.replace(signed,path)
    print('Verified internal signature:',path,flush=True)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--initialize',action='store_true')
    parser.add_argument('--sign',type=Path)
    args = parser.parse_args()
    if args.initialize and (folder.exists() or public.exists()):
        raise SystemExit('Existing Windows test identity will not be overwritten.')
    if args.initialize and args.sign:
        raise SystemExit('Use --initialize for the first complete build only.')
    password = signing.local_password(folder,args.initialize)
    if args.sign:
        sign(args.sign,password)
        return
    os.chdir(root)
    output.mkdir(parents=True,exist_ok=True)
    certificate(password,args.initialize)
    shutil.copytree(root/'release/win-unpacked',work,dirs_exist_ok=True)
    sign(work/'Complierz.exe',password)
    staging.mkdir(parents=True,exist_ok=True)
    env = dict(os.environ,ELECTRON_BUILDER_COMPRESSION_LEVEL='3',COMPLIERZ_PYTHON=sys.executable,
               TEMP=str(staging),TMP=str(staging))
    subprocess.run(['node','node_modules/electron-builder/cli.js','--prepackaged',work,
                    '--config','desktop/internal.yml','--win','--x64','--publish','never'],env=env,check=True)

if __name__ == '__main__':
    main()
