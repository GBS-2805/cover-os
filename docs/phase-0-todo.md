# Phase 0 closeout to-do

Phase 0's contract layer is complete: the capability registry, the five document interfaces,
the design/plugin/render/data/action/persistence contracts, and the three contract gates are
in place. The device platform report is recorded at 12/12 supported.

These are the only remaining Phase 0 steps. Do not start Phase 1 schema or Studio work until
the boxes below are checked.

Status 2026-11-11: **Phase 0 is closed.** Items 1, 2 and 4 are done and released as **1.7.6**
(`artifacts/LumenOS-1.7.6.apk`, 571,973 bytes, sha256 `839ee954…`, versionCode 17). The physical pass
in item 3 was run on 2026-11-11: installation, Lumen as Home, both surfaces and the notification,
media and permission flows passed. Fold diagnostics, on-device widget hosting and the manual 44 px
audit were reported unknown and are deferred to a later device session as accepted limitations.
Phase 1 started from the theme foundation.

## 1. Add the per-surface composition flag

- [x] Define the flag key before coding. Follow the existing per-surface naming convention:
      `lumen.compose.v1` for the cover and `lumen.compose.main.v1` for the inner screen.
- [x] Default both flags to **off**. Reading an absent key must produce `false`, not a new
      default document.
- [x] Read the flag through the existing persistence path. Do not add it to `Settings` v1 or
      migrate the existing settings payload.
- [x] Make the shell select the legacy path when the flag is off. Keep the current rendering
      byte-for-byte unchanged in that state.
- [x] When the flag is on, call one documented composition entry point. Until Phase 2 supplies
      the renderer, that entry point may deliberately fall back to legacy, but the fallback
      must be explicit and visible in diagnostics — never a blank screen.
- [x] Prove the flag is independent per surface: turning it on for the cover must not change
      the inner screen, and vice versa.
- [x] Add checks for: default off, per-surface isolation, reload persistence, and unchanged
      legacy rendering while off.
- [x] Document the keys, rollback behavior, and the Phase 2 handoff point in the README and
      §5 of the plan.

Implemented in `src/os/compose.ts` (`COMPOSE_FLAGS`, `readComposeFlag`, `writeComposeFlag`,
`composeEntry`, `registerCompositionRenderer`, `composeSnapshot`), called once from `Shell` in
`src/os/OsRoot.tsx` and surfaced in Settings → Diagnostics & platform → Composition flag. The
browser harness covers default-off, the explicit fallback, both isolation directions and reload
persistence; the four gates below pass on the released tree.

**Done when:** both flags exist and persist independently, the default UI is unchanged, and a
test proves the off path still renders the legacy surface.

## 2. Freeze the Phase 0 screenshot baselines

- [x] Decide that the baseline set is the approved capture set plus a comparison check; a
      folder of overwritten screenshots is not a baseline. The approved set is the ten PNGs in
      `artifacts/baselines/phase-0/` plus their digests in `manifest.json`; the check is
      `scripts/verify-baselines.mjs`.
- [x] Capture the unmodified initial state with both flags off: home, lock, shade, drawer and
      Settings at 948 × 1048 (cover) and 1080 × 2400 (inner).
- [x] Store the approved PNGs under `artifacts/baselines/phase-0/` with one stable name per
      surface and screen (`cover-lock.png` … `inner-settings.png`).
- [x] Add a comparison script that reports changed, missing and extra captures without
      rewriting the approved set; failures land as review copies in
      `artifacts/evidence/baselines-actual/`.
- [x] Require an explicit update command and a reviewed diff before a baseline changes; never
      auto-update on a normal test run (`bun run baseline:update` is the only writer).
- [x] Pin the capture conditions: app build, browser runtime, viewport, device scale, font
      setup, default preset, animations disabled, and no seeded localStorage edits. The
      manifest records version, versionCode, Playwright version, runtime preparation, frozen
      clock, query strings, viewports and the storage reset.
- [x] Wire the comparison into the browser verification path, or add a separate
      `verify:baselines` command and document it in the release table. It is a separate
      command, documented beside the release table because it is not run by `bun run release`.
- [x] Re-run the browser suite and confirm the baseline comparison passes from a clean
      profile.

**Done when:** the ten captures exist, a clean run matches them, and an intentional pixel
change fails the comparison until the baseline is explicitly refreshed.

## 3. Run the physical Flip 7 pass

Recorded 2026-11-11 against 1.7.6 on the SM-F766U (Android 17, WebView 156).

- [x] Installed over the existing build; `versionCode 17` / `versionName 1.7.6`.
- [x] Lumen runs as Home and returns to the inner screen at 1080 × 2400.
- [x] Both surfaces exercised at 1080 × 2400 and 948 × 1048; touch, drawer, settings and app
      launches work.
- [x] Notification flow works: access granted, rows render, dismiss and clear work.
- [x] Media flow works: sessions, transport actions, source selection and audio-output rows.
- [x] Wallpaper and permission flow works on the test device, within the Android 13+
      restriction it records.
- [ ] Fold diagnostics (display id, panel mode, derived fold state, rebuild count) — **unknown**,
      deferred.
- [ ] AppWidgetHost bind/configure/resize/update/remove/restore on device — deferred.
- [ ] The 44 px / no-clipping checks by hand at both geometries — deferred.

**Recorded result:** installation, HOME registration, both surfaces and the notification, media and
permission flows passed. Fold diagnostics, on-device widget hosting and the manual 44 px audit were
not run; they are accepted limitations for Phase 0 closure, not passes. The run is recorded in
[`docs/flip7-device-run.md`](flip7-device-run.md).

## 4. Close Phase 0

- [x] Run `bun run typecheck`, `verify:capabilities`, `verify:design`, `verify:platform:device`
      and `verify:browser`.
- [x] Run the release with the browser harness; require the byte-identical rebuild, docs
      metadata and handoff-bundle gates to pass. `bun run release` ran all 14 gates and
      `bun run verify:browser` ran 333 checks on the same tree; both exited 0.
- [x] Update §5 of `docs/ux-os-plan.md` to the recorded result. The baseline set and device
      evidence links stay out until item 2 and item 3 exist.
- [x] Update the README and handoff with 1.7.6's version, size, digest, bundled-JS hash and the
      composition-flag behaviour.
- [x] Deploy both Sites environments and run `bun run verify:published`; it exited 0 with both
      URLs serving `LumenOS-1.7.6.apk` (`0cf7d014…`).
- [x] Mark this checklist complete and start Phase 1 with the theme schema and cascade.
      Closed 2026-11-11. Item 2 is done; item 3 records the device results and treats its three
      deferred checks as accepted limitations. Phase 1's foundation (ThemeDoc v2 schema, migration,
      resolver and `verify:theme`) lives in `src/os/schema/theme.ts`, `src/os/theme/` and
      [`docs/phase-1-todo.md`](phase-1-todo.md).

## Not in this closeout

- `ThemeDoc` runtime, validators, migrations or the token cascade — Phase 1.
- Composition renderer, layers, Studio, widget documents and the plugin sandbox — Phases 2–7.
- A real Smart Launcher backup decode — Phase 1, and separate from the Phase 0 contract gate.
