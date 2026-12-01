# Mockup truth brief

**Status:** Prompt 1 reference implementation. This is not a production build and
does not change `src/os`.

The mockup at `mockups/studio-revamp` is a working Studio around the real Lumen
cover and inner-display surfaces. It exists to make the design review honest:
every visible claim is either measured, sourced, or explicitly unavailable.

## Real geometry

| Surface | Design canvas | Represents |
| --- | --- | --- |
| Cover | `948 × 1048` | Flip7 FlexWindow cover, 1:1 design pixels |
| Inner | `948 × 2106` | 6.9-inch inner panel, `1080 × 2400` physical, same 948 px design width |

The cover and inner are separate compositions, not one layout scaled up. The
inner uses the production 948 px design width and the full 2106 px design
canvas, so its aspect ratio matches the physical `1080 × 2400` panel. The
physical-panel dimensions are disclosed in the surface switcher and the
inspector; they are never substituted for the design canvas.

Production source: `src/os/types.ts` (`DEVICE.cover`, `DEVICE.main`) and
`src/os/OsRoot.tsx` (`?surface=main` selects the inner display). The inner
runtime in production fits its height to the live window; this reference fixes
the canvas at 2106 px so the full panel can be reviewed, and labels it as the
design canvas.

## What is real

- The clock, date line, masthead headline and supporting line come from the
  browser system clock. The headline is the current weekday and the supporting
  line is the current long date; there is no free-text date or headline field.
- Battery percentage and charging state appear only when the browser exposes
  them. Otherwise the battery shell is hidden and labelled unavailable.
- Weather starts with no place and no temperature. A place comes from an
  Open-Meteo geocoding result or the browser's geolocation. The forecast comes
  from Open-Meteo, with source, coordinates, timezone, units, fetch time, cache
  age and state recorded in the inspector and handoff.
- The selected place, units, design state, layer offsets, hidden/locked layers
  and notes are written to `localStorage` and read back. A failed write is shown
  as **Local save unavailable**; there is no server save and no false “saved”
  claim.
- Library counts are derived from the actual arrays: 32 cards, two `None`
  cards, 30 selectable materials and five add-ons.
- The version comes from `version.json` at runtime. If the fetch fails, the UI
  says the version is unavailable.
- Built-in Weather, Clock and Notes open real in-mockup surfaces. Clock uses
  the live clock; Notes use the local draft; Weather uses the selected forecast.
- Every app tile, dock tile, surface switch and frame button is wired to a real
  surface. Selecting a blank area of the Lock or Shade artboard does not switch
  screens.

## What is not real, by design

These are native Android surfaces. The browser cannot read or control them, so
the mockup does not invent a Wi-Fi state, a Bluetooth device, a Focus mode, a
brightness level, a volume level, a media session, a notification list or an
installed-app list.

- Lock screen: **Notifications are native** — Android owns notification access
  and media sessions. The designed empty state is shown instead of an event.
- Shade: **System controls stay in Android** — Wi-Fi, Bluetooth, Focus,
  brightness, volume and media are explicitly unavailable in the browser.
- Library content: installed apps and notification widgets are not offered.

There are no placeholder counts, fake “now playing” rows, fake notification
badges, invented weather values, fake quick toggles, or dead controls.

## Review rules

1. The only deployable output is `mockups/studio-revamp/dist/mockup`, built by
   `node scripts/build-mockup.mjs`.
2. A cover screenshot must preserve the `948 × 1048` aspect; an inner screenshot
   must preserve `948 × 2106` (physical `1080 × 2400`).
3. A weather value without a selected place is a bug. So is a saved-state claim
   without a successful local write and read-back.
4. Native-only controls must stay labelled as native-only, not reimplemented as
   decorative browser controls.
5. `node scripts/verify-mockup.mjs` must pass before a preview is called current.
