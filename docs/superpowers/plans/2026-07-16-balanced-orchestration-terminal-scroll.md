# Balanced Orchestration and Terminal Viewport Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Preserve terminal viewport positions across project resumes and make Orca orchestration use bounded, cost-aware parallelism by default.

**Architecture:** Reuse the existing scroll snapshot and deferred restore primitives. Add a shared orchestration-policy resolver, persist it in `GlobalSettings`, pass it into the coordinator, and inject cost guidance into worker preambles while retaining explicit CLI overrides.

**Tech Stack:** Electron, React, TypeScript, Zustand, xterm.js, Vitest, pnpm, electron-builder.

---

### Task 1: Restore terminal viewport after a heavy project resume

**Files:**
- Modify: `src/renderer/src/components/terminal-pane/terminal-visibility-resume.test.ts`
- Modify: `src/renderer/src/components/terminal-pane/terminal-visibility-resume.ts`

- [ ] Write a failing test that returns a scroll-state map from `captureViewportPositions` and expects `restoreScrollStateAfterLayout` for the matching live pane.
- [ ] Run `pnpm test -- src/renderer/src/components/terminal-pane/terminal-visibility-resume.test.ts`; expect failure because the map is discarded.
- [ ] Capture the map once, perform heavy resume and fit, then restore each live pane inside `withSuppressedScrollTracking`.
- [ ] Run the terminal resume and pane-scroll tests; expect pass.
- [ ] Commit as `fix: preserve terminal viewport across project resume`.

The implementation shape is:

```ts
const viewportPositions = captureViewportPositions(!wasVisible)
manager.resumeRendering()
fitPanes(manager)
withSuppressedScrollTracking(() => {
  for (const pane of manager.getPanes()) {
    const state = viewportPositions.get(pane.id)
    if (state) restoreScrollStateAfterLayout(pane.terminal, state)
  }
})
```

### Task 2: Define and normalize Balanced orchestration settings

**Files:**
- Create: `src/shared/orchestration-policy.ts`
- Create: `src/shared/orchestration-policy.test.ts`
- Modify: `src/shared/types.ts`
- Modify: `src/shared/constants.ts`

- [ ] Write failing tests for defaults `{ enabled: true, baseConcurrency: 3, burstConcurrency: 5 }`, base clamping to `1..5`, burst clamping to `base..6`, and valid values.
- [ ] Run `pnpm test -- src/shared/orchestration-policy.test.ts`; expect module-not-found failure.
- [ ] Add `OrchestrationPolicy`, `DEFAULT_ORCHESTRATION_POLICY`, and `normalizeOrchestrationPolicy`.
- [ ] Add `orchestrationPolicy` to `GlobalSettings` and `getDefaultSettings`.
- [ ] Run the shared test; expect pass.
- [ ] Commit as `feat: add balanced orchestration policy`.

The shared contract is:

```ts
export type OrchestrationPolicy = {
  enabled: boolean
  baseConcurrency: number
  burstConcurrency: number
}

export function normalizeOrchestrationPolicy(
  value?: Partial<OrchestrationPolicy> | null
): OrchestrationPolicy
```

### Task 3: Enforce adaptive runtime concurrency and worker guidance

**Files:**
- Modify: `src/main/runtime/orchestration/coordinator.test.ts`
- Modify: `src/main/runtime/orchestration/coordinator.ts`
- Modify: `src/main/runtime/orchestration/preamble.test.ts`
- Modify: `src/main/runtime/orchestration/preamble.ts`
- Modify: `src/main/runtime/rpc/methods/orchestration-gates.ts`
- Modify: `src/main/runtime/orca-runtime.ts`

- [ ] Write failing coordinator tests: three ready tasks stay at base, five ready tasks reach burst, and explicit `maxConcurrent` overrides policy.
- [ ] Write a failing preamble test for routine High, one XHigh final reviewer, no automatic Ultra/fast, bounded child fan-out, and no review retry without a defect.
- [ ] Run focused orchestration tests; expect policy failures.
- [ ] Extend `CoordinatorOptions` with a normalized policy. Explicit `maxConcurrent` remains authoritative; otherwise use burst only when dispatched plus ready tasks reaches four.
- [ ] Pass persisted policy from `orchestration.run` through `runtime.getSettings()`.
- [ ] Add a compact Balanced policy block to dispatched worker preambles when enabled.
- [ ] Run coordinator, preamble, and orchestration RPC tests; expect pass.
- [ ] Commit as `feat: bound orchestration worker cost`.

### Task 4: Expose Balanced controls in Settings

**Files:**
- Modify: `src/renderer/src/components/settings/OrchestrationPane.test.tsx`
- Modify: `src/renderer/src/components/settings/OrchestrationPane.tsx`
- Modify: `src/renderer/src/components/settings/orchestration-search.ts`

- [ ] Write failing UI tests for enabled Balanced mode and base/burst values `3 / 5`; assert changes call `updateSettings` with a normalized full policy.
- [ ] Run the pane test; expect missing-control failure.
- [ ] Add an established settings toggle and compact `Select` controls. State that worker count changes parallelism, while internal Codex children inherit parent effort.
- [ ] Run the pane test; expect pass.
- [ ] Commit as `feat: configure balanced orchestration`.

### Task 5: Verify and package Windows Orca

**Files:**
- Modify only if verification exposes a defect.

- [ ] Run the five focused test files from Tasks 1-4.
- [ ] Run `pnpm typecheck`.
- [ ] Run `pnpm build:win`; expect `dist/win-unpacked/Orca.exe`.
- [ ] Launch the packaged app and verify project switching preserves a manually scrolled terminal.
- [ ] Verify Settings > Orchestration shows Balanced `3 / 5` defaults.
- [ ] Confirm a clean branch and report the final commit and work-computer fetch instructions. Do not push without explicit approval.
