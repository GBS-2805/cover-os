# Parity Waves 0–1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `executing-plans` to work this plan task-by-task, or `references/subagent-driven-development.md` for a fresh implementer and reviewer per task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the capability registry's write paths honest, then give the binding contract the two things the remaining rows need: an element target and generated controls.

**Architecture:** Wave 0 repairs the two defects the parity review confirmed — a main document whose only limit is `effects` fails validation, and the effect count never falls when a finite animation ends. Wave 1 widens `SurfaceBinding` with an optional element target and mounts the registry's existing generated controls in Studio, converting the hand-built Limits group first. Nothing in this plan binds a new row: the element-scope rows wait on the decision recorded in the design doc.

**Tech Stack:** TypeScript, React, Vite; verification through `bun run verify:*` and the Playwright harness. No JS unit-test framework exists in this repo, so a "test" is a `check(...)` in a gate script.

**Spec:** `docs/superpowers/specs/2026-12-01-parity-design.md`

## Global Constraints

- Equal, not synced: each surface reads and writes its own document; no shared key, no mirroring.
- No new dependency; no second renderer; every look still composes as `RenderNode`s.
- A validator's range is the authority for a control: a generated control may not write a value the document refuses.
- No weakened checks: the parity floor rises with every batch that lands, never falls.
- `bun run verify:gates` before any commit; one commit per task.

## Review Focus

1. A main document that has only one of the two limits must validate and save — the defect this plan fixes first.
2. A finite animation ending must make the count fall with no tap, mutation or resize.
3. An element binding must refuse a call with no element rather than silently editing the document root.
4. Generated controls must clamp to the document's own range, not the row's default.
5. Converting the Limits group must not change any `data-studio-token` or the value it writes.

---

### Task 1: A document with one limit validates

**Files:**
- Modify: `scripts/verify-theme.mjs` (new check after the effects-cap check)
- Modify: `src/os/schema/theme.ts:446-455`
- Modify: `src/os/contracts/documents.ts:198-206`

**Interfaces:**
- Produces: `performance?: { frameBudget?: number; effects?: number }` — each limit optional; absent means the shipped default (16 ms, 2 effects), applied by `frameBudget()` and `effectBudget()`.

- [ ] **Step 1: Write the failing check**

```js
/* Either limit alone is a valid document: a save that moves one must not be refused for the other. */
check(
  validateTheme({ ...artDefaults, performance: { effects: 6 } }).ok &&
    validateTheme({ ...artDefaults, performance: { frameBudget: 24 } }).ok,
  'either limit alone is a valid theme document, so one control can be moved without the other',
)
```

- [ ] **Step 2: Run it to verify it fails**

Run: `bun run verify:theme`
Expected: FAIL — `performance.frameBudget must be a number between 4 and 32`, because `number()` at `schema/theme.ts:145` rejects `undefined`.

- [ ] **Step 3: Make both limits optional**

In `src/os/schema/theme.ts`, guard the frame-budget branch the same way the effects branch is guarded, and in `src/os/contracts/documents.ts` declare both fields optional. The readers already default an absent value in `frameBudget()` / `effectBudget()`.

- [ ] **Step 4: Run it to verify it passes**

Run: `bun run verify:theme`
Expected: PASS, 241 checks.

- [ ] **Step 5: Commit**

```bash
git add scripts/verify-theme.mjs src/os/schema/theme.ts src/os/contracts/documents.ts
git commit -m "Let a theme document carry either limit alone"
```

### Task 2: The count falls when a finite animation ends

**Files:**
- Modify: `scripts/verify-browser.mjs` (new check in the 390 face block)
- Modify: `src/os/lib/useEffectBudget.ts`

**Interfaces:**
- Produces: `useEffectBudget(budget, anchor)` re-measures on `animationend` and `animationcancel` from its root, in addition to mount, mutation, resize and visibility.

- [ ] **Step 1: Write the failing check**

```js
/* A finite animation ends with no tap, mutation or resize; the count has to follow it. */
const finite = await phonePage.evaluate(async () => {
  const face = document.querySelector('[data-cover-face]')
  const style = document.createElement('style')
  style.textContent = '@keyframes check-finite{from{opacity:1}to{opacity:0}}'
  document.head.appendChild(style)
  const probe = document.createElement('span')
  probe.style.cssText = 'position:absolute;top:0;left:0;width:4px;height:4px;animation:check-finite 250ms linear 1'
  face.appendChild(probe)
  const read = () => Number(face.getAttribute('data-effect-running') ?? -1)
  await new Promise((resolve) => setTimeout(resolve, 120))
  const during = read()
  await new Promise((resolve) => setTimeout(resolve, 900))
  const after = read()
  probe.remove()
  style.remove()
  return { during, after }
})
check(finite.during === 1 && finite.after === 0, `the effect count falls when a finite animation ends: ${JSON.stringify(finite)}`)
```

- [ ] **Step 2: Run it to verify it fails**

Run: `bun run verify:browser`
Expected: FAIL — `{"during":1,"after":1}`: the animation has ended, the count has not.

- [ ] **Step 3: Listen for the end of an animation**

In `useEffectBudget`'s layout effect, add one `animationend` and one `animationcancel` listener on the root that schedule `run` on the next frame, and remove both in the cleanup. They are the only signals a finite animation gives when it stops by itself; the mutation observer sees starts, not ends.

- [ ] **Step 4: Run it to verify it passes**

Run: `bun run verify:browser`
Expected: PASS — `{"during":1,"after":0}`.

- [ ] **Step 5: Commit**

```bash
git add scripts/verify-browser.mjs src/os/lib/useEffectBudget.ts
git commit -m "Re-count effects when an animation ends on its own"
```

### Task 3: The binding contract gains an element target

**Files:**
- Modify: `src/os/bindings.ts` (the `SurfaceBinding` interface and `binder`)
- Modify: `scripts/verify-capabilities.mjs` (element-scope round trip)

**Interfaces:**
- Produces: `BindingScope = 'surface' | 'element'`; `CapabilityElement = { id: string; type: string }`; `SurfaceBinding<Doc>` gains `scope?: BindingScope` and an optional `element` parameter on `read` and `write`, in that order after the existing arguments. The nine existing entries compile unchanged.

- [ ] **Step 1: Write the failing check**

In `verify-capabilities.mjs`, for every row whose `scope` is `element`, require its binding to declare `scope: 'element'`, and run its round trip with a sample element (`{ id: 'p9', type: 'text' }`). Today no element row is bound, so the assertion is that the gate *knows* how to test one — assert the rule with a synthetic binding in the script and expect the run to print the new rule's line.

- [ ] **Step 2: Run it to verify it fails**

Run: `bun run verify:capabilities`
Expected: FAIL with `element binding sample does not declare scope: 'element'`.

- [ ] **Step 3: Widen the interface and the gate**

Add the scope and the optional element parameter. Keep `binder(surface, id)` unchanged. In the gate, require `scope: 'element'` on any element row's binding and call `read(doc, element)` / `write(doc, value, element)` for it.

- [ ] **Step 4: Run it to verify it passes**

Run: `bun run verify:capabilities && bun run typecheck`
Expected: PASS; parity unchanged (no row is bound on the new scope yet).

- [ ] **Step 5: Commit**

```bash
git add src/os/bindings.ts scripts/verify-capabilities.mjs
git commit -m "Give the binding contract an element target"
```

### Task 4: Studio draws its bound limits from the registry

**Files:**
- Modify: `src/os/studio/Inspector.tsx` (extend `controlFor` to the document's ranges)
- Modify: `src/os/studio/StudioApp.tsx:1329-1362` (replace the three hand-built Limit rows with the generated ones)
- Verify: `scripts/verify-browser.mjs` (`narrowForm`, the `setStudioFrameBudget` / `setStudioEffects` / `setStudioFloor` checks)

**Interfaces:**
- Consumes: `CapabilityInspector`'s `onEdit(capability, value)` contract.
- Produces: the same `data-studio-token` values (`performance.frameBudget`, `performance.effects`, `a11y.targets`) and the same written values, drawn from the registry rather than hand-written.

- [ ] **Step 1: Run the checks that must keep passing**

Run: `bun run verify:browser`
Expected: PASS (577+ checks) — record this as the baseline before the conversion.

- [ ] **Step 2: Convert the Limits group**

Replace the three hand-built `StudioRange` blocks with generated rows for the bound limits, passing each row's document range (`FRAME_BUDGET_LIMITS`, `EFFECT_LIMITS`, `TARGET_FLOOR_LIMITS`) so the control cannot write a value the validator refuses. Keep the `data-studio-token` attribute on each row.

- [ ] **Step 3: Run the same checks**

Run: `bun run verify:browser`
Expected: PASS with the same tokens and values; the 390 limit-row check still measures three rows. (There is no
`verify:studio` script in this repo; the Studio rows are covered by the browser harness.)

- [ ] **Step 4: Commit**

```bash
git add src/os/studio/Inspector.tsx src/os/studio/StudioApp.tsx
git commit -m "Draw Studio's bound limits from the registry"
```

## Not in this plan

The element-scope rows themselves. They need the main-element decision recorded in the design doc (§4): build main an element model, or narrow those 19 rows to the cover with a reason. Wave 1 lands the contract either way; binding the first element row is the task after that decision.
