# Balanced Orchestration and Terminal Viewport Design

## Goal

Prepare a separate Windows Orca branch that keeps the existing Codex session and
native-chat fixes, preserves terminal position when switching projects, and uses
parallel agents without defaulting every task to expensive reasoning.

The branch is `balanced-orchestration-terminal-scroll`, based on
`codex-session-scope-fix`.

## Inputs

- The observed terminal jumps to the top after opening or switching a project.
- Recent runs consumed too much usage when Sol Ultra/XHigh parents spawned many
  workers with inherited settings.
- The user's preferred policy is Balanced by default, with temporary additional
  parallelism when independent work would otherwise take too long.
- The operating guidance in
  https://channel.khakhalev.com/longreads/gpt-5-6-sol-unlimited-use: use
  Sol High for normal work, reserve XHigh for exceptional review, avoid automatic
  Ultra and fast mode, and bound subagent fan-out.

## Terminal Viewport Fix

### Current behavior

The visibility resume path calls `captureViewportPositions`, but discards the
returned scroll-state map. A heavy project/worktree resume can then fit and
recreate xterm rendering without restoring the user's previous viewport. The
result is a jump, commonly to the top of the terminal.

### Desired behavior

- Switching away from a project captures each visible terminal's scroll state.
- Returning to the project restores that state after xterm layout settles.
- A terminal that was following output remains at the bottom.
- A terminal manually scrolled into history returns to the same visible content.
- New output that arrived while hidden follows the existing output-intent policy;
  it must not cause a stale deferred restore to rewind a user's later scroll.
- Normal tab switching keeps the existing light resume path.

### Implementation boundary

`resumeTerminalVisibility` will retain and restore the captured state through the
existing `restoreScrollStateAfterLayout` mechanism. No new scroll-state store is
needed. Tests will cover heavy resume for both pinned history and follow-output.

## Balanced Orchestration

### User-facing policy

The Orchestration settings page gets a Balanced policy enabled by default:

- Base concurrency: 3 active workers.
- Burst concurrency: up to 5 workers only for independent ready tasks.
- Routine work: Sol High-equivalent parent policy.
- Deep review: at most one XHigh reviewer after implementation, when the task
  explicitly requires difficult verification or a concrete defect remains.
- Ultra: never selected automatically.
- Fast mode: never selected automatically.
- Additional review rounds: only after a reviewer reports a concrete unresolved
  defect.
- Workers stop after reporting completion and do not start adjacent work.

The UI will expose the base and burst worker limits so the user can reduce or
increase parallelism without changing reasoning quality. It will explain that
parallelism and reasoning effort are separate costs.

### Enforcement boundary

Orca can enforce concurrency for Orca-managed worker terminals and can inject a
compact cost policy into coordinator and worker preambles. Codex internal
`spawn_agent` calls currently inherit the parent model/effort and do not expose a
reliable Orca per-child override. Therefore:

- Orca-managed dispatches are hard-capped by the configured limits.
- Coordinator instructions require the Balanced reasoning policy and bounded
  fan-out for internal Codex subagents.
- The UI does not claim that Orca can independently change an internal child
  model when Codex does not expose that control.

### Adaptive burst rule

Burst slots may be used only when multiple ready tasks have no dependency edge
between them. A single large task does not justify five workers. If fewer than
four independent tasks are ready, the coordinator stays at the base limit.

The default coordinator limit changes from the current fixed four workers to a
Balanced policy of three, with a maximum burst of five. Existing explicit
runtime limits remain authoritative when supplied.

## Persistence and Compatibility

- Add orchestration policy fields to `GlobalSettings` with defaults for existing
  installations.
- Settings updates use the existing partial settings merge and IPC path.
- Older settings files without the fields load as Balanced defaults.
- Existing explicit coordinator `maxConcurrent` callers continue to work.
- No API key, Codex account, or model-selection data is stored by this feature.

## Tests

1. Add failing terminal resume tests proving captured pinned and bottom states are
   restored after heavy layout resume.
2. Add policy unit tests for base limit, independent-task burst, dependency-bound
   tasks, explicit overrides, and the one-deep-review rule.
3. Add Orchestration settings tests for defaults, persistence, and user changes.
4. Run focused Vitest suites, type checking, and the Windows production build.
5. Smoke-test the packaged app by switching between projects and checking both a
   bottom-following terminal and a manually scrolled terminal.

## Delivery

- Keep all work on `balanced-orchestration-terminal-scroll`.
- Build the Windows unpacked app from this branch.
- Record the exact branch and commit so the work computer can fetch and check it
  out the next day.
- Do not push unless the user explicitly asks for a remote push.
