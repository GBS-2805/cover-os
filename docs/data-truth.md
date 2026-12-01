# Data truth

## Counts

The Studio derives every count from the source arrays in
`mockups/studio-revamp/studio.js`:

| Family | Cards | `None` | Selectable |
| --- | ---: | ---: | ---: |
| Patterns | 9 | 1 | 8 |
| Motifs / shapes | 7 | 1 | 6 |
| Typefaces | 5 | 0 | 5 |
| Palettes | 6 | 0 | 6 |
| Add-ons | 5 | 0 | 5 |
| **Total** | **32** | **2** | **30** |

`NONE_COUNT` is computed by filtering the `none` id from Patterns and Motifs.
`CARD_COUNT` is the sum of the five arrays. `MATERIAL_COUNT` is
`CARD_COUNT - NONE_COUNT`. The library header reads **32 cards · 30 materials**;
the add-ons category is the five-item subset, not an extra five. The gate
recomputes these numbers from the arrays, so a hand-typed count cannot drift
silently.

## Weather

**Endpoints**

- Geocoding: `https://geocoding-api.open-meteo.com/v1/search?name=…&count=5&language=en&format=json`
- Forecast: `https://api.open-meteo.com/v1/forecast` with
  `current=temperature_2m,apparent_temperature,weather_code,is_day`,
  `daily=weather_code,temperature_2m_max,temperature_2m_min`,
  `timezone=auto`, `forecast_days=1`.

**Place selection**

- The initial card says **Set location**, with `—` as the temperature and
  **Weather needs a location**. Nothing is selected by default.
- Search runs only after a user submits a non-empty query. Results show the
  place name, admin area and country; the user must pick one.
- **Use current location** calls `navigator.geolocation.getCurrentPosition`. A
  denial, timeout or unavailable API is shown as a failure and leaves the card
  without a forecast. The dialog also offers a search fallback.
- The selected place is stored under `lumen.mockup.weather.v2` with its
  coordinates, timezone and units.

**Forecast truth**

The card shows temperature, WMO condition, apparent temperature, daily high and
low, and the source. The inspector and handoff show source, place, coordinates,
timezone, units, state, fetched time and cache age. Cache lifetime is three
hours (`WEATHER_TTL = 3 * 60 * 60 * 1000`).

Weather states:

| State | UI |
| --- | --- |
| `idle` | **Set location**, `—`, **Weather needs a location** |
| `loading` | **Fetching Open-Meteo…**, source **Open-Meteo · fetching** |
| `live` | Forecast + **Open-Meteo · live** |
| `cached` | Cached forecast + **Open-Meteo · cached** + cache age |
| `error` | **Weather unavailable** + **Retry** |

There is no hardcoded city, temperature, condition or “feels like” value. A
successful test with Lisbon returned a live Open-Meteo forecast; that value is
not part of the default state and is not written into source.

## Save state

Keys:

- Design: `lumen.mockup.v2`
- Weather: `lumen.mockup.weather.v2`
- Retired: `lumen-studio-study-v1` (removed on load; never read as current)

The save path writes the design payload, then reads it back to confirm the local
store is usable. The footer and topbar distinguish **Local only**, **Saving
locally…**, **Saved locally in this browser**, and **Local save unavailable**.
There is no remote design API and no claim that a save survives a different
browser or device.

## Clock, battery and version

- Clock/date: `Date` and `Intl.DateTimeFormat`; no authored time.
- Battery: `navigator.getBattery()` when available. Percentage and charging
  state are rendered only after a successful read; the battery element starts
  hidden. If the API is absent, it remains hidden and labelled unavailable.
- Version: fetched from `./version.json` with `cache: "no-store"`. The build
  copies the repository root `version.json`; the current value is `1.11.0`
  (`versionCode` 24). A failed fetch produces **Version unavailable**.

## Library and commands

The library is a real catalog view over the five arrays. Selecting a pattern,
motif, typeface or palette applies it to the surface; add-ons toggle real guide
or motion settings. Counts in the navigation and filter chips come from those
arrays. Command palette actions resolve to the same functions as the visible
controls; there is no separate fake command list.

## Native data

Notifications, media sessions, Wi-Fi/Bluetooth, Focus, brightness, volume,
installed apps and system quick settings are not available to a browser. The
reference does not fabricate values for them. See `truth-brief.md` for the
labels shown on Lock and Shade.
