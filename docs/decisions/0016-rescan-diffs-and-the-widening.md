# ADR-0016: Rescans Propose Diffs — and the Widening They Earn

- Status: **Proposed** (2026-07-25, awaiting the increment-8 completion report)
- Date: 2026-07-25
- Scope: increment 8 — the other half of invariant 8 for a fresh consumer:
  "Rescans propose diffs; they never silently rewrite accepted configuration."
  `continuity init` on an onboarded project becomes the rescan and renders a
  reviewable diff or an honest "no change"; a second acceptance is a new
  profile version with its own Decision, never a rewrite; the profile gains
  the drift refusal Procedures have had since increment 5; the recorded entry
  condition (ADR-0015 D4) fires, so `commands`/`command_ref` widen and the
  exit-code Check `official.declared-command-succeeds@1.0.0` ships beside the
  test Check; the grown-consumer proof runs hermetically through the packed
  binary; and this repository opens, accepts, runs, and commits its own
  ten-condition increment-8 Case.
- Supersedes nothing. Extends ADR-0014 (D8/D9/D12) and ADR-0015 (D3/D4), and
  applies ADR-0012 D2's fail-closed resolution pattern to bound commands.

> **Stub.** This file is created at checkpoint 0 at status Proposed so the
> increment-8 Case's ADR assertions have something true to read (the ADR is
> present, at the expected status, and names increment 8). The full decision,
> the correspondence table carried forward with its two new rows, and the
> mechanical deviations are written at checkpoint 10.
