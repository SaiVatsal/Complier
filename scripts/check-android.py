"""Verify the release signer, package metadata and archived resources without a private key."""
import argparse
import hashlib
import os
from pathlib import Path
import re
import subprocess
import tempfile
from zipfile import ZipFile

def check(ok, reason):
    if not ok:
        raise SystemExit(reason)

def command(*args):
    result = subprocess.run([str(x) for x in args], stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, encoding='utf-8', errors='replace')
    check(result.returncode == 0, result.stdout or f'{args[0]} failed')
    return result.stdout

def verify(apk, bundle, bundletool):
    certificate = Path("android/release.cer")
    check(apk.is_file() and bundle.is_file(), "Both release artifacts are required.")
    check(certificate.is_file(), "Pinned Android release certificate is missing.")
    fingerprint = hashlib.sha256(certificate.read_bytes()).hexdigest()
    print('Pinned certificate SHA-256', fingerprint)
    tools = Path(os.environ.get('ANDROID_HOME', '')) / 'build-tools' / '35.0.0'
    jars = tools / 'lib' / 'apksigner.jar'
    check(jars.is_file(), 'Set ANDROID_HOME to an SDK with build tools 35.0.0.')
    check(bundletool.is_file(), 'Provide the bundletool JAR.')
    output = command('java','-jar',jars,'verify','--verbose','--print-certs', apk)
    signers = re.findall(r'Signer #\d+ certificate SHA-256 digest: ([0-9a-f]+)', output)
    check(signers == [fingerprint], "APK signer mismatch")
    for scheme in (2, 3):
        check(re.search(rf'Verified using v{scheme} scheme .*: true',output), f'No v{scheme} APK signature')
    command(tools / 'zipalign', '-c', '-P', '16', '4', apk)
    metadata = command(tools / 'aapt', 'dump', 'badging', apk)
    check("package: name='dev.complierz.app' versionCode='1' versionName='1.0.0'" in metadata, 'Unexpected APK identity')
    check('application-debuggable' not in metadata, 'Debuggable release APK')
    check("sdkVersion:'26'" in metadata and "targetSdkVersion:'36'" in metadata,'Unexpected Android SDK levels')
    print('APK verified, v2 and v3 signatures, alignment, release manifest and SDK levels')
    with tempfile.TemporaryDirectory() as tmp:
        store = Path(tmp) / 'public.p12'
        command('keytool','-importcert','-noprompt','-keystore',store,'-storepass','public-only',
                '-alias','pinned','-file',certificate)
        command('jarsigner','-verify','-strict','-keystore',store,'-storepass','public-only',bundle,'pinned')
    command('java','-jar',bundletool,'validate','--bundle='+str(bundle))
    xml = command('java','-jar',bundletool,'dump','manifest','--bundle='+str(bundle),'--module=base')
    for field in ('package="dev.complierz.app"', 'android:versionCode="1"', 'android:versionName="1.0.0"'):
        check(field in xml, 'Unexpected AAB manifest: ' + field)
    check('android:debuggable="true"' not in xml, 'Debuggable bundle')
    print('AAB verified with strict JAR verification against pinned certificate and bundletool')
    assets = [f for f in Path("dist").iterdir() if f.is_file()]
    check({'app.js','index.html','worker.js','lua.wasm','python.wasm'} <= {f.name for f in assets}, 'Missing web assets')
    for file, prefix in [(apk,'assets/'),(bundle,'base/assets/')]:
        with ZipFile(file) as z:
            check(z.testzip() is None, 'Bad archive CRC')
            check(len(z.namelist()) == len(set(z.namelist())), 'Duplicate archive entries')
            for item in assets:
                check(z.read(prefix+item.name) == item.read_bytes(), 'Asset mismatch: '+item.name)
        print(file.name, len(assets), 'verified assets', hashlib.sha256(file.read_bytes()).hexdigest())

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--apk',type=Path, default=Path('release/Complierz-1.0.0-release.apk'))
    parser.add_argument('--aab',type=Path, default=Path('release/Complierz-1.0.0-release.aab'))
    parser.add_argument('--bundletool',type=Path, required=True)
    args = parser.parse_args()
    verify(args.apk,args.aab,args.bundletool)
