"""Check internal-test Authenticode signatures with an explicit, process-only test certificate."""
import hashlib
import os
from pathlib import Path
import shutil
import ssl
import struct
import subprocess
import tempfile
import zlib

out = Path('release/internal-windows')
cert = (out/'Complierz-Internal.cer').read_bytes()
digest = hashlib.sha256(cert).hexdigest()
tool = os.environ.get('COMPLIERZ_OSSLSIGNCODE','osslsigncode')
archiver = os.environ.get('COMPLIERZ_7ZA','7za')

def check(condition,reason):
    if not condition:
        raise SystemExit(reason)

def verify(file):
    result = subprocess.run([tool,'verify','-CAfile',pem,'-require-leaf-hash','sha256:'+digest,'-in',file],
        capture_output=True,text=True)
    check(result.returncode == 0,result.stdout+result.stderr)
    print(file.name, 'internal Authenticode verification passed')

with tempfile.TemporaryDirectory() as directory:
    pem = Path(directory)/'internal.pem'
    pem.write_text(ssl.DER_cert_to_PEM_cert(cert),encoding='ascii')
    print('Testing only against leaf SHA-256',digest)
    for kind in ('Setup','Portable'):
        file = out/f'Complierz-Internal-{kind}-1.0.0-x64.exe'
        verify(file)
        data = file.read_bytes()
        offset = data.index(b'NullsoftInst')-8
        flags,signature,_,_,length = struct.unpack_from('<II12sII',data,offset)
        check(signature == 0xdeadbeef and offset+length <= len(data),'Invalid NSIS extent')
        if kind == 'Setup':
            end = offset+length
            check(not flags & 4 and zlib.crc32(data[512:end-4]) == int.from_bytes(data[end-4:end],'little'),
                  'Bad installer CRC')
            pos = data.index(bytes.fromhex('377abcaf271c'))
            _,skip,size,_ = struct.unpack_from('<IQQI',data,pos+8)
            payload = Path(directory)/'installer.7z'
            payload.write_bytes(data[pos:pos+32+skip+size])
            subprocess.run([archiver,'t',payload],check=True,stdout=subprocess.DEVNULL)
            subprocess.run([archiver,'x',payload,'-o'+directory,'-y','Complierz.exe','resources/app.asar'],
                           check=True,stdout=subprocess.DEVNULL)
            verify(Path(directory)/'Complierz.exe')
            asar = Path(directory)/'resources/app.asar'
            check(asar.read_bytes()==Path('release/win-unpacked/resources/app.asar').read_bytes(),
                  'Installed app.asar differs from the tested app')
            print('Installer CRC, embedded 7z and ASAR match passed')
print('Public Windows trust is separate and was not granted.')
