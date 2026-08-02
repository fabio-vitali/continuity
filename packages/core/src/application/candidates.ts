import type { ProjectionState } from '../projection.js';

/**
 * **What the record says about durable candidate artifacts** (ADR-0039 D-F and
 * D-G, implemented by ADR-0046).
 *
 * Two questions live here, and both are answered from the projection alone:
 * which Run a candidate's identity is anchored to, and which artifacts anything
 * still needs. Everything in this module is **pure** — no ports, no I/O, no
 * clock, no filesystem. The artifact's own bytes are the adapter's business; the
 * record's opinion about them is this module's, and the two never mix.
 *
 * **The artifact grants nothing.** Nothing here asks whether a file exists, and
 * nothing here can be used to find one: a caller says which digests the record
 * names and which it still needs, and the collector matches that against what is
 * on disk. There is no path from "a bundle is in the directory" to "a Run may
 * use it", and there is nowhere for one to be added.
 */

/**
 * The **origin Run** of the continuation chain this attempt belongs to: the
 * first Run in it, found by following `resumes_run_id` back (ADR-0039 D-G).
 *
 * **It takes a hop from 2026-07-31** (ADR-0048). Until then a Procedure that
 * declared a delegation step refused continuation by name, so a Run that produced
 * a candidate could never carry `resumes_run_id` and the walk was always a no-op.
 * It was implemented anyway, in `C07`, for the reason D-G gives: the candidate
 * ref is a pure function of a Run id, and a continuation is a **new Run with a
 * new id** — so a resumed publishing Run computing a ref from *its own* id would
 * push a second branch, and the `ls-remote` preflight would have no reason to
 * refuse it. One human grant, two branches. Anchoring to the origin makes `C08`'s
 * reservation and `C09`'s inheritance the same fact, discovered once and now used
 * twice.
 *
 * The walk is bounded by the Runs it has already seen. A record cannot contain a
 * cycle — `resumes_run_id` names a Run that already existed — but a function
 * that walks a record should not be able to hang on one either.
 */
export function originRunId(
  state: ProjectionState,
  runId: string,
  resumesRunId: string | null,
): string {
  let origin = runId;
  let hop = resumesRunId;
  const seen = new Set<string>([runId]);
  while (hop !== null && hop !== undefined && !seen.has(hop)) {
    seen.add(hop);
    origin = hop;
    hop = state.runs.get(hop)?.record.resumesRunId ?? null;
  }
  return origin;
}

/**
 * Every artifact digest something on the record still needs.
 *
 * **The retention rule, as one sentence:** an artifact is needed while the Case
 * that owns its origin Run is open.
 *
 * Why that is sufficient for what `C08` and `C09` need, argued rather than
 * asserted. A publish step is the last step of its Procedure and `run.completed`
 * follows it; `case.completed` follows that. So a publication that crashed
 * mid-way leaves the Run interrupted, `case.completed` unwritten, and the Case
 * open — needed. A publication that was recorded is reconciled by construction,
 * and only then may its Case complete. There is today no state in which a Case is
 * completed and a publication under it is unreconciled. **`C08` introduces
 * reconciliation state, and this predicate is the one place its second clause
 * goes.**
 *
 * **What this deliberately does not distinguish.** An artifact the record has
 * finished with and an artifact the record has never heard of — an **orphan** —
 * are treated identically by the collector, because they are identical in the
 * only way that matters: nothing needs either, and neither may be restored from.
 * Authorization is not a retention question. It is decided in one place and one
 * way — `restoreCandidate` takes a **recorded identity** and verifies the bytes
 * against it — so there is no path from "a bundle is in the directory" to "a Run
 * may use it", and there is nowhere for one to be added.
 */
export function candidateRetention(state: ProjectionState): readonly string[] {
  const needed = new Set<string>();
  for (const run of state.runs.values()) {
    // The Case of the step's own Run. `origin_run_id` names the same Case by
    // construction — a continuation carries its predecessor's Case — so asking
    // the nearer record costs no lookup and says the same thing.
    if (state.cases.get(run.record.caseId)?.lifecycle !== 'open') continue;
    for (const step of run.steps) {
      const digest = step.delegationResult?.candidate?.artifact.digest;
      if (digest !== undefined) needed.add(digest);
    }
  }
  return [...needed];
}
