import type { ProcedureDefinition } from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { acceptCaseCommand, openCaseCommand } from './application/cases.js';
import { readState } from './application/context.js';
import { acceptProfileProposal, proposeProfile } from './application/onboarding.js';
import { startRunCommand } from './application/runs.js';
import { submitSignal } from './application/signals.js';
import { UsageError } from './errors.js';
import type {
  ApplicationPorts,
  BaseBranchRelation,
  ObservedPullRequest,
  OpenPullRequestRequest,
  PublicationPort,
  PublicationTarget,
  PullRequestOutcome,
  PushCandidateRequest,
  PushOutcome,
} from './ports.js';
import { publishedCandidateUnder, unreconciledCandidatesUnder } from './publication.js';
import {
  createTestPorts,
  DELEGATION_PROCEDURE,
  PROPOSAL,
  SIGNAL_ENVELOPE,
  StubPublication,
  StubScanner,
  StubWorkspace,
  TEST_ENVELOPE,
  WORKER_COMMAND,
} from './test-doubles.js';

/**
 * `C08`'s falsification set: **the publication crash boundary, and the grant that
 * a crash used to leave standing** (review finding R2, `consolidation-program.md`
 * §6's `C08` matrix — **ten rows**, counted in this session).
 *
 * Every fault here is injected by a deterministic seam and never by timing: a
 * publication port that throws at a chosen provider call, and a ledger whose
 * `append` throws at a chosen call (the seam `C07` built and this session
 * copies). **A thrown port call and `kill -9` leave byte-identical durable
 * state** — the executor loop has a `finally` and no `catch`, so the exception
 * escapes `startRunCommand` and the Run is abandoned for the next write session
 * to sweep. That is what makes a crash reproducible in one process.
 *
 * The provider's own state is the judge, exactly as the matrix requires: how many
 * branches it holds, how many pull requests, and how many writes it was asked
 * for. Never a string in an output.
 */

const CHECK_ID = 'official.declared-test-passes';
const TEST_NAME = 'orders outbox dispatches once';

/** The candidate commit `StubWorkspace` makes, deterministically. */
const CANDIDATE_COMMIT = 'c'.repeat(40);
/** Somebody else's bytes, at a name this product reserved. */
const FOREIGN_COMMIT = '9'.repeat(40);
/** What the provider reports at the base branch when it holds one. */
const BASE_BRANCH_SHA = 'f'.repeat(40);

const PUBLISH_PROCEDURE: ProcedureDefinition = {
  ...DELEGATION_PROCEDURE,
  procedureId: 'project.delegate-verify-publish',
  mutating: true,
  steps: [
    ...DELEGATION_PROCEDURE.steps,
    { stepId: 'publish-candidate', title: 'Publish the candidate', executor: 'publish' },
  ],
};

const WORKER_PROFILE = { ...PROPOSAL, commands: { ...PROPOSAL.commands, worker: WORKER_COMMAND } };

const CHANGED = {
  diff: {
    changedPaths: ['src/outbox.ts'],
    filesChanged: 1,
    insertions: 3,
    deletions: 1,
    patch: 'diff --git a/src/outbox.ts b/src/outbox.ts\n',
  },
};

/** What a killed process leaves behind, raised from inside a provider call. */
class ProcessDied extends Error {
  constructor(at: string) {
    super(`the process died ${at}`);
  }
}

type CrashPoint = 'before-push' | 'after-push' | 'after-pull-request';

/**
 * A provider that dies at a chosen point of the publish arm. It delegates every
 * call to a real {@link StubPublication}, so the provider's state after the crash
 * is exactly the state the completed calls left — which is the whole point.
 */
class CrashingPublication implements PublicationPort {
  constructor(
    readonly inner: StubPublication,
    private at: CrashPoint | null,
  ) {}

  /** Stop crashing: the next Run runs to the end, against the same provider. */
  survive(): void {
    this.at = null;
  }

  resolveTarget(): Promise<PublicationTarget> {
    return this.inner.resolveTarget();
  }
  assertPublishCredential(): void {
    this.inner.assertPublishCredential();
  }
  remoteRefSha(target: PublicationTarget, ref: string): Promise<string | null> {
    return this.inner.remoteRefSha(target, ref);
  }
  baseBranchSha(target: PublicationTarget): Promise<string | null> {
    return this.inner.baseBranchSha(target);
  }
  baseBranchRelation(sha: string, baseRevision: string): Promise<BaseBranchRelation> {
    return this.inner.baseBranchRelation(sha, baseRevision);
  }
  pullRequestForHead(target: PublicationTarget, ref: string): Promise<ObservedPullRequest | null> {
    return this.inner.pullRequestForHead(target, ref);
  }

  async pushCandidate(request: PushCandidateRequest): Promise<PushOutcome> {
    if (this.at === 'before-push') throw new ProcessDied('before the push');
    const outcome = await this.inner.pushCandidate(request);
    if (this.at === 'after-push') throw new ProcessDied('after the push, before the append');
    return outcome;
  }

  async openPullRequest(request: OpenPullRequestRequest): Promise<PullRequestOutcome> {
    const outcome = await this.inner.openPullRequest(request);
    if (this.at === 'after-pull-request') {
      throw new ProcessDied('after the pull request, before the append');
    }
    return outcome;
  }
}

/**
 * A provider whose branch and pull request are **already there** when the arm
 * acts, and absent when the preflight looks. That is W3 and W4 seen from the
 * inside: the state a reconciler finds, staged without a second process.
 */
class StagedPublication extends StubPublication {
  #reads = 0;
  constructor(
    private readonly staged: { readonly sha: string | null; readonly pullRequestBase?: string },
  ) {
    super();
  }

  /** Absent to the preflight; whatever was staged from the act onwards. */
  override async remoteRefSha(target: PublicationTarget, ref: string): Promise<string | null> {
    this.#reads += 1;
    if (this.#reads === 1) return null;
    if (this.staged.sha !== null && !this.remoteRefs.has(ref)) return this.staged.sha;
    return super.remoteRefSha(target, ref);
  }

  override async pullRequestForHead(
    target: PublicationTarget,
    ref: string,
  ): Promise<ObservedPullRequest | null> {
    const base = this.staged.pullRequestBase;
    if (base !== undefined && !this.openPullRequests.has(ref)) {
      return { number: 3, url: 'https://github.com/octo/tiny-orders/pull/3', state: 'open', base };
    }
    return super.pullRequestForHead(target, ref);
  }
}

async function publishingProject(publication: PublicationPort): Promise<ApplicationPorts> {
  const ports = createTestPorts({
    definitions: new (await import('./test-doubles.js')).StubDefinitions(PUBLISH_PROCEDURE),
    scanner: new StubScanner(WORKER_PROFILE),
    workspace: new StubWorkspace(CHANGED),
    publication,
  });
  const proposal = await proposeProfile(ports);
  await acceptProfileProposal(ports, TEST_ENVELOPE, {
    proposal,
    reasonCode: 'matches-observed-facts',
  });
  return ports;
}

async function grantedCase(ports: ApplicationPorts): Promise<string> {
  const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
  if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
  const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
    fromSignalId: submitted.signal.signalId,
    title: 'Verify the declared outbox test',
    intendedOutcome: 'The declared outbox test passes with Proof.',
    conditionStatement: `The declared test "${TEST_NAME}" passes.`,
    checkId: CHECK_ID,
    checkVersion: '1.0.0',
    params: { test_name: TEST_NAME },
  });
  await acceptCaseCommand(ports, TEST_ENVELOPE, {
    caseId: opened.case.caseId,
    reasonCode: 'outcome-agreed',
    mayPublish: true,
  });
  return opened.case.caseId;
}

const runPublishing = (ports: ApplicationPorts, caseId: string) =>
  startRunCommand(ports, TEST_ENVELOPE, {
    caseId,
    procedureId: PUBLISH_PROCEDURE.procedureId,
    procedureVersion: PUBLISH_PROCEDURE.version,
  });

/** Whatever a Run threw, so a crash can be asserted rather than swallowed. */
async function died(work: Promise<unknown>): Promise<Error> {
  try {
    await work;
  } catch (error) {
    return error as Error;
  }
  throw new Error('expected the Run to die');
}

/** Whatever a command refused with. */
async function refused(work: Promise<unknown>): Promise<UsageError> {
  try {
    await work;
  } catch (error) {
    if (error instanceof UsageError) return error;
    throw error;
  }
  throw new Error('expected a refusal');
}

/** Every candidate branch the provider holds. */
const branches = (provider: StubPublication): readonly string[] => [...provider.remoteRefs.keys()];

// ------------------------------------------------------- the five crash points --

describe('C08: every publication crash point leaves one durable state', () => {
  it('W1/W2 — dying before the push leaves the provider empty and the grant standing', async () => {
    const provider = new CrashingPublication(new StubPublication(), 'before-push');
    const ports = await publishingProject(provider);
    const caseId = await grantedCase(ports);

    await died(runPublishing(ports, caseId));

    expect(branches(provider.inner)).toHaveLength(0);
    const state = await readState(ports);
    expect(publishedCandidateUnder(state, [...state.decisions.keys()].at(-1) ?? '')).toBeNull();

    // Nothing happened, so a fresh Run is an ordinary first publication.
    provider.survive();
    await runPublishing(ports, caseId);
    expect(branches(provider.inner)).toHaveLength(1);
    expect(provider.inner.pullRequests).toHaveLength(1);
  });

  it('W3 — dying after the push must not let a fresh Run open a second branch', async () => {
    const provider = new CrashingPublication(new StubPublication(), 'after-push');
    const ports = await publishingProject(provider);
    const caseId = await grantedCase(ports);

    await died(runPublishing(ports, caseId));

    // The provider holds the branch. The ledger holds no publish step.
    expect(branches(provider.inner)).toHaveLength(1);
    expect(provider.inner.pullRequests).toHaveLength(0);

    // One human grant, one branch — across a crash and a fresh Run.
    provider.survive();
    await runPublishing(ports, caseId).catch(() => undefined);
    expect(branches(provider.inner)).toHaveLength(1);
  });

  it('W4 — dying after the pull request must not let a fresh Run publish again', async () => {
    const provider = new CrashingPublication(new StubPublication(), 'after-pull-request');
    const ports = await publishingProject(provider);
    const caseId = await grantedCase(ports);

    await died(runPublishing(ports, caseId));

    expect(branches(provider.inner)).toHaveLength(1);
    expect(provider.inner.pullRequests).toHaveLength(1);

    provider.survive();
    await runPublishing(ports, caseId).catch(() => undefined);
    expect(branches(provider.inner)).toHaveLength(1);
    expect(provider.inner.pullRequests).toHaveLength(1);
  });

  it('W5 — a failed final append loses no observation: the next reconciliation re-reads it', async () => {
    const provider = new StubPublication();
    const base = await publishingProject(provider);
    const caseId = await grantedCase(base);

    // The publish step's own append fails. Everything at the provider happened;
    // the ledger records none of it.
    let appends = 0;
    const ports: ApplicationPorts = {
      ...base,
      ledger: {
        read: () => base.ledger.read(),
        replay: () => base.ledger.replay(),
        append: async (events) => {
          appends += 1;
          if (events.some((event) => event.type === 'run.step.completed')) {
            const step = events.find((event) => event.type === 'run.step.completed');
            if ((step?.data as { executor?: string }).executor === 'publish') {
              throw new ProcessDied('appending the publish step');
            }
          }
          return base.ledger.append(events);
        },
      },
    };

    await died(runPublishing(ports, caseId));
    expect(appends).toBeGreaterThan(0);
    expect(branches(provider)).toHaveLength(1);
    expect(provider.pullRequests).toHaveLength(1);

    // The observation survives because it was never held: the provider is asked
    // again, and it is the provider that says the grant is spent.
    const error = await refused(runPublishing(base, caseId));
    expect(error.exitCode).toBe(2);
    expect(branches(provider)).toHaveLength(1);
    expect(provider.pullRequests).toHaveLength(1);
  });
});

// ------------------------------------------------- the cases that are not crashes --

describe('C08: the arm observes before it acts', () => {
  it('matching branch, no pull request — opens only the pull request, and does not push', async () => {
    const provider = new StagedPublication({ sha: CANDIDATE_COMMIT });
    const ports = await publishingProject(provider);
    const caseId = await grantedCase(ports);

    await runPublishing(ports, caseId);

    expect(provider.pushes).toHaveLength(0);
    expect(provider.pullRequests).toHaveLength(1);
  });

  it('matching branch and matching pull request — records observations and writes nothing', async () => {
    const provider = new StagedPublication({ sha: CANDIDATE_COMMIT, pullRequestBase: 'main' });
    const ports = await publishingProject(provider);
    const caseId = await grantedCase(ports);

    await runPublishing(ports, caseId);

    expect(provider.pushes).toHaveLength(0);
    expect(provider.pullRequests).toHaveLength(0);
  });

  it('a conflicting branch fails closed: no push, no force, no pull request', async () => {
    const provider = new StagedPublication({ sha: FOREIGN_COMMIT });
    const ports = await publishingProject(provider);
    const caseId = await grantedCase(ports);

    await runPublishing(ports, caseId);

    expect(provider.pushes).toHaveLength(0);
    expect(provider.pullRequests).toHaveLength(0);
  });

  it('a conflicting pull request fails closed: nothing is retargeted', async () => {
    const provider = new StagedPublication({
      sha: CANDIDATE_COMMIT,
      pullRequestBase: 'release/7',
    });
    const ports = await publishingProject(provider);
    const caseId = await grantedCase(ports);

    await runPublishing(ports, caseId);

    expect(provider.pushes).toHaveLength(0);
    expect(provider.pullRequests).toHaveLength(0);
  });
});

// ------------------------------------------------- the base, at the moment of acting --

/**
 * The same rule as the preflight's, at the only other moment it can be asked
 * (ADR-0059 D-A). After ADR-0059 D-D this arm is reachable **only in a race** —
 * the base branch deleted between the preflight and the act — and the product
 * builds for that race everywhere else in this file, at no cost here, because
 * the read is already there and already before the write.
 */
describe('ADR-0059: a base observed absent is never acted through', () => {
  /** Present when the preflight asks; gone by the time the arm does. */
  const raced = () => new StubPublication({ baseBranchSha: [BASE_BRANCH_SHA, null] });

  it('pushes the branch and does not attempt the pull request', async () => {
    const provider = raced();
    const ports = await publishingProject(provider);
    const caseId = await grantedCase(ports);

    const result = await runPublishing(ports, caseId);
    const state = await readState(ports);
    const run = state.runs.get(result.run.runId);
    const facts = run?.steps.find((step) => step.executor === 'publish')?.publicationResult;
    if (!facts) throw new Error('expected the three facts');

    // The push happened — the arm had already observed an absent branch and
    // acted on it — and the pull request was not attempted at all.
    expect(provider.pushes).toHaveLength(1);
    expect(provider.pullRequests).toHaveLength(0);
    expect(facts.act.pullRequest.attempted).toBe(false);
    expect(facts.observed.pullRequest).toBeNull();
    // The answer is recorded as the provider gave it: a null sha, not an
    // omission, which is what "could not ask" looks like (ADR-0059 D-C).
    expect(facts.observed.baseBranch?.sha).toBeNull();
    // And the reason is said in Continuity's own words rather than in a status
    // code the provider would have handed back.
    const step = run?.steps.find((entry) => entry.executor === 'publish');
    expect(step?.action).toContain('reported no ref at');
    expect(step?.action).toContain('no pull request was opened');
    // It predicts nothing about what the provider would have answered.
    expect(step?.action).not.toMatch(/would|reject/);
    // Half applied, so the Run fails closed and the Case must not say "done".
    expect(result.execution).toBe('failed');
    expect(run?.failure?.reasonCode).toBe('publication-unsettled');
    expect(state.cases.get(caseId)?.lifecycle).toBe('open');
  });

  it('leaves the state C08 and C09 already handle, and a continuation settles it', async () => {
    const provider = raced();
    const ports = await publishingProject(provider);
    const caseId = await grantedCase(ports);

    const half = await runPublishing(ports, caseId);
    expect(half.execution).toBe('failed');

    // Unsettled, so the candidate is unreconciled and the Case is open for
    // exactly one act: a fresh Run is refused by name (ADR-0048 D-G).
    const afterHalf = await readState(ports);
    const openCandidates = unreconciledCandidatesUnder(afterHalf, caseId);
    expect(openCandidates).toHaveLength(1);
    const halfRunId = openCandidates[0]?.runId ?? '';
    expect(halfRunId).toBe(half.run.runId);
    const fresh = await refused(runPublishing(ports, caseId));
    expect(fresh.exitCode).toBe(2);
    // By name, and by the *grant* rather than by the base: the candidate this
    // Case already has is the more specific answer, and it is read first.
    expect(fresh.message).toContain('has already been used');
    expect(provider.pushes).toHaveLength(1);

    // The person put the base branch where the candidate points; the
    // continuation re-enters the same arm under the same identity and finishes
    // the act, adding no second branch under one human grant.
    provider.stageBaseBranch(BASE_BRANCH_SHA);
    const continued = await startRunCommand(ports, TEST_ENVELOPE, { resumeRunId: halfRunId });
    expect(continued.run.resumesRunId).toBe(halfRunId);
    expect(provider.pushes).toHaveLength(1);
    expect(provider.pullRequests).toHaveLength(1);
    expect(branches(provider)).toHaveLength(1);
  });
});

// ------------------------------------------------------------------ idempotence --

describe('C08: reconciliation is idempotent, and one grant is one candidate', () => {
  it('three fresh attempts after a crash add no provider write', async () => {
    const provider = new CrashingPublication(new StubPublication(), 'after-pull-request');
    const ports = await publishingProject(provider);
    const caseId = await grantedCase(ports);

    await died(runPublishing(ports, caseId));
    const pushesAfterCrash = provider.inner.pushes.length;
    const pullsAfterCrash = provider.inner.pullRequests.length;

    provider.survive();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await runPublishing(ports, caseId).catch(() => undefined);
    }

    expect(provider.inner.pushes).toHaveLength(pushesAfterCrash);
    expect(provider.inner.pullRequests).toHaveLength(pullsAfterCrash);
    expect(branches(provider.inner)).toHaveLength(1);
  });
});
