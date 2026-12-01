# Astryx in this repo

Source: `AGENTS.md` (2026-11-14 baseline, lines 247-264).
When to read this: touching Astryx components, themes, the StyleX build or the cascade.

Astryx runs as a **source build** through `@astryxdesign/build/vite`: Vite aliases
`@astryxdesign/core` to its TypeScript source, compiles StyleX with Astryx's
library/product prefixes, and emits `assets/astryx-stylex-*.css`. Do not import
`@astryxdesign/core/astryx.css`; that prebuilt sheet would duplicate the
compiled source. `astryx theme add neutral` generates `src/astryx-themes.ts`;
`src/main.tsx` imports Astryx's reset plus that generated record and wraps the
app in `Theme` with its default theme. The generated module supplies the theme
and font stylesheets, so do not also import them directly. Vite redirects the
neutral package's font stylesheet to `src/astryx-fonts.css`, which self-hosts
Figtree; the browser gate forbids cross-origin font requests.

The cascade order is declared in `vite.config.ts`; Tailwind's preflight must stay
layered below `astryx-base`, or its `button` reset hides compiled component
styles. Verify the integration with `bun run verify:astryx`; it checks the
emitted stylesheet, the Appearance segmented controls, runtime-injection
absence, and persisted color-mode and writing-direction changes.
