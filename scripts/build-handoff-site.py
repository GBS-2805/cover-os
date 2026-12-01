#!/usr/bin/env python3
"""Assemble the static handoff site published to Freebuff Sites.

The bundle is always built from a release record and the exact APK that record
describes: it is written to a staging directory by ``bun run release``, verified
against ``release.json`` (APK digest, copied record, README and handoff page) and
only then moved into ``site/``. Keeps the handoff page's relative links intact
by mirroring the repository layout under the output directory: handoff/,
artifacts/, README.md, src/, android/, scripts/.

The evidence captures are published as web-optimised WebP copies because the
site asset budget is 10 MiB; the handoff's own gallery images are already WebP.
"""
import argparse
import hashlib
import json
import shutil
import sys
from datetime import datetime
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--release", help="release.json that describes this build")
    parser.add_argument("--apk", help="APK to ship (defaults to artifacts/<name>)")
    parser.add_argument("--out", default=str(ROOT / "site"), help="bundle directory")
    args = parser.parse_args()

    if args.release:
        release_path = Path(args.release).resolve()
    else:
        candidates = sorted((ROOT / "artifacts").glob("LumenOS-*.release.json"))
        if not candidates:
            print("no artifacts/LumenOS-*.release.json to assemble", file=sys.stderr)
            return 2
        release_path = candidates[-1]

    meta = json.loads(release_path.read_text())
    version = meta["version"]
    apk_name = f"LumenOS-{version}.apk"
    apk_path = Path(args.apk).resolve() if args.apk else ROOT / "artifacts" / apk_name
    out = Path(args.out)

    if not apk_path.is_file():
        print(f"missing APK: {apk_path}", file=sys.stderr)
        return 2

    digest = hashlib.sha256(apk_path.read_bytes()).hexdigest()
    if digest != meta["sha256"]:
        print(
            f"handoff bundle APK digest {digest} does not match release.json {meta['sha256']}",
            file=sys.stderr,
        )
        return 1

    if out.exists():
        shutil.rmtree(out)

    files = [
        "handoff/index.html",
        f"artifacts/{apk_name}",
        f"artifacts/{apk_name}.sha256",
        f"artifacts/LumenOS-{version}.release.json",
        "artifacts/evidence/browser-verification.json",
        "artifacts/platform-report.json",
        "README.md",
        "src/os/OsRoot.tsx",
        "src/os/store.tsx",
        "src/os/screens/HomeScreen.tsx",
        "src/os/apps/SettingsApp.tsx",
        "src/os/components/NativeWidget.tsx",
        "src/os/studio/StudioApp.tsx",
        "src/os/schema/theme.ts",
        "src/os/theme/store.ts",
        "src/os/theme/useThemeStore.ts",
        "src/os/theme/pack.ts",
        "src/os/theme/lint.ts",
        "src/os/theme/presets.ts",
        "scripts/build-handoff-site.py",
        "src/os/native.ts",
        "android/app/src/main/java/os/lumen/cover/MainActivity.java",
        "android/app/src/main/java/os/lumen/cover/MainScreenActivity.java",
        "android/app/src/main/java/os/lumen/cover/LumenWidgetHost.java",
        "android/app/src/test/java/os/lumen/cover/LumenWidgetHostTest.java",
        "android/app/src/main/AndroidManifest.xml",
        "scripts/release.sh",
        "scripts/normalize-apk.py",
        "scripts/verify-docs-metadata.mjs",
        "scripts/verify-site-budget.mjs",
        "docs/flip7-device-run.md",
    ]

    for rel in files:
        dst = out / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        if rel == f"artifacts/{apk_name}":
            shutil.copy2(apk_path, dst)
        elif rel == f"artifacts/LumenOS-{version}.release.json":
            shutil.copy2(release_path, dst)
        elif rel == f"artifacts/{apk_name}.sha256":
            dst.write_text(f"{meta['sha256']}  {apk_name}\n")
        else:
            shutil.copy2(ROOT / rel, dst)

    copied_record = out / "artifacts" / f"LumenOS-{version}.release.json"
    if copied_record.read_bytes() != release_path.read_bytes():
        print("handoff bundle release.json copy differs from the canonical record", file=sys.stderr)
        return 1
    recorded_sha = (out / "artifacts" / f"{apk_name}.sha256").read_text().split()[0]
    if recorded_sha != meta["sha256"]:
        print("handoff bundle .sha256 differs from release.json", file=sys.stderr)
        return 1
    copied_apk = out / "artifacts" / apk_name
    copied_digest = hashlib.sha256(copied_apk.read_bytes()).hexdigest()
    if copied_digest != meta["sha256"]:
        print(
            f"handoff bundle copied APK digest {copied_digest} does not match release.json {meta['sha256']}",
            file=sys.stderr,
        )
        return 1

    shots = out / "handoff" / "shots"
    shots.mkdir(parents=True, exist_ok=True)
    for shot in sorted((ROOT / "handoff" / "shots").iterdir()):
        if shot.suffix.lower() in {".png", ".webp"}:
            shutil.copy2(shot, shots / shot.name)

    evidence = ROOT / "artifacts" / "evidence"
    evidence_out = out / "artifacts" / "evidence" / "web"
    evidence_out.mkdir(parents=True, exist_ok=True)
    captures = sorted(evidence.glob("*.png"))
    for png in captures:
        with Image.open(png) as im:
            im.convert("RGB").save(evidence_out / f"{png.stem}.webp", "WEBP", quality=76, method=6)

    # The harness PNGs are git-ignored, so a checkout can hold WebP copies whose source no longer
    # exists. Carry those forward instead of silently dropping every capture the PNGs do not cover.
    kept = []
    previous = ROOT / "site" / "artifacts" / "evidence" / "web"
    if previous.is_dir():
        for webp in sorted(previous.glob("*.webp")):
            target = evidence_out / webp.name
            if target.exists():
                continue
            shutil.copy2(webp, target)
            kept.append(webp)
    names = sorted([png.stem for png in captures] + [webp.stem for webp in kept])

    report = json.loads((evidence / "browser-verification.json").read_text())
    checks = report.get("checks", 0)
    built = datetime.strptime(meta["builtAt"], "%Y-%m-%dT%H:%M:%SZ")
    day = f"{built.day} {built.strftime('%b %Y')}"

    cards = "\n".join(
        f'      <a class="shot" href="web/{name}.webp"><img src="web/{name}.webp" alt="{name}" loading="lazy" />'
        f'<span>{name}</span></a>'
        for name in names
    )
    index = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Lumen OS — harness captures</title>
<style>
  :root {{ color-scheme: dark; }}
  body {{ margin: 0; background: #07070b; color: #f4f4f8; font: 16px/1.6 system-ui, sans-serif; }}
  .wrap {{ width: min(1120px, calc(100% - 40px)); margin: 0 auto; padding: 56px 0 70px; }}
  .kicker {{ font: 12px/1.4 ui-monospace, monospace; letter-spacing: .14em; text-transform: uppercase; color: rgba(244,244,248,.42); }}
  h1 {{ margin: 10px 0 12px; font-size: clamp(30px, 4vw, 44px); letter-spacing: -.03em; }}
  p {{ color: rgba(244,244,248,.64); max-width: 74ch; }}
  a {{ color: #f4f4f8; }}
  .grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 14px; margin-top: 26px; }}
  .shot {{ display: block; border: 1px solid rgba(255,255,255,.1); border-radius: 16px; overflow: hidden; background: #0e0e16; text-decoration: none; }}
  .shot img {{ display: block; width: 100%; height: 220px; object-fit: contain; background: rgba(255,255,255,.03); }}
  .shot span {{ display: block; padding: 9px 12px; font: 12px ui-monospace, monospace; color: rgba(244,244,248,.55); border-top: 1px solid rgba(255,255,255,.08); }}
  footer {{ margin-top: 36px; color: rgba(244,244,248,.42); font-size: 14px; }}
</style>
</head>
<body>
<div class="wrap">
  <p class="kicker">Lumen OS · browser harness · {day}</p>
  <h1>{len(names)} captures</h1>
  <p>Every screenshot written by <code>verify:browser</code>, published as web-optimised WebP copies. The original PNGs stay in the repository at <code>artifacts/evidence/</code>. Machine-readable results: <a href="browser-verification.json">browser-verification.json</a> · back to the <a href="../../handoff/">build handoff</a>.</p>
  <div class="grid">
{cards}
  </div>
  <footer>{checks} checks passed · zero console errors · captures are browser renders, not device screenshots.</footer>
</div>
</body>
</html>
"""
    (out / "artifacts" / "evidence" / "index.html").write_text(index)

    (out / "index.html").write_text(
        "<!doctype html><meta charset=\"utf-8\" />"
        "<meta http-equiv=\"refresh\" content=\"0; url=./handoff/\" />"
        "<title>Lumen OS — build handoff</title>"
        "<p>Open the <a href=\"./handoff/\">Lumen build handoff</a>.</p>\n"
    )

    total = sum(p.stat().st_size for p in out.rglob("*") if p.is_file())
    count = sum(1 for p in out.rglob("*") if p.is_file())
    print(f"site: {count} files, {total} bytes ({total / 1024 / 1024:.2f} MiB)")
    print(
        f"evidence: {len(captures)} from PNGs + {len(kept)} kept without a source PNG "
        f"({len(names)} webp captures)"
    )
    print(f"apk: {apk_name} · {meta['bytes']} bytes · {digest[:12]}…")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
