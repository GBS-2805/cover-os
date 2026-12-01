# Mockup states

This is the state contract for the reference. A state is only listed as
available when the UI has a real path to it.

## Surface and screen

| State | What the reviewer sees |
| --- | --- |
| Cover / Home | 948 × 1048; live clock/date, weather card, three apps, dock |
| Cover / Lock | Large live clock, date, native notification empty state |
| Cover / Shade | Real preview controls; native Android system state labelled unavailable |
| Inner / Home | 948 × 2106 design canvas; full-panel composition |
| Inner / Lock | Inner-scale clock and native notification state |
| Inner / Shade | Inner-scale preview controls and native system note |
| Presentation | Full-screen copy of the current surface; no Studio chrome; Esc closes |
| Handoff | Read-only tokens, provenance and JSON/CSS download |

## Weather

| State | Trigger | Visible result |
| --- | --- | --- |
| Idle | First load, no stored place | **Set location**, `—`, **Weather needs a location**, **Open-Meteo** |
| Search open | **Set location** or the weather app | Dialog with search, geolocation, units and provenance |
| Searching | Non-empty query submitted | **Searching Open-Meteo…** |
| No results | Search returns none | **No place matched. Try a town or city.** |
| Search failed | Network/HTTP error | **Place search unavailable. Check the connection and retry.** |
| Geolocating | **Use current location** | **Reading your location…** |
| Permission denied | Browser denies geolocation | Denial message; card stays without a forecast; search remains available |
| Loading | Place selected or Retry | **Fetching Open-Meteo…**; source **Open-Meteo · fetching** |
| Live | Forecast response | Temperature, condition, apparent temperature, high/low, source |
| Cached | Stored forecast younger than 3 h | Cached forecast, **Open-Meteo · cached**, cache age |
| Stale/refetch | Stored forecast older than 3 h | Cached values remain visible while a fresh request runs; no invented values |
| Error | HTTP/network failure | **Weather unavailable**, **Retry**, source **Open-Meteo · unavailable** |
| Units | °C / °F control | Values are converted and labelled; source unchanged |

No city, temperature, condition or notification is authored in the default
state. The Lisbon forecast used during testing is a live result, not a fixture.

## Local save

| State | Trigger | Visible result |
| --- | --- | --- |
| Local only | First load with usable storage, nothing written yet | **Local only**; footer **Local save available in this browser** |
| Saving | A design mutation is queued | **Saving locally…** |
| Saved | Write + read-back succeed | **Saved locally in this browser** |
| Loaded | A valid local payload is restored on reload | **Loaded locally**; footer **Local save available in this browser** |
| Unavailable | Storage throws or read-back fails | **Local save unavailable**; no success state |
| Legacy removed | A `lumen-studio-study-v1` key exists | Key is removed on load; current state is used |

## Library and commands

| State | Visible result |
| --- | --- |
| Library closed | Canvas |
| Library open | Five categories: Patterns, Shapes, Typefaces, Palettes, Add-ons |
| Counts | 30 materials · 2 None; add-ons 5 |
| Pattern/motif `None` | No overlay; counts still include the card |
| Empty filter | A clear “no matching materials” result, not an empty silent panel |
| Command palette | Searchable commands and layers; Esc closes; Enter runs |
| Reduced motion | Motion is shortened/disabled where the browser requests it |

## Mobile shell (≤ 760 px)

| State | Visible result |
| --- | --- |
| Cover at 400 × 699 | Artboard fits the canvas; bottom rail remains reachable |
| Inspector closed | Canvas and rail |
| Inspector open | 42dvh sheet above the rail; drag grip, close button and scrollable controls |
| Layers open | Layer/frames panel replaces the sheet; selecting a layer opens the inspector |
| Sheet scrolling | The sheet scrolls internally; the page does not trap the canvas |

The mobile sheet was inspected at a 400 × 699 viewport: the sheet sat above the
bottom rail and the artboard remained behind it. This is a layout check, not a
claim that every control was exercised on a physical phone.

## Fault injection

The gate covers static truth failures: stale build, wrong version, wrong
geometry, hand-typed counts, fake weather fields, unknown actions, remote
assets, stale screenshots, missing docs and forbidden credentials. Browser-level
faults can be exercised with:

- offline devtools during a weather search or forecast;
- geolocation permission denied;
- storage disabled or quota exhausted;
- a 404 for `version.json`;
- a 404 for a font file (the fallback stack must remain readable).
