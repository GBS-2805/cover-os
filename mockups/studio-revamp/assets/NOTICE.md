# Lumen Studio mockup assets

- **Fonts** in `assets/fonts/` are the OFL-licensed web fonts already used by the reference:
  Fraunces, Instrument Serif, Newsreader, Bricolage Grotesque, Space Grotesk, Geist,
  IBM Plex Mono. They are self-hosted, with no remote font request. Each is distributed
  under the SIL Open Font License 1.1.
- **Phosphor Icons** are embedded as an SVG symbol sprite in `index.html`, under the MIT
  License (https://phosphoricons.com). The sprite is part of the document and makes no
  network request.
- **Wallpapers and patterns** are generated in CSS from current theme tokens; no stock
  photography or third-party artwork is bundled.
- The build writes `assets/manifest.json` with each font's byte size and SHA-256 so the
  asset gate can detect drift.
