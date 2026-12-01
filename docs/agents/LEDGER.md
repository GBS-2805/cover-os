# Loss ledger — AGENTS.md restructure (2026-11-14)

Baseline: `AGENTS.md` 264 lines, 15,142 bytes, sha256 `126a8ec3…`. Target: ≤ 200 lines with nothing lost.
`verbatim: yes` means the body was copied unchanged; `merged` means the same rule now lives once, in an
earlier section, and the duplicate was deleted.

| Rule (first words) | From (baseline lines) | To | Verbatim |
| --- | --- | --- | --- |
| Publishing the live site (whole section) | 198–214 | `docs/agents/publishing.md` | yes |
| Astryx in this repo (whole section) | 247–264 | `docs/agents/astryx.md` | yes |
| Android/JVM/device commands (extracted while keeping the root table) | 67–95 | `docs/agents/android.md` | merged |
| Scope bullet restating "do everything asked / nothing unasked" | 112–114 | merged into *Ground rules* | merged |
| Self-audit questions | 144–151 | merged into *Definition of done* | merged |
| Preamble's platform-precedence note | 7–10 | *Preamble* (compressed) | merged |
| Project commands notes column | 74–83 | *Project commands* table, commands kept verbatim | merged |
| File-layout list | 99–106 | *File upkeep* (compressed) | merged |
| Stack paragraph | 154–163 | *Project* (compressed) | merged |
| Cover OS build brief (new — not from the baseline) | — | `docs/agents/cover-os.md` | new |
| Cover OS dependency order (new — not from the baseline) | — | `docs/agents/cover-build-order.md` | new |
| Cover furniture sources (new — not from the baseline) | — | `docs/agents/cover-furniture-sources.md` | new |

Everything else stays in the root file, compressed but not reworded in substance. Required platform text
(*User-facing links*, *Completion notification*, the publish-with-a-release rule) is retained in full.

Verification: `bun run verify:agent-surface` asserts the required strings are present, every
`docs/agents/*.md` mentioned by the root file exists, headings are unique, and the root file is ≤ 200 lines.
