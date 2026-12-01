// Single source of truth: the app, the device probe and the release gate all
// evaluate the same feature list. Bun loads the TypeScript module directly.
export { PLATFORM_FEATURES as FEATURES } from '../src/os/contracts/platform.ts'
