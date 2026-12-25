"""Package sources without credentials, local app state, dependencies or build output."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

target = Path('release/Complierz-Source-1.0.0.zip')
target.parent.mkdir(exist_ok=True)
files = [Path(name) for name in (
    'README.md', '.gitignore', '.dockerignore', 'Dockerfile', 'compose.yaml',
    'package.json', 'package-lock.json', 'android/.gitignore',
    'android/build.gradle', 'android/settings.gradle', 'android/gradle.properties', 'android/release.cer',
    'android/gradlew', 'android/gradlew.bat', 'android/app/build.gradle')]
for folder in ('.github', 'android/gradle', 'android/app/src', 'web', 'desktop',
               'server', 'scripts', 'engine', 'test', 'licenses', 'docs', 'reports'):
    files.extend(p for p in Path(folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts)
assert all(p.suffix.lower() not in {'.jks','.keystore','.env','.pem','.key','.pyc','.p12','.pfx','.dpapi'}
           and not p.name.startswith('.env') and not p.is_symlink() for p in files)
with ZipFile(target,'w',ZIP_DEFLATED) as z:
    for file in sorted(files):
        z.write(file,file.as_posix())
with ZipFile(target) as z:
    assert z.testzip() is None
    assert all(z.read(p.as_posix()) == p.read_bytes() for p in files)
    print(len(z.namelist()),'source files verified against workspace')
