"""Check release integrity and compare packaged assets to the local web build."""
import hashlib
import struct
import zlib
from pathlib import Path
from zipfile import ZipFile

release = Path("release")
assets = {item.name: item.read_bytes() for item in Path("dist").iterdir() if item.is_file()}
assert {"index.html", "app.js", "python.wasm", "worker.js"} <= assets.keys()

for name, root in [("Complierz-1.0.0-release.apk", "assets/"), ("Complierz-1.0.0-release.aab", "base/assets/"),
                   ("Complierz-Web-1.0.0.zip", "")]:
    package = release / name
    with ZipFile(package) as archive:
        assert archive.testzip() is None
        for name, data in assets.items():
            assert archive.read(root + name) == data, name
    print(package.name, len(assets), "matching assets, CRC OK")

for name in ["Setup", "Portable"]:
    package = next(release.glob("Complierz-" + name + "-*.exe"))
    data = package.read_bytes()
    assert data[:2] == b"MZ"
    offset = struct.unpack_from("<I", data, 60)[0]
    assert data[offset:offset+4] == b"PE\x00\x00"
    header = data.index(b"NullsoftInst") - 8
    flags, signature, _, _, total = struct.unpack_from("<II12sII", data, header)
    assert signature == 0xDEADBEEF and header + total == len(data)
    if name == "Setup":
        assert not flags & 4
        assert zlib.crc32(data[512:-4]) == int.from_bytes(data[-4:], "little"), "NSIS CRC"
        print(package.name, "PE and NSIS CRC OK")
    else:
        # electron-builder's portable.nsi explicitly sets CRCCheck off.
        assert flags & 4
        print(package.name, "PE and NSIS length OK, CRC disabled by portable template")
    # The setup embeds an uncompressed 7z stream. Read its declared extent.
    if name == "Setup":
        pos = data.index(bytes.fromhex("377abcaf271c"))
        checksum, skip, size, next_crc = struct.unpack_from("<IQQI", data, pos+8)
        assert zlib.crc32(data[pos+12:pos+32]) == checksum
        end = pos+32+skip+size
        assert zlib.crc32(data[end-size:end]) == next_crc
        assert end <= len(data) and end-pos > 100000000
        Path(".local").mkdir(exist_ok=True)
        Path(".local/installer-payload.7z").write_bytes(data[pos:end])
        print("Extracted setup payload for independent archive check", end-pos, "bytes")

for file in sorted(release.rglob("Complierz-*")):
    if file.suffix in {".exe", ".apk", ".aab", ".zip", ".cer"}:
        with file.open("rb") as source:
            print(hashlib.file_digest(source, "sha256").hexdigest(), file.relative_to(release).as_posix())
