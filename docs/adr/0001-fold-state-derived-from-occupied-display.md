# ADR 0001 — Fold state is derived from the display the window occupies

- **Status:** Accepted
- **Date:** 2026-11-30
- **Scope:** `android/app/src/main/java/os/lumen/cover/SurfaceResolver.java`, the `surface` diagnostics payload,
  Settings → Diagnostics & platform → Cover surface.

## Context

Lumen ships two surfaces for the Galaxy Z Flip7: `MainScreenActivity` on the 1080 × 2400 inner panel and
`MainActivity` on the 948 × 1048 FlexWindow. Something has to decide which one loads, and the diagnostics sheet
has to say what the phone's hinge is doing, because the Cover OS build order keys sensor work
(`WHEN fold is 60-120°`, `ON hand wave`) off that reading.

Android offers no public "is the hinge closed" call:

- **`DeviceStateManager`** is a `@SystemApi`. A third-party APK cannot call it on a retail device.
- **Jetpack WindowManager** is the public folding API (`WindowLayoutInfo`, `FoldingFeature`), but this build does
  not link it. `android/` is compiled by `scripts/build-apk.sh` with `javac` and AAPT against `android.jar`, with
  no AAR dependency graph to hang `androidx.window` on.
- **Reflection on hidden classes** is blocked by the non-SDK interface restrictions from Android 9, and it is a
  guess even where it runs.

A wrong reading here is not cosmetic. The cover surface is the entire UI for a 4.1″ window; loading the inner
layout on it, or the reverse, is a launcher that does not work. The alternative to a guess is not another guess,
it is a narrower claim.

The deciding fact is that the surface and the fold are the same fact seen twice: the Flip7's cover panel is only
reachable while the phone is folded, and the inner panel only while it is open. The display the window occupies
therefore implies the hinge, without asking the hinge.

## Decision

1. **The fold state is derived from the decided surface.** `SurfaceResolver.foldStateFor(surface)` returns
   `folded` for `cover`, `unfolded` for `main`, and `unknown` for anything else — including `null` and a surface
   it has never heard of.
2. **It is recomputed on every evaluation, never cached from an earlier trigger.** `resolve()` writes
   `decision.foldState` each time from the surface actually loaded, so a retained surface keeps its fold state
   and a surface that moved never reports the reading of the display it left.
3. **The diagnostics say where the value came from.** The `surface` payload carries `foldState`,
   `foldStateSource: "display"`, a `foldStateDetail` sentence explaining that no folding API is linked, and
   `foldStateApi: "unavailable"`. Settings renders the source beside the value rather than presenting a bare
   reading. The README field table is the contract and `SurfaceDiagnosticsContractTest` compares it with the
   payload the bridge emits, so a field cannot be added or dropped on one side alone.
4. **A fold is detected as a display change, not as a hinge callback.** Resolution runs on create,
   configuration change, resume, new intent, and every display-added / removed / changed event. A fold changes
   which display is active, so the display event is the fold trigger.
5. **Rebuild only on a changed answer.** When the decided surface equals the loaded one, the WebView and widget
   host are left alone; when it differs, they are rebuilt once with the matching `?surface=` and
   `main.ids` / `cover.ids` settings key. The fold state travels with that rebuild.

Evidence in the tree: `SurfaceResolverTest` (9 JVM tests) pins the precedence and
`foldStateFollowsTheDecidedSurfaceForEverySignal`, including `foldStateFor` on `null`, `""` and an unknown
surface; `MainActivitySurfaceTest` (5 Robolectric tests) pins the rebuild rule, and
`foldTransitionSwitchesLayoutAndNeverReportsAStaleReading` drives cover → inner → repeated trigger and requires
`folded` → `unfolded` → still `unfolded`.

## Consequences

- **No dependency, no hidden API, no invention.** The build stays a `javac`/AAPT build, and the app never presents
  a value it did not receive. Both the surface decision and the fold reading come from one tested function.
- **The reading is only as fine-grained as the surface.** There is no half-open state: the fold angles the brief
  asks for (60–120°) cannot be read at all, so the two sensor sentences stay unoffered rather than being wired to
  something that would never fire. Haptic and flashlight are modelled honestly in the browser for the same reason.
- **It can be wrong about the hinge while being right about the display.** On a retail Flip7 the physical cover
  panel is owned by Samsung's FlexWindow, so a third-party app can be on the inner display with the phone shut.
  The derived state then says `unfolded` although the hinge is closed. `foldStateSource: "display"` is what makes
  that visible, and the Settings sheet states the limitation instead of hiding it.
- **The contract leaves room for a real reading.** If a build ever links Jetpack WindowManager, add
  `folding-feature` as a source and keep `display` as the fallback; `foldStateSource` is already in the payload
  and the contract test, so the change is additive.

## Alternatives considered

| Alternative | Why not |
| --- | --- |
| Link Jetpack WindowManager and read `FoldingFeature` | The honest reading, but it needs an AAR dependency graph this `javac`/AAPT build does not have. A build-system change is a larger decision than the surface fix it would serve, and it is still not required to pick the surface correctly. |
| Call `DeviceStateManager` | `@SystemApi`; unavailable to a third-party APK. |
| Reflect on hidden fold classes | Blocked by non-SDK interface restrictions, and a guess presented as a reading is worse than a labelled derivation. |
| Derive the fold from the window aspect ratio | A window can be resized, mirrored or letterboxed; shape is not the hinge. Aspect is used only as the last-resort surface fallback when the platform reports no display identity at all, and it is labelled `aspect-fallback`. |
| Always report `unknown` | Loses the one thing that is actually known — which display the window is on — and leaves Settings unable to explain the surface choice. |
| Report the prototype's fold angle | Nothing in this build can measure it. A number with no source is the invented value this decision exists to avoid. |

## References

- `android/app/src/main/java/os/lumen/cover/SurfaceResolver.java` — the precedence, `foldStateFor`, `resolve()`
  and `diagnostics()`.
- `android/app/src/test/java/os/lumen/cover/SurfaceResolverTest.java`,
  `android/app/src/test/java/os/lumen/cover/MainActivitySurfaceTest.java` — the JVM and Robolectric proofs.
- `README.md` — *Two surfaces, two layouts*, *Surface diagnostics fields*; `docs/agents/cover-os.md` for the
  brief's sensor sentences this decision leaves unoffered.
