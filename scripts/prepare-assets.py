#!/usr/bin/env python3
"""Build the committed Lumen asset shelf from recorded source metadata.

This is an authoring-time script, not a runtime dependency. It downloads the
four OFL font files, their licence texts and six public-domain wallpapers,
then derives the cover/inner/thumb crops and generated patterns. Outputs and
the manifest are committed, so the app never fetches an asset at run time.

Pass --rehash after re-encoding a committed asset: it recomputes the recorded
size, digest and dimensions from the files on disk without downloading or
re-cropping anything, so the manifest cannot drift from the shelf.

Requires Python 3.10+, Pillow with WebP and AVIF support. The committed shelf
uses AVIF for cover/inner wallpapers, WebP for thumbnails and SVG for patterns.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import tempfile
import urllib.request
from datetime import date
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
LIBRARY = ROOT / "src" / "assets" / "library"
SOURCES = LIBRARY / "sources.json"
USER_AGENT = "LumenAssetShelf/1.0 (offline asset build; provenance-preserving)"
TOTAL_CAP = 4_718_592  # 4.5 MiB
BUDGETS = {
    "font": 1_048_576,
    "wallpaper": 2_516_582,
    "pattern": 524_288,
}
COVER = (948, 1048)
INNER = (1080, 2400)
THUMB = (240, 266)


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def download(url: str, destination: Path, force: bool) -> None:
    if destination.exists() and destination.stat().st_size and not force:
        return
    destination.parent.mkdir(parents=True, exist_ok=True)
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    temporary = destination.with_suffix(destination.suffix + ".part")
    try:
        with urllib.request.urlopen(request, timeout=60) as response, temporary.open("wb") as handle:
            while True:
                chunk = response.read(1024 * 1024)
                if not chunk:
                    break
                handle.write(chunk)
        temporary.replace(destination)
    finally:
        temporary.unlink(missing_ok=True)


def file_record(path: Path, relative: str, role: str | None = None) -> dict:
    with Image.open(path) as image:
        width, height = image.size
    return raw_record(path, relative, width, height, role)


def raw_record(
    path: Path,
    relative: str,
    width: int,
    height: int,
    role: str | None = None,
) -> dict:
    record = {
        "path": relative,
        "sha256": sha256(path),
        "bytes": path.stat().st_size,
        "width": width,
        "height": height,
        "format": path.suffix.lstrip("."),
    }
    if role:
        record["role"] = role
    return record


def encode(image: Image.Image, destination: Path) -> None:
    destination.parent.mkdir(parents=True, exist_ok=True)
    if destination.suffix == ".avif":
        image.save(destination, "AVIF", quality=62, speed=6)
    elif destination.suffix == ".webp":
        image.save(destination, "WEBP", quality=72, method=6)
    else:
        raise ValueError(f"unsupported derived format: {destination.suffix}")


def font_assets(force: bool) -> list[dict]:
    assets = []
    licenses = LIBRARY / "fonts" / "licenses"
    licenses.mkdir(parents=True, exist_ok=True)
    for source in json.loads(SOURCES.read_text())["fonts"]:
        relative = f"fonts/{source['file']}"
        destination = LIBRARY / relative
        download(source["downloadUrl"], destination, force)
        if destination.read_bytes()[:4] != b"wOF2":
            raise RuntimeError(f"{relative} is not a WOFF2 font")
        license_file = f"fonts/licenses/{source['id']}-OFL.txt"
        license_path = LIBRARY / license_file
        download(source["licenseUrl"], license_path, force)
        # Upstream OFL files mix CRLF and trailing spaces. Normalize the
        # committed copy without changing any licence terms.
        text = license_path.read_text(encoding="utf-8", errors="replace")
        text = text.replace("\r\n", "\n").replace("\r", "\n")
        text = "\n".join(line.rstrip() for line in text.split("\n")).rstrip() + "\n"
        license_path.write_text(text, encoding="utf-8")
        if "SIL OPEN FONT LICENSE" not in text:
            raise RuntimeError(f"{license_file} does not contain the OFL text")
        record = raw_record(destination, relative, 0, 0)
        assets.append(
            {
                "id": f"font-{source['id']}",
                "kind": "font",
                "name": source["name"],
                "path": relative,
                "family": source["family"],
                "weight": source["weight"],
                "style": source["style"],
                "source": source["source"],
                "author": source["author"],
                "license": source["license"],
                "licenseUrl": source["licenseUrl"],
                "licenseFile": license_file,
                "retrievedAt": source["retrievedAt"],
                "files": [record],
            }
        )
    return assets


def wallpaper_assets(force: bool, cache: Path) -> list[dict]:
    assets = []
    walls = LIBRARY / "walls"
    walls.mkdir(parents=True, exist_ok=True)
    for source in json.loads(SOURCES.read_text())["wallpapers"]:
        raw = cache / f"{source['id']}.jpg"
        download(source["downloadUrl"], raw, force)
        source_image = Image.open(raw).convert("RGB")
        focal = source.get("focalPoint", {"x": 0.5, "y": 0.5})
        centering = (float(focal["x"]), float(focal["y"]))
        asset_id = f"wall-{source['id']}"
        variants: dict[str, str] = {}
        files = []
        for role, size, suffix in (
            ("cover", COVER, ".avif"),
            ("inner", INNER, ".avif"),
            ("thumb", THUMB, ".webp"),
        ):
            relative = f"walls/{source['id']}-{role}{suffix}"
            destination = LIBRARY / relative
            cropped = ImageOps.fit(
                source_image,
                size,
                method=Image.Resampling.LANCZOS,
                centering=centering,
            )
            encode(cropped, destination)
            variants[role] = relative
            files.append(file_record(destination, relative, role))
        assets.append(
            {
                "id": asset_id,
                "kind": "wallpaper",
                "name": source["title"],
                "source": source["source"],
                "author": source["author"],
                "license": source["license"],
                "licenseLabel": source["licenseLabel"],
                "licenseUrl": source["licenseUrl"],
                "retrievedAt": source["retrievedAt"],
                "original": source["original"],
                "focalPoint": focal,
                "variants": variants,
                "files": files,
            }
        )
    return assets


def pattern_svgs() -> dict[str, str]:
    header = '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="2400" viewBox="0 0 1080 2400">'
    return {
        "rule-grid": (
            header
            + '<rect width="1080" height="2400" fill="#101116"/>'
            + '<g stroke="#F2EFE6" stroke-opacity=".18" stroke-width="1">'
            + "".join(f'<path d="M{x} 0V2400"/>' for x in range(0, 1081, 72))
            + "".join(f'<path d="M0 {y}H1080"/>' for y in range(0, 2401, 72))
            + "</g></svg>"
        ),
        "dot-matrix": (
            header
            + '<rect width="1080" height="2400" fill="#0B0C11"/>'
            + '<defs><pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse">'
            + '<circle cx="2" cy="2" r="2" fill="#B6FF3B"/></pattern></defs>'
            + '<rect width="1080" height="2400" fill="url(#dots)" opacity=".72"/></svg>'
        ),
        "halftone": (
            header
            + '<rect width="1080" height="2400" fill="#F4F2EC"/>'
            + '<g fill="#14151B">'
            + "".join(
                f'<circle cx="{x * 48 + 24}" cy="{y * 48 + 24}" r="{1.2 + ((x * 7 + y * 3) % 8) * 0.55:.2f}"/>'
                for y in range(50)
                for x in range(23)
            )
            + "</g></svg>"
        ),
        "diagonal": (
            header
            + '<rect width="1080" height="2400" fill="#101116"/>'
            + '<defs><pattern id="lines" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
            + '<path d="M0 0V28" stroke="#8FE9FF" stroke-opacity=".26" stroke-width="1"/></pattern></defs>'
            + '<rect width="1080" height="2400" fill="url(#lines)"/></svg>'
        ),
        "concentric": (
            header
            + '<rect width="1080" height="2400" fill="#F4F2EC"/>'
            + '<g fill="none" stroke="#14151B" stroke-opacity=".34" stroke-width="1.4">'
            + "".join(f'<circle cx="540" cy="1200" r="{90 + i * 82}"/>' for i in range(15))
            + "</g></svg>"
        ),
        "index-lines": (
            header
            + '<rect width="1080" height="2400" fill="#101116"/>'
            + '<g stroke="#F2EFE6" stroke-opacity=".2" stroke-width="1">'
            + "".join(f'<path d="M96 {y}H984"/>' for y in range(120, 2401, 48))
            + '<path d="M96 0V2400" stroke-opacity=".55"/></g>'
            + '<g fill="#F2EFE6" opacity=".55">'
            + "".join(f'<rect x="72" y="{y}" width="12" height="2"/>' for y in range(120, 2401, 96))
            + "</g></svg>"
        ),
    }


def pattern_assets(force: bool) -> list[dict]:
    assets = []
    patterns = LIBRARY / "patterns"
    patterns.mkdir(parents=True, exist_ok=True)
    for slug, svg in pattern_svgs().items():
        relative = f"patterns/{slug}.svg"
        destination = LIBRARY / relative
        destination.write_text(svg + "\n")
        width = int(re.search(r'width="(\d+)"', svg).group(1))
        height = int(re.search(r'height="(\d+)"', svg).group(1))
        records = [raw_record(destination, relative, width, height)]
        assets.append(
            {
                "id": f"pattern-{slug}",
                "kind": "pattern",
                "name": slug.replace("-", " ").title(),
                "source": "scripts/prepare-assets.py",
                "generated": True,
                "author": "Lumen",
                "license": "CC0-1.0",
                "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
                "retrievedAt": date.today().isoformat(),
                "width": width,
                "height": height,
                "path": relative,
                "files": records,
            }
        )
    return assets


def attribution(assets: list[dict]) -> str:
    lines = [
        "# Asset shelf attribution",
        "",
        "This file is generated by `scripts/prepare-assets.py` from `sources.json`.",
        "The app loads these files from its bundle; it never hotlinks them.",
        "",
        "## Fonts",
        "",
    ]
    for asset in [entry for entry in assets if entry["kind"] == "font"]:
        lines.extend(
            [
                f"- **{asset['name']}** — {asset['author']}. {asset['license']}.",
                f"  Source: {asset['source']}",
                f"  Licence text: `{asset['licenseFile']}`",
            ]
        )
    lines.extend(["", "## Wallpapers", ""])
    for asset in [entry for entry in assets if entry["kind"] == "wallpaper"]:
        lines.extend(
            [
                f"- **{asset['name']}** — {asset['author']}. {asset['licenseLabel']}.",
                f"  Source: {asset['source']}",
                f"  Licence: {asset['licenseUrl']}",
            ]
        )
    lines.extend(
        [
            "",
            "## Generated patterns",
            "",
            "The six patterns are generated by `scripts/prepare-assets.py` and dedicated",
            "to the public domain under CC0 1.0. They contain no third-party artwork.",
            "",
        ]
    )
    return "\n".join(lines)


def rehash_manifest() -> int:
    manifest_path = LIBRARY / "manifest.json"
    manifest = json.loads(manifest_path.read_text())
    updated = 0
    missing = []
    for asset in manifest["assets"]:
        for record in asset["files"]:
            path = LIBRARY / record["path"]
            if not path.is_file():
                missing.append(record["path"])
                continue
            fresh = {"sha256": sha256(path), "bytes": path.stat().st_size}
            if record.get("format") in ("avif", "webp"):
                with Image.open(path) as image:
                    fresh["width"], fresh["height"] = image.size
            for key, value in fresh.items():
                if record.get(key) != value:
                    print(f"  {record['path']}: {key} {record.get(key)} -> {value}")
                    record[key] = value
                    updated += 1
    if missing:
        for path in missing:
            print(f"ERROR: manifest names a missing file: {path}", file=sys.stderr)
        return 1
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
    print(f"rehash: {updated} field{'s' if updated != 1 else ''} updated across {len(manifest['assets'])} assets")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true", help="re-download every source")
    parser.add_argument(
        "--rehash",
        action="store_true",
        help="recompute the manifest's file records from the committed assets, without re-downloading or re-encoding",
    )
    parser.add_argument(
        "--cache",
        type=Path,
        default=Path(tempfile.gettempdir()) / "lumen-asset-cache",
        help="raw source cache (not committed)",
    )
    args = parser.parse_args()
    if args.rehash:
        return rehash_manifest()
    args.cache.mkdir(parents=True, exist_ok=True)

    assets = font_assets(args.force) + wallpaper_assets(args.force, args.cache) + pattern_assets(args.force)
    total = sum(file["bytes"] for asset in assets for file in asset["files"])
    by_kind = {
        kind: sum(file["bytes"] for asset in assets if asset["kind"] == kind for file in asset["files"])
        for kind in BUDGETS
    }
    manifest = {
        "v": 1,
        "generatedAt": date.today().isoformat(),
        "budget": {"totalBytes": TOTAL_CAP, **{f"{kind}Bytes": cap for kind, cap in BUDGETS.items()}},
        "assets": assets,
    }
    LIBRARY.mkdir(parents=True, exist_ok=True)
    (LIBRARY / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
    (LIBRARY / "ATTRIBUTION.md").write_text(attribution(assets))
    print(f"assets: {len(assets)} ({len(assets) - 10} patterns, 4 fonts, 6 wallpapers)")
    print(f"asset bytes: {total:,} / {TOTAL_CAP:,} cap")
    print("  " + ", ".join(f"{kind}={size:,}" for kind, size in by_kind.items()))
    for kind, cap in BUDGETS.items():
        if by_kind[kind] > cap:
            print(f"ERROR: {kind} budget exceeded", file=sys.stderr)
            return 1
    if total > TOTAL_CAP:
        print("ERROR: total asset budget exceeded", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
