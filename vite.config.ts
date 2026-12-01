import { astryxStylex } from '@astryxdesign/build/vite'
import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

// The APK is built with LUMEN_NATIVE=1: sample weather/health/wallet/messages
// data, demo tracks and seeded library content are resolved to empty stubs, so
// the packaged JavaScript contains no demo constants at all.
const native = process.env.LUMEN_NATIVE === '1'

const stub = (name: string) => ({
  find: new RegExp(`^\\.\\.?/${name}$`),
  replacement: new URL(`./src/os/${name}.native.ts`, import.meta.url).pathname,
})

// Astryx's layer-order tag predates Tailwind and only names its own layers.
// Replace it with the full order so Tailwind's layered preflight cannot
// outrank compiled Astryx component styles.
const astryx = astryxStylex({
  rootDir: process.cwd(),
  // The native shell is an API 30 WebView. Astryx's supported floor is newer,
  // but the native bundle still has to parse; Lightning CSS lowers what it can
  // for chrome83 while the web bundle keeps Astryx's defaults.
  ...(native ? { lightningcssTargets: { chrome: 83 << 16 } } : {}),
}).filter((plugin) => plugin.name !== 'astryx-css-layer-order')

// The neutral package's fonts.css imports Figtree from Google Fonts. Lumen's
// browser suite forbids cross-origin assets, so keep the generated theme record
// intact and resolve only that stylesheet to the self-hosted equivalent.
const astryxFonts = {
  find: /^@astryxdesign\/theme-neutral\/fonts\.css$/,
  replacement: new URL('./src/astryx-fonts.css', import.meta.url).pathname,
}

// The runner's preview proxy reaches the dev server under a per-sandbox hostname, so Vite's
// DNS-rebinding guard has to allow that name. It changes with the sandbox, so it is read at startup
// from `__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS` (the environment or the untracked `.env.local`),
// never from a tracked file. `loadEnv` covers both: it merges the prefix-matching environment.
const previewHosts = (
  loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), '__VITE_')
    .__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS ?? ''
)
  .split(',')
  .map((host) => host.trim())
  .filter((host) => host.length > 0)

const layerOrder: Plugin = {
  name: 'lumen-css-layer-order',
  transformIndexHtml() {
    return [
      {
        tag: 'style',
        children:
          '@layer reset, theme, base, astryx-base, astryx-theme, components, utilities, product;',
        injectTo: 'head-prepend',
      },
    ]
  },
}

export default defineConfig({
  // Relative asset URLs so the same build works on the web and inside the
  // Android WebView shell, which serves `index.html` from a custom origin.
  base: './',
  plugins: [...astryx, layerOrder, react(), tailwindcss(), cloudflare()],
  resolve: {
    alias: native ? [stub('data'), stub('seed'), stub('tracks'), astryxFonts] : [astryxFonts],
  },
  // The emulator's API 30 image ships WebView 83. Target that runtime for
  // the native bundle so older WebViews can parse the bundled app; the
  // browser build keeps Vite's default target.
  build: native ? { outDir: 'dist-native', target: 'chrome83' } : {},
  server: {
    // Dual-stack: the runner's readiness probe resolves `localhost`, which may be either family,
    // and an IPv4-only bind refuses the `::1` half of that.
    host: '::',
    // 3000 is the dev port this repo already documents, and the port the runner preview is
    // registered on. `bun run dev -- --port N` covers a one-off; an env var would only add a second
    // way to start the server somewhere the tunnel is not looking.
    port: 3000,
    strictPort: false,
    ...(previewHosts.length > 0 ? { allowedHosts: previewHosts } : {}),
  },
})
