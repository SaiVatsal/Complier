"""Create or restore a password-protected, portable PKCS#12 using the original signing key."""
import argparse
import getpass
import importlib.util
import os
from pathlib import Path
import subprocess
import tempfile

spec = importlib.util.spec_from_file_location('signing',Path(__file__).with_name('android-release.py'))
signing = importlib.util.module_from_spec(spec)
spec.loader.exec_module(signing)
base = Path(__file__).resolve().parents[1]
pin = base/'android/release.cer'
alias = 'complierz-release'

def confirm(store, password):
    raw = subprocess.check_output(['keytool','-exportcert','-keystore',store,'-alias',alias,
        '-storepass:env','STORE_SECRET'],env=dict(os.environ,STORE_SECRET=password))
    if raw != pin.read_bytes():
        raise SystemExit('The selected key does not match the pinned Android certificate.')

def transfer(source, current, target, new):
    if target.exists():
        raise SystemExit('Refusing to replace an existing file.')
    confirm(source,current)
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        store = Path(tmp)/'backup.p12'
        subprocess.run(['keytool','-importkeystore','-srckeystore',source,'-srcalias',alias,
            '-srcstoretype','PKCS12','-destkeystore',store,'-deststoretype','PKCS12',
            '-srcstorepass:env','CURRENT_SECRET','-deststorepass:env','NEW_SECRET','-noprompt'],
            env=dict(os.environ,CURRENT_SECRET=current,NEW_SECRET=new),check=True)
        confirm(store,new)
        # Windows refuses rename if the user has created the target in the meantime.
        store.rename(target)

def backup(folder,destination,password):
    transfer(folder/'release.p12',signing.local_password(folder,False),destination,password)

def restore(folder,source,password):
    if folder.exists():
        raise SystemExit('Refusing to overwrite an existing signing directory.')
    confirm(source,password)
    local = signing.local_password(folder,True)
    transfer(source,password,folder/'release.p12',local)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('mode',choices=['backup','restore'])
    parser.add_argument('file',type=Path)
    args = parser.parse_args()
    location = Path(os.environ['LOCALAPPDATA'])/'Complierz/Signing/Android'
    if args.file.resolve().is_relative_to(base) or args.file.suffix.lower() != '.p12':
        raise SystemExit('Choose a .p12 path outside this project.')
    secret = getpass.getpass('Portable backup password: ')
    if args.mode == 'backup':
        if len(secret) < 20 or not secret.isascii() or secret != getpass.getpass('Confirm password: '):
            raise SystemExit('Use at least 20 ASCII characters and enter the same password twice.')
        backup(location,args.file,secret)
    else:
        restore(location,args.file,secret)
    print('Completed. Certificate matches android/release.cer.')
