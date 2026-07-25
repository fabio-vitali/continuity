# ADR-0017: The Catalog Meets Model Churn — Tiers, Snapshots, and the Record

- Status: **Proposed** (2026-07-25, awaiting the increment-9 completion report)
- Date: 2026-07-25
- Scope: increment 9 — does a Model Catalog entry id name a capability tier or
  a model generation? Ships the refresh (Opus 5, Sonnet 5, Fable 5 offered;
  Haiku 4.5 kept, not offered), the `catalog_version` Run-record snapshot, the
  retirement of the unread `capabilities` array, the `offered` field, the
  ADR-0007 amendment written into ADR-0007 itself, the executed ADR status
  changes (ADR-0001–0006 Accepted, ADR-0008 stays Review Draft), and the
  disposition of the four 2026-07-25 process-findings gaps.
- Supersedes nothing. Amends ADR-0007 (the `modelDefault`/`capabilities`
  shape, written into ADR-0007's own text). Extends ADR-0012 D2
  (`answered_via`/binding-vs-advisory) and ADR-0016 D9 (the increment-9
  candidate this increment answers).

> **Stub.** This file is created at checkpoint 0 at status Proposed so the
> increment-9 Case's ADR assertions have something true to read (the ADR is
> present, at the expected status, and names increment 9). The full decision,
> the refresh table, the ADR-0007 amendment summary, the process-findings gap
> dispositions, the mechanical deviations, and the increment-10 candidate are
> written at checkpoint 8.
