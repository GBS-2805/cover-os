# Phase 1 closeout to-do — Studio shell, tokens, cascade and art direction

Started 2026-11-11, after Phase 0 closed. The full plan is §6 of
[`docs/ux-os-plan.md`](ux-os-plan.md); this file tracks what exists and what does not. The
proposed reference-led replacement for the current editor shell is
[`docs/studio-2-plan.md`](studio-2-plan.md).

## Foundation (done)

- [x] `src/os/schema/theme.ts` — ThemeDoc v2 defaults for both modes, authorable
      limits, and a validator that names the offending path. Unknown fields are
      tolerated on read so a newer document passes through an older build.
- [x] `src/os/theme/migrate.ts` — `themeFromSettings()` derives a visually neutral
      document from Settings v1 (accents, font and scale, corner and radii, grid
      gap and density, motion, icons, wallpaper and dim, contrast), and
      `migrateTheme()` uses a valid stored document as-is, including unknown
      fields, or derives one and reports why the stored value was rejected.
- [x] `src/os/theme/apply.ts` — pure token → CSS-variable and `data-*` resolver,
      plus `applyTheme()` for the shell element. Variable names match
      `src/styles.css` so applying defaults is visually neutral.
- [x] `src/os/theme/store.ts` — the OS document, per-surface (user) overrides
      under `lumen.theme.v1`, `lumen.theme.cover.v1` and `lumen.theme.main.v1`,
      and per-app overrides under `lumen.theme.app.<id>.v1` with an index;
      `resolveTheme()` cascades OS → user → app so the most specific layer wins;
      `resetThemeState()` clears an app or surface override back to the layer
      below; `writeThemeDoc()` and `resetThemeState()` persist;
      `settingsFromTheme()` / `themeMatchesSettings()` mirror the document onto
      Settings v1 in both directions (an app layer never rewrites them).
- [x] `src/os/theme/useThemeStore.ts` — React binding; a runtime write updates the
      shell and the legacy settings in the same turn, and a legacy settings edit
      re-derives the document.
- [x] `OsRoot.tsx` applies the resolved document through `themeVariables()` /
      `themeAttributes()` instead of its inline appearance values.
- [x] `bun run verify:theme` — 159 checks over defaults, validator rejections,
      migration, the per-scope store, the OS/user/app cascade and app
      clear-to-inherit, reload persistence, reset, both write-through directions,
      stored-document preservation and the resolver. Part of `bun run release`
      and the fast gate tier.
- [x] Browser harness checks that a runtime write changes live CSS variables and
      `data-*`, survives a reload, cascades per surface and round-trips with the
      Appearance screen.
- [x] `src/os/studio/StudioApp.tsx` — the theme editor, reachable from Settings →
      Appearance and the app grid. A minimal three-column workspace: a category
      rail (Look, Type, Form, Motion, Assets, Share), a centered artboard
      rendering the real HomeScreen read-only, and a focused inspector, with
      Instrument Serif / Inter type and restrained blue motion. Artboard region
      map with tap-to-focus,
      before/after preset compare without writing, inline lint, per-scope reset,
      undo/redo and packs. Scope tabs for OS/cover/inner/app, an app picker for
      the app scope, inheritance state, and controls for colour, contrast, state
      layers, rules, corner/radii/border, icons, type, spacing/density, motion and
      wallpaper; every control writes through `setTheme(patch, scope)`. An app
      override is applied to that app's surface while it is open, and Reset drops
      it back to the user/OS layers.
- [x] `src/os/theme/presets.ts` — eleven presets as complete ThemeDoc v2 documents
      (the six shipped looks plus Archive, Signal and Catalogue), applied through
      the same store write.
- [x] `verify:theme` covers the Studio write path (multi-token surface patch,
      resolver output, settings mirror), every preset document, preset reset
      fallback and the cross-surface settings mirror. Browser proof is driven
      through the Studio UI itself.

## Remaining Phase 1 work

- [x] Three-layer appearance cascade: OS → user (surface) → app for every token,
      including wallpaper, with clear-to-inherit and reload persistence. Covered
      by `verify:theme` and a Chromium run over Studio's App scope.
- [ ] Deeper screen/component/element cascade with pinned overrides, below the
      OS/user/app layers this slice ships.
- [x] Bounded undo/redo for Studio edits (history lives in `StudioApp`;
      snapshots are captured eagerly, before the write, including the edit that
      created an override).
- [x] Design lint in `theme/lint.ts`, run live on the resolved scope.
- [ ] Principle presets (`studio/principles.ts`) beyond the nine full documents.
- [x] Shared wallpaper picker in `src/os/components/WallpaperPicker.tsx`, used
      by both the OS Appearance page and Studio's app-level surface. Selection,
      custom image, Photos entries and upload live there once; Android adoption
      is an optional prop on the same component.
- [x] Theme-only pack read/write, validation and atomic apply
      (`theme/pack.ts`, versioned envelope, export deterministic).
- [x] Browser harness checks for Studio and persistence: 532 checks drive the
      real artboard, mode rail, all four fonts, all six wallpapers and patterns,
      region focus, compare/revert, inline lint, packs and the OS/user/app cascade.
      The theme gate is in the release chain.

## Not in Phase 1

Composition renderer, widget documents, plugin sandbox, and the remaining
documents' schemas — Phases 2–7.
