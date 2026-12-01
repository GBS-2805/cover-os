#!/usr/bin/env python3
"""Rewrite an APK/ZIP deterministically.

Entries are sorted by name, timestamps fixed to 1980-01-01, extra fields and
permissions normalised, and each entry keeps its original compression method
(so resources.arsc stays uncompressed, as Android requires). Deflate uses a
fixed level. Two runs over the same inputs produce identical bytes.
"""
import sys
import zipfile

FIXED_TIME = (1980, 1, 1, 0, 0, 0)


def main() -> int:
    if len(sys.argv) != 3:
        print("usage: normalize-apk.py <in.apk> <out.apk>", file=sys.stderr)
        return 2
    src, dst = sys.argv[1], sys.argv[2]
    with zipfile.ZipFile(src) as zin:
        entries = sorted(zin.infolist(), key=lambda info: info.filename)
        with zipfile.ZipFile(dst, "w", allowZip64=True) as zout:
            for info in entries:
                data = zin.read(info.filename)
                zi = zipfile.ZipInfo(info.filename, date_time=FIXED_TIME)
                zi.create_system = 0
                zi.external_attr = 0
                zi.internal_attr = 0
                zi.compress_type = zipfile.ZIP_STORED if info.is_dir() else info.compress_type
                kwargs = {"compress_type": zi.compress_type}
                if zi.compress_type == zipfile.ZIP_DEFLATED:
                    kwargs["compresslevel"] = 9
                zout.writestr(zi, data, **kwargs)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
