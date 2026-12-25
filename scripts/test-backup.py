"""Windows-only round-trip inside a disposable, user-restricted subdirectory."""
import importlib.util
import os
from pathlib import Path
import secrets
from tempfile import TemporaryDirectory

spec = importlib.util.spec_from_file_location('backup',Path(__file__).with_name('android-backup.py'))
manager = importlib.util.module_from_spec(spec)
spec.loader.exec_module(manager)
folder = Path(os.environ['LOCALAPPDATA']) / 'Complierz/Signing/Android'
with TemporaryDirectory(dir=folder) as temp:
    root = Path(temp)
    file = root/'copy.p12'
    restored = root/'restored'
    secret = secrets.token_urlsafe(36)
    manager.backup(folder,file,secret)
    manager.restore(restored,file,secret)
    manager.confirm(restored/'release.p12',manager.signing.local_password(restored,False))
    try:
        manager.restore(restored,file,secret)
    except SystemExit as refusal:
        assert 'overwrit' in str(refusal)
    else:
        raise RuntimeError('Existing identity was not protected.')
    print('Backup, restore, pin match and overwrite refusal passed.')
