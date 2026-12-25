"""Windows release signing. Use --initialize exactly once, only for a new application."""
import argparse
import ctypes
from ctypes import wintypes
import hashlib
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import sys

class Blob(ctypes.Structure):
    _fields_ = [("length",wintypes.DWORD),("ptr",ctypes.c_void_p)]

def protect(data, *, decrypt=False):
    """Use current-user Windows DPAPI, without machine-wide or UI flags."""
    buf = ctypes.create_string_buffer(data)
    source = Blob(len(data),ctypes.cast(buf,ctypes.c_void_p))
    output = Blob()
    crypt = ctypes.WinDLL('crypt32',use_last_error=True)
    fn = crypt.CryptUnprotectData if decrypt else crypt.CryptProtectData
    if not fn(ctypes.byref(source),None,None,None,None,1,ctypes.byref(output)):
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        return ctypes.string_at(output.ptr,output.length)
    finally:
        ctypes.memset(output.ptr,0,output.length)
        ctypes.windll.kernel32.LocalFree(ctypes.c_void_p(output.ptr))

def private_directory(folder):
    folder.mkdir(parents=True,exist_ok=False)
    subprocess.run(['icacls',str(folder),'/inheritance:r','/grant:r',
        os.environ['USERDOMAIN']+'\\'+os.environ['USERNAME']+':(OI)(CI)F',
        '*S-1-5-18:(OI)(CI)F'],check=True,stdout=subprocess.DEVNULL)

def local_password(folder,initialize):
    encrypted = folder / 'password.dpapi'
    if initialize:
        private_directory(folder)
        password = secrets.token_urlsafe(36).encode('ascii')
        encrypted.write_bytes(protect(password))
        if protect(encrypted.read_bytes(),decrypt=True) != password:
            raise SystemExit('DPAPI round-trip failed.')
    return protect(encrypted.read_bytes(),decrypt=True).decode('ascii')

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--initialize',action='store_true',help='First release only, refuses to replace an existing identity')
    parser.add_argument('--offline',action='store_true')
    parser.add_argument('--bundletool',required=True,type=Path)
    parser.add_argument('--device',help='Optional serial for generating a test split APK set')
    args = parser.parse_args()
    if sys.platform != 'win32':
        raise SystemExit('This local key manager requires Windows. See docs/RELEASE.md for CI.')
    base = Path(__file__).resolve().parents[1]
    os.chdir(base)
    pin = base / 'android/release.cer'
    folder = Path(os.environ['LOCALAPPDATA']) / 'Complierz/Signing/Android'
    if folder.resolve().is_relative_to(base):
        raise SystemExit('Signing directory must be outside the project.')
    store = folder / 'release.p12'
    if args.initialize and (pin.exists() or folder.exists()):
        raise SystemExit('Refusing to replace an existing release identity.')
    if not args.initialize and not (store.is_file() and pin.is_file()):
        raise SystemExit('Restore the original release identity before signing.')
    if not args.bundletool.is_file() or not os.environ.get('ANDROID_HOME') or not os.environ.get('JAVA_HOME'):
        raise SystemExit('Provide JAVA_HOME, ANDROID_HOME and the bundletool JAR.')
    if hashlib.sha256(args.bundletool.read_bytes()).hexdigest() != 'a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29':
        raise SystemExit('Expected the verified bundletool 1.18.3 binary.')
    alias = 'complierz-release'
    password = local_password(folder,args.initialize)
    env = dict(os.environ, COMPLIERZ_KEYSTORE=str(store),COMPLIERZ_KEY_ALIAS=alias,
               COMPLIERZ_STORE_PASSWORD=password,COMPLIERZ_KEY_PASSWORD=password)
    keyopts = ['-alias',alias,'-keystore',store,'-storetype','PKCS12','-storepass:env','COMPLIERZ_STORE_PASSWORD']
    if args.initialize:
        subprocess.run(['keytool','-genkeypair',*keyopts,'-keypass:env','COMPLIERZ_KEY_PASSWORD',
            '-keyalg','RSA','-keysize','4096','-sigalg','SHA256withRSA','-validity','10958',
            '-dname','CN=Complierz Android Release','-noprompt'],env=env,check=True)
    cert = subprocess.check_output(['keytool','-exportcert',*keyopts],env=env)
    if args.initialize:
        with pin.open('xb') as out:
            out.write(cert)
    if cert != pin.read_bytes():
        raise SystemExit('Release certificate differs from android/release.cer.')
    print('Signing identity',hashlib.sha256(cert).hexdigest(),flush=True)
    subprocess.run([base / 'android/gradlew.bat','-p','android','--no-daemon','--no-configuration-cache',
        '--no-build-cache','--console=plain',*(['--offline'] if args.offline else []),
        ':app:assembleRelease',':app:bundleRelease',':app:lintRelease'],check=True,env=env)
    outputs = base / 'android/app/build/outputs'
    apk = outputs/'apk/release/app-release.apk'
    aab = outputs/'bundle/release/app-release.aab'
    subprocess.run([sys.executable,'scripts/check-android.py','--apk',apk,'--aab',aab,
                    '--bundletool',args.bundletool],check=True)
    out = base / 'release'
    out.mkdir(exist_ok=True)
    shutil.copyfile(apk,out/'Complierz-1.0.0-release.apk')
    shutil.copyfile(aab,out/'Complierz-1.0.0-release.aab')
    shutil.copyfile(pin,out/'Complierz-Android-Release.cer')
    if args.device:
        Path('.local').mkdir(exist_ok=True)
        # Hand the password directly to the library inside the JVM.
        subprocess.run(['java','-cp',args.bundletool,'scripts/BuildApks.java','build-apks','--bundle='+str(aab),
            '--ks='+str(store),'--ks-key-alias='+alias,'--connected-device','--device-id='+args.device,
            '--overwrite','--output=.local/device.apks'],env=env,check=True)

if __name__ == '__main__':
    main()
