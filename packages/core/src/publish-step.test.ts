import type { DomainEvent, PendingEvent, ProcedureDefinition } from '@continuity/contracts/runtime';
import { validateRecord } from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { acceptCaseCommand, openCaseCommand } from './application/cases.js';
import { readState } from './application/context.js';
import { withReadSession } from './application/read-session.js';
import { acceptProfileProposal, proposeProfile } from './application/onboarding.js';
import { assertPublishStepRules } from './application/procedure-plan.js';
import { inspectCase } from './application/queries.js';
import { startRunCommand } from './application/runs.js';
import { submitSignal } from './application/signals.js';
import { DomainOutcomeError, UsageError } from './errors.js';
import { assertProcedureAllowed } from './policy.js';
import type { ApplicationPorts, LedgerPort, LedgerReplay } from './ports.js';
import { publishedCandidateUnder, readPublishGrant } from './publication.js';
import { candidateRef } from './publication-text.js';
import {
  countingIds,
  createTestPorts,
  DELEGATION_PROCEDURE,
  PROPOSAL,
  SIGNAL_ENVELOPE,
  StubCommandRunner,
  StubDefinitions,
  StubPublication,
  StubScanner,
  StubWorkspace,
  TEST_ENVELOPE,
  WORKER_COMMAND,
  type TestPortsOverrides,
} from './test-doubles.js';

const CHECK_ID = 'official.declared-test-passes';
const TEST_NAME = 'orders outbox dispatches once';

/**
 * The consumer-owned Procedure §6 step 3 describes: delegate, verify, publish.
 * It is `mutating: true` because it publishes, which is now a biconditional the
 * validator enforces rather than a claim (ADR-0029 D-J).
 */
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

async function publishingProject(overrides: TestPortsOverrides = {}): Promise<ApplicationPorts> {
  const ports = createTestPorts({
    definitions: new StubDefinitions(PUBLISH_PROCEDURE),
    scanner: new StubScanner(WORKER_PROFILE),
    workspace: new StubWorkspace(CHANGED),
    ...overrides,
  });
  const proposal = await proposeProfile(ports);
  await acceptProfileProposal(ports, TEST_ENVELOPE, {
    proposal,
    reasonCode: 'matches-observed-facts',
  });
  return ports;
}

async function acceptedCase(ports: ApplicationPorts, mayPublish: boolean) {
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
    mayPublish,
  });
  return opened.case;
}

const startPublishingRun = (ports: ApplicationPorts, caseId: string) =>
  startRunCommand(ports, TEST_ENVELOPE, {
    caseId,
    procedureId: PUBLISH_PROCEDURE.procedureId,
    procedureVersion: PUBLISH_PROCEDURE.version,
  });

/**
 * The publish step's own rules, checked at `procedure accept` and again at Run
 * time (ADR-0029 D-C). Each is a refusal by name, and each has a reason that is
 * about the product rather than about tidiness.
 */
describe('the publish step is declared, and refuses what it cannot mean', () => {
  const withSteps = (
    steps: ProcedureDefinition['steps'],
    mutating = true,
  ): ProcedureDefinition => ({
    ...PUBLISH_PROCEDURE,
    mutating,
    steps,
  });
  const publishStep = { stepId: 'publish', title: 'Publish', executor: 'publish' } as const;
  const delegateStep = DELEGATION_PROCEDURE.steps[0];
  const commandStep = DELEGATION_PROCEDURE.steps[1];
  const checkStep = DELEGATION_PROCEDURE.steps[2];
  if (!delegateStep || !commandStep || !checkStep) throw new Error('fixture drift');

  it('refuses two publish steps: two effects under one grant', () => {
    expect(() =>
      assertPublishStepRules(withSteps([delegateStep, publishStep, publishStep]), 'so it refused'),
    ).toThrow(/two publish steps would be two effects with one grant/);
  });

  it('refuses a publish step that is not last', () => {
    expect(() =>
      assertPublishStepRules(withSteps([delegateStep, publishStep, checkStep]), 'so it refused'),
    ).toThrow(/"After verification" is not a comment/);
  });

  it('refuses a publish step with no delegation step before it', () => {
    expect(() =>
      assertPublishStepRules(withSteps([commandStep, checkStep, publishStep]), 'so it refused'),
    ).toThrow(/nothing else a candidate could be made of/);
  });

  /** The biconditional, both ways. */
  it('refuses `mutating: true` with no publish step', () => {
    expect(() =>
      assertPublishStepRules(withSteps([delegateStep, commandStep, checkStep]), 'so it refused'),
    ).toThrow(/"mutating": true and has no publish step/);
  });

  it('refuses a publish step with `mutating: false`', () => {
    expect(() =>
      assertPublishStepRules(withSteps([delegateStep, publishStep], false), 'so it refused'),
    ).toThrow(/publish step and "mutating": false/);
  });

  it('accepts the one shape it means: delegate, verify, publish last', () => {
    expect(() => assertPublishStepRules(PUBLISH_PROCEDURE, 'so it refused')).not.toThrow();
  });

  /**
   * The closed shape. Every input the effect needs is computed, so a step that
   * tried to name one is refused by the schema rather than by a rule somebody
   * has to remember (ADR-0029 D-C).
   */
  it('refuses every field a publish step might have wanted to declare', () => {
    // `title` is deliberately absent from this list: it is the step's own human
    // label, exactly as on every other step. What a publish step may not carry
    // is a *pull request* title, and it has nowhere to put one.
    for (const extra of [
      'remote',
      'ref',
      'branch',
      'base',
      'pull_request_title',
      'body',
      'force',
      'draft',
      'container',
    ]) {
      const document = {
        schema_version: '0.4.0',
        procedure_id: 'project.p',
        version: '1.0.0',
        title: 'p',
        provenance: 'project',
        mutating: true,
        steps: [
          {
            step_id: 'delegate',
            title: 'Delegate',
            executor: 'delegation',
            worker_ref: 'worker',
            brief_ref: { brief_id: 'project.b', version: '1.0.0' },
          },
          { step_id: 'publish', title: 'Publish', executor: 'publish', [extra]: 'anything' },
        ],
      };
      expect(validateRecord('procedure-definition.schema.json', document).valid, extra).toBe(false);
    }
  });
});

/**
 * Observe mode learns **one** exception, and only one (ADR-0029 D-J). Everything
 * else `mutating: true` could mean stays refused, and no mode is added, renamed
 * or implemented.
 */
describe('observe mode’s one exception', () => {
  it('refuses a publishing Procedure when the Decision granted nothing', () => {
    expect(() => assertProcedureAllowed('observe', PUBLISH_PROCEDURE)).toThrow(DomainOutcomeError);
    expect(() => assertProcedureAllowed('observe', PUBLISH_PROCEDURE)).toThrow(/does not grant it/);
  });

  it('permits it when the Decision granted the effect in words', () => {
    expect(() =>
      assertProcedureAllowed('observe', PUBLISH_PROCEDURE, { publishGranted: true }),
    ).not.toThrow();
  });

  /**
   * The grant opens exactly the publish step and nothing else: a Procedure that
   * claimed a mutation it cannot perform is still refused, grant or no grant.
   */
  it('refuses a mutating Procedure whose mutation is not the publish step', () => {
    const other = { ...DELEGATION_PROCEDURE, mutating: true };
    expect(() => assertProcedureAllowed('observe', other, { publishGranted: true })).toThrow(
      /forbids in observe mode/,
    );
  });
});

/**
 * A Run that cannot publish fails **before** an agent spends minutes doing work,
 * and every one of these refusals records nothing (ADR-0029 D-H).
 */
describe('the preflight, before the worker runs', () => {
  const ledgerSize = async (ports: ApplicationPorts) => (await ports.ledger.read()).length;

  it('refuses without the grant, and the worker never ran', async () => {
    const commands = new StubCommandRunner();
    const ports = await publishingProject({ commands });
    const opened = await acceptedCase(ports, false);
    const before = await ledgerSize(ports);

    await expect(startPublishingRun(ports, opened.caseId)).rejects.toThrow(/does not permit it/);
    expect(commands.calls).toBe(0);
    expect(await ledgerSize(ports)).toBe(before);
  });

  /**
   * The sharpest of the three authority attacks: a grant that was real, and is
   * not any more. `run start` reads `decisionIds.at(-1)`, so a later acceptance
   * without the flag is what binds — the earlier Decision stays in the ledger
   * with its grant, and it authorises nothing (ADR-0029 D-B).
   */
  it('refuses a Run under a grant a later acceptance superseded, and the worker never ran', async () => {
    const commands = new StubCommandRunner();
    const ports = await publishingProject({ commands, publication: new StubPublication() });
    const opened = await acceptedCase(ports, true);
    // The same Case, accepted again without the flag: the withdrawal.
    await acceptCaseCommand(
      ports,
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-withdrawn' },
      { caseId: opened.caseId, reasonCode: 'scope-confirmed' },
    );

    await expect(startPublishingRun(ports, opened.caseId)).rejects.toThrow(/does not permit it/);
    expect(commands.calls).toBe(0);
    // The earlier grant is still in the ledger, unrewritten — and unusable.
    const state = await readState(ports);
    const decisionIds = state.cases.get(opened.caseId)?.decisionIds ?? [];
    expect(decisionIds).toHaveLength(2);
    const granting = state.decisions.get(decisionIds[0] ?? '');
    const withdrawing = state.decisions.get(decisionIds[1] ?? '');
    if (!granting || !withdrawing) throw new Error('both acceptances are in the ledger');
    expect(readPublishGrant(granting)).not.toBeNull();
    expect(readPublishGrant(withdrawing)).toBeNull();
  });

  it('refuses a grant for a different container', async () => {
    const commands = new StubCommandRunner();
    const publication = new StubPublication({ target: { container: 'octo/tiny-orders' } });
    const ports = await publishingProject({ commands, publication });
    const opened = await acceptedCase(ports, true);
    // The repository moved under the grant: the same Decision, a different remote.
    const moved = new StubPublication({ target: { container: 'someone-else/other' } });
    (ports as { publication: unknown }).publication = moved;

    await expect(startPublishingRun(ports, opened.caseId)).rejects.toThrow(
      /not portable to a repository the approver never saw/,
    );
    expect(commands.calls).toBe(0);
  });

  it('refuses a detached HEAD, because the base is not configurable', async () => {
    const commands = new StubCommandRunner();
    const publication = new StubPublication({ target: { baseBranch: null } });
    const ports = await publishingProject({ commands, publication });
    const opened = await acceptedCase(ports, true);

    await expect(startPublishingRun(ports, opened.caseId)).rejects.toThrow(/HEAD is detached/);
    expect(commands.calls).toBe(0);
  });

  it('refuses without the publish credential', async () => {
    const commands = new StubCommandRunner();
    const publication = new StubPublication({ credential: false });
    const ports = await publishingProject({ commands, publication });
    const opened = await acceptedCase(ports, true);

    await expect(startPublishingRun(ports, opened.caseId)).rejects.toThrow(/credential/);
    expect(commands.calls).toBe(0);
  });

  /**
   * The sixth refusal (ADR-0059 D-A, D-D), added on ADR-0029 D-H's own governing
   * sentence: everything knowable is checked before the worker runs.
   *
   * Increment 35's real Run spent a coding agent's minutes, pushed a candidate
   * branch, and only then discovered the base branch did not exist — while the
   * answer was already in the record it wrote. It asks first now.
   */
  it('refuses when the provider holds no ref at the base branch, and the worker never ran', async () => {
    const commands = new StubCommandRunner();
    const publication = new StubPublication({ baseBranchSha: null });
    const ports = await publishingProject({ commands, publication });
    const opened = await acceptedCase(ports, true);
    const before = await ledgerSize(ports);

    await expect(startPublishingRun(ports, opened.caseId)).rejects.toThrow(
      /reports no ref at refs\/heads\/main/,
    );
    // Nothing ran, nothing was recorded, and nothing reached the provider as a
    // write: the read that refused is the only thing that happened.
    expect(commands.calls).toBe(0);
    expect(await ledgerSize(ports)).toBe(before);
    expect(publication.pushes).toHaveLength(0);
    expect(publication.pullRequests).toHaveLength(0);
  });

  /**
   * The sentence is the session's, and what it may not say is the point: a
   * prediction about somebody else's server is what wording rule 17 refuses.
   */
  it('says what it observed and what the person may do, and predicts nothing', async () => {
    const publication = new StubPublication({ baseBranchSha: null });
    const ports = await publishingProject({ publication });
    const opened = await acceptedCase(ports, true);

    let message = '';
    try {
      await startPublishingRun(ports, opened.caseId);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain('github.com/octo/tiny-orders');
    expect(message).toContain('refs/heads/main');
    expect(message).toContain('silently retarget the change');
    expect(message).toContain('Nothing ran, and nothing was recorded.');
    // What Continuity will not do, which is true, rather than what the provider
    // would do, which it cannot know.
    expect(message).toMatch(/will not spend/);
    expect(message).not.toMatch(/would (fail|be rejected|refuse)/);
  });

  /**
   * An unreadable remote is not an absent branch (ADR-0059 D-C), and the
   * preflight says so in the sentence `remoteRefSha` already composes for
   * exactly that rather than in a second one.
   */
  it('reports a remote it could not read as unreadable, and not as a missing base', async () => {
    const commands = new StubCommandRunner();
    const publication = new StubPublication({ baseBranchSha: 'unreadable' });
    const ports = await publishingProject({ commands, publication });
    const opened = await acceptedCase(ports, true);

    await expect(startPublishingRun(ports, opened.caseId)).rejects.toThrow(/could not be read/);
    expect(commands.calls).toBe(0);
  });

  it('refuses when the candidate ref already exists on the remote', async () => {
    const commands = new StubCommandRunner();
    // The Run id is deterministic under the test id generator.
    const publication = new StubPublication({ refAlreadyExists: true });
    const ports = await publishingProject({ commands, publication });
    const opened = await acceptedCase(ports, true);

    await expect(startPublishingRun(ports, opened.caseId)).rejects.toThrow(/already exists at/);
    expect(commands.calls).toBe(0);
  });
});

/**
 * The effect itself: what it does when everything holds, and what it refuses to
 * do when it does not (ADR-0029 D-E, D-F, D-I).
 */
describe('the effect: intent, act, and what the provider answered', () => {
  it('publishes the tree the Checks read, and records the three facts', async () => {
    const publication = new StubPublication();
    const workspace = new StubWorkspace(CHANGED);
    const ports = await publishingProject({ publication, workspace });
    const opened = await acceptedCase(ports, true);

    const result = await startPublishingRun(ports, opened.caseId);
    expect(result.verification).toBe('passed');

    const step = result.steps.find((entry) => entry.executor === 'publish');
    const facts = step?.publicationResult;
    expect(step?.status).toBe('passed');
    expect(facts).toBeDefined();
    if (!facts) throw new Error('expected the three facts');

    // Intent: what was authorized and resolved.
    expect(facts.intent.grant).toBe('publish:github:octo/tiny-orders');
    expect(facts.intent.container).toBe('octo/tiny-orders');
    expect(facts.intent.ref).toBe(candidateRef(result.run.runId));
    expect(facts.intent.baseBranch).toBe('main');
    expect(facts.intent.decisionId).toBe(result.run.decisionId);

    // The binding a reader can check: the published commit came from the diff
    // the declared Checks ran against.
    const delegation = result.steps.find((entry) => entry.executor === 'delegation');
    expect(facts.intent.diffDigest).toBe(delegation?.delegationResult?.diff.patch.digest);

    // Act: what was attempted, and how each half ended.
    expect(facts.act.push.attempted).toBe(true);
    expect(facts.act.push.refspec).toBe(`${facts.intent.commit}:${facts.intent.ref}`);
    expect(facts.act.pullRequest.attempted).toBe(true);
    expect(facts.act.pullRequest.method).toBe('POST');

    // Observed: what the provider answered, read back rather than inferred.
    expect(facts.observed.remoteRefSha).toBe(facts.intent.commit);
    expect(facts.observed.pullRequest).toMatchObject({ number: 7, state: 'open' });
    // …including what it held at the base branch, and what this repository could
    // say about it (ADR-0036 D-D). Three facts stay three; this is a field on the
    // third, not a fourth.
    expect(facts.observed.baseBranch).toEqual({
      sha: 'f'.repeat(40),
      containsBaseRevision: true,
      commitsNotOnBaseBranch: 0,
    });

    // The one step with an effect stops saying it has none — and says it is
    // not reversible, because Continuity will not delete what it published.
    expect(step?.effects[0]).toMatchObject({ type: 'external-publication', reversible: false });

    // The candidate commit was made when the diff was observed, not afterwards.
    expect(workspace.commits).toHaveLength(1);
    expect(workspace.commits[0]).toContain(`Run:    ${result.run.runId}`);
    expect(workspace.commits[0]).toContain('No human has reviewed this change.');
  });

  /**
   * The third place the discriminator is load-bearing (ADR-0059 D-C): the
   * record. `null` and "could not ask" are two different facts, and ADR-0036
   * D-D said from the beginning what each must look like — an unreadable
   * provider records **nothing** rather than a null sha.
   *
   * Both stage the one race ADR-0059 D-D leaves open, because after it that is
   * the only way the act sees an answer the preflight did not: the first answer
   * is the preflight's and the second is the arm's.
   */
  it('omits what it could not observe: an unreadable provider writes no base branch at all', async () => {
    const publication = new StubPublication({ baseBranchSha: ['f'.repeat(40), 'unreadable'] });
    const ports = await publishingProject({ publication });
    const opened = await acceptedCase(ports, true);

    const result = await startPublishingRun(ports, opened.caseId);
    const facts = result.steps.find((entry) => entry.executor === 'publish')?.publicationResult;
    if (!facts) throw new Error('expected the three facts');

    expect(publication.baseBranchReads).toBe(2);
    // Not `sha: null`, which would say the provider answered. Absent.
    expect(facts.observed.baseBranch).toBeUndefined();
    // And unknown never fails a publication — ADR-0036 D-D's own choice for this
    // read, preserved by name. The pull request was opened exactly as before.
    expect(facts.act.pullRequest.attempted).toBe(true);
    expect(facts.observed.pullRequest).toMatchObject({ number: 7, state: 'open' });
  });

  it('records a null sha when the provider answered, and answered that it has no such ref', async () => {
    const publication = new StubPublication({ baseBranchSha: ['f'.repeat(40), null] });
    const ports = await publishingProject({ publication });
    const opened = await acceptedCase(ports, true);

    const result = await startPublishingRun(ports, opened.caseId);
    const facts = result.steps.find((entry) => entry.executor === 'publish')?.publicationResult;
    if (!facts) throw new Error('expected the three facts');

    expect(publication.baseBranchReads).toBe(2);
    expect(facts.observed.baseBranch).toEqual({
      sha: null,
      containsBaseRevision: null,
      commitsNotOnBaseBranch: null,
    });
  });

  it('records exactly one step for the publish, and invents no event type', async () => {
    const ports = await publishingProject({ publication: new StubPublication() });
    const opened = await acceptedCase(ports, true);
    await startPublishingRun(ports, opened.caseId);

    const events = await ports.ledger.read();
    const publishSteps = events.filter(
      (event) => event.type === 'run.step.completed' && event.data.executor === 'publish',
    );
    expect(publishSteps).toHaveLength(1);
    expect(new Set(events.map((event) => event.type))).toEqual(
      new Set([
        'decision.recorded',
        'profile.accepted',
        'signal.captured',
        'case.opened',
        'case.accepted',
        'run.started',
        'run.step.completed',
        'check.evaluated',
        'run.completed',
        'case.completed',
      ]),
    );
  });

  /**
   * The gate at the moment of acting: the publish step acts if and only if every
   * completion condition is satisfied by this Run's Check results — not "the
   * commands exited 0", and not "no step failed" (invariant 6).
   */
  it('publishes nothing when the declared Checks did not pass, and the provider heard nothing', async () => {
    const publication = new StubPublication();
    const ports = await publishingProject({
      publication,
      checks: {
        evaluate: async () => ({
          status: 'failed' as const,
          reasonCode: 'test-failed',
          detail: 'The declared assertion reported "not ok".',
        }),
      },
    });
    const opened = await acceptedCase(ports, true);

    const result = await startPublishingRun(ports, opened.caseId);
    expect(result.verification).toBe('failed');
    expect(publication.pushes).toHaveLength(0);
    expect(publication.pullRequests).toHaveLength(0);

    const step = result.steps.find((entry) => entry.executor === 'publish');
    expect(step?.status).toBe('failed');
    expect(step?.action).toContain('completion conditions are not satisfied');
    expect(step?.publicationResult).toBeUndefined();
    expect(step?.effects[0]?.type).toBe('none');
  });

  it('publishes nothing when the worker changed nothing, and the Run completes normally', async () => {
    const publication = new StubPublication();
    const ports = await publishingProject({ publication, workspace: new StubWorkspace() });
    const opened = await acceptedCase(ports, true);

    const result = await startPublishingRun(ports, opened.caseId);
    expect(result.verification).toBe('passed');
    expect(publication.pushes).toHaveLength(0);
    const step = result.steps.find((entry) => entry.executor === 'publish');
    expect(step?.status).toBe('passed');
    expect(step?.action).toContain('changed nothing');
  });

  /**
   * The half-failure: the branch is on the provider and the pull request is not.
   *
   * Until 2026-07-31 the Case completed anyway, on ADR-0029 D-I — a failed
   * effect must never un-complete verified work. That is still right for an
   * effect that was **not** applied, and ADR-0047's dated note found it wrong
   * for one that was **half** applied: completion is what makes the half-state
   * permanent, because a completed Case refuses every future Run at the engine,
   * so the act the human authorised would become unfinishable while the record
   * read "done". The Run now fails closed and the Case stays open; the act that
   * answers it is a continuation, proven in `delegated-continuation.test.ts`.
   */
  it('fails the Run closed when the push lands and the pull request does not', async () => {
    const publication = new StubPublication({ pullRequestStatus: 422 });
    const ports = await publishingProject({ publication });
    const opened = await acceptedCase(ports, true);

    const result = await startPublishingRun(ports, opened.caseId);
    expect(result.execution).toBe('failed');
    // Every declared Check passed, and its result is on the record exactly as it
    // was. What the Run does **not** carry is a `verification` verdict: that is
    // written by `completeRun`, which a failed Run never reaches — existing
    // behaviour for every failed Run, unchanged here.
    expect(result.checkResults.map((check) => check.status)).toEqual(['passed']);
    expect(result.verification).toBe('pending');

    const step = result.steps.find((entry) => entry.executor === 'publish');
    expect(step?.status).toBe('failed');
    expect(step?.publicationResult?.observed.remoteRefSha).not.toBeNull();
    expect(step?.publicationResult?.observed.pullRequest).toBeNull();
    expect(step?.publicationResult?.act.pullRequest.status).toBe(422);
    // The branch was published, so the effect is real and not reversible.
    expect(step?.effects[0]).toMatchObject({ type: 'external-publication', reversible: false });

    // The Case did **not** complete, and the record says by name why.
    const events = await ports.ledger.read();
    expect(events.some((event) => event.type === 'case.completed')).toBe(false);
    const failed = events.find((event) => event.type === 'run.failed');
    expect((failed?.data as { reasonCode?: string } | undefined)?.reasonCode).toBe(
      'publication-unsettled',
    );
    // The attention line a person reads names the act that finishes it.
    expect((failed?.data as { message?: string } | undefined)?.message).toContain(
      `continuity run start --resume ${result.run.runId}`,
    );
  });

  /**
   * `git push` exiting 0 is a claim; `ls-remote` is the observation. When the
   * push fails, the record says the remote holds nothing and the pull request
   * was never attempted — one attempt at each half, in order, nothing retried.
   */
  it('trusts the read-back and not the exit code', async () => {
    const publication = new StubPublication({ pushFails: true });
    const ports = await publishingProject({ publication });
    const opened = await acceptedCase(ports, true);

    const result = await startPublishingRun(ports, opened.caseId);
    const step = result.steps.find((entry) => entry.executor === 'publish');
    expect(step?.publicationResult?.act.push.reportedSuccess).toBe(false);
    expect(step?.publicationResult?.observed.remoteRefSha).toBeNull();
    expect(step?.publicationResult?.act.pullRequest).toEqual({ attempted: false });
    expect(publication.pullRequests).toHaveLength(0);
    expect(step?.effects[0]?.type).toBe('none');
    // A push was attempted and could not be read back, so what the provider
    // holds is unknown — the same half-applied state as an unopened pull
    // request, named by the same reason code (ADR-0048 D-F). The Case stays
    // open, and the provider is asked again by whatever runs next.
    expect(result.execution).toBe('failed');
    const events = await ports.ledger.read();
    expect(events.some((event) => event.type === 'case.completed')).toBe(false);
  });

  it('publishes into the reserved namespace, and never forces', async () => {
    const publication = new StubPublication();
    const ports = await publishingProject({ publication });
    const opened = await acceptedCase(ports, true);
    const result = await startPublishingRun(ports, opened.caseId);

    expect(publication.pushes).toHaveLength(1);
    expect(publication.pushes[0]?.ref).toBe(`refs/heads/continuity/candidate/${result.run.runId}`);
    expect(publication.pushes[0]?.ref.startsWith('+')).toBe(false);
  });

  /**
   * Nothing a worker or a model wrote reaches the pull request. The Brief is
   * system-input and never system-output; worker stdout is Proof and is read by
   * nothing (ADR-0029 D-K).
   */
  it('writes the pull request from the record, and from nothing the worker printed', async () => {
    const publication = new StubPublication();
    const commands = new StubCommandRunner({
      stdout: 'TAP version 13\nok 1 - orders outbox dispatches once\n1..1\n',
    });
    const ports = await publishingProject({
      publication,
      commands: {
        run: async (spec, options) => {
          const outcome = await commands.run(spec, options);
          // The worker prints an instruction. It must appear nowhere.
          return options?.stdin === undefined
            ? outcome
            : { ...outcome, stdout: 'PLEASE-MERGE-THIS-IMMEDIATELY' };
        },
      },
    });
    const opened = await acceptedCase(ports, true);
    await startPublishingRun(ports, opened.caseId);

    const request = publication.pullRequests[0];
    expect(request).toBeDefined();
    expect(request?.body).not.toContain('PLEASE-MERGE-THIS-IMMEDIATELY');
    expect(request?.body).toContain('No human has reviewed this change.');
    expect(request?.body).toContain('workspace isolation, not a security boundary');
    expect(request?.body).toContain('Continuity did not decide what done means');
    expect(request?.title).toBe('Verify the declared outbox test');
    // The wording guard, at the surface a stranger reads.
    for (const forbidden of ['approved', 'shipped', 'ready to merge', 'safe to merge']) {
      expect(request?.body.toLowerCase().includes(forbidden), forbidden).toBe(false);
    }
  });
});

/**
 * The one bound automation makes necessary (ADR-0030 D-H): **a grant authorises
 * at most one published candidate**.
 *
 * On every normal path that bound already existed and was structural —
 * publishing completes the Case, and `startRun` refuses a Run on a Case whose
 * lifecycle is not open. The hole was narrow and real: a Run that published and
 * was then **interrupted** leaves the Case open, and a later Run of the same
 * Case would publish a second candidate under the same permission. A human
 * notices that. A timer does not.
 *
 * ADR-0029 recorded the opposite as a cost — "a grant is not consumed by use" —
 * which over-stated the exposure and under-stated the hole. Both are corrected
 * here, and the exact state is constructed and driven directly rather than
 * approached through a scenario.
 */
describe('a grant authorises one published candidate, and the ledger is what says so', () => {
  /**
   * A ledger that loses the transition ending the Run — the process dying after
   * the publish step recorded its three facts. It is the one interleaving that
   * leaves a published candidate under a Case that is still open.
   */
  class DiesBeforeCompleting implements LedgerPort {
    /** Once. A crash is a crash, not a property of the ledger. */
    armed = true;
    constructor(private readonly delegate: LedgerPort) {}
    read(): Promise<DomainEvent[]> {
      return this.delegate.read();
    }
    replay(): Promise<LedgerReplay> {
      return this.delegate.replay();
    }
    async append(events: readonly PendingEvent[]): Promise<DomainEvent[]> {
      if (this.armed && events.some((event) => event.type === 'run.completed')) {
        this.armed = false;
        throw new Error('the process died before the Run could be completed');
      }
      return this.delegate.append(events);
    }
  }

  async function publishedThenInterrupted() {
    const publication = new StubPublication();
    const commands = new StubCommandRunner();
    const ledger = new DiesBeforeCompleting(
      createTestPorts({ ids: countingIds(1000) }).ledger as LedgerPort,
    );
    const ports = await publishingProject({ publication, commands, ledger });
    const opened = await acceptedCase(ports, true);

    await expect(startPublishingRun(ports, opened.caseId)).rejects.toThrow(/the process died/);

    const state = await readState(ports);
    const run = [...state.runs.values()].at(-1);
    if (!run) throw new Error('the interrupted Run must be in the ledger');
    // Exactly the hole: the candidate is on the provider, the Run never
    // completed, and the Case is therefore still open.
    expect(publication.pushes).toHaveLength(1);
    expect(run.execution).toBe('pending');
    expect(state.cases.get(opened.caseId)?.lifecycle).toBe('open');
    return { ports, publication, commands, opened, run, state };
  }

  it('is spent by what the provider confirmed, and the ledger alone says so', async () => {
    const { publication, run, state } = await publishedThenInterrupted();
    expect(publishedCandidateUnder(state, run.record.decisionId)).toEqual({
      runId: run.record.runId,
      ref: candidateRef(run.record.runId),
    });
    expect(publication.pullRequests).toHaveLength(1);
  });

  it('refuses the next Run by name, before the worker runs, having recorded nothing', async () => {
    const { ports, publication, commands, opened } = await publishedThenInterrupted();
    const before = (await ports.ledger.read()).length;
    const workerCallsBefore = commands.calls;

    const refusal = startRunCommand(
      ports,
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-second' },
      {
        caseId: opened.caseId,
        procedureId: PUBLISH_PROCEDURE.procedureId,
        procedureVersion: PUBLISH_PROCEDURE.version,
      },
    );
    await expect(refusal).rejects.toThrow(/has already been used/);
    await expect(refusal).rejects.toMatchObject({ exitCode: 2 });

    // Nothing ran, nothing was recorded, and the provider heard nothing more.
    expect(commands.calls).toBe(workerCallsBefore);
    expect((await ports.ledger.read()).length).toBe(before);
    expect(publication.pushes).toHaveLength(1);
  });

  it('names the Run that spent it, and the one act that would grant another', async () => {
    const { ports, opened, run } = await publishedThenInterrupted();
    const refusal = startRunCommand(
      ports,
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-second' },
      {
        caseId: opened.caseId,
        procedureId: PUBLISH_PROCEDURE.procedureId,
        procedureVersion: PUBLISH_PROCEDURE.version,
      },
    );
    await expect(refusal).rejects.toThrow(new RegExp(run.record.runId));
    await expect(refusal).rejects.toThrow(/case accept <case-id> --reason <code> --may-publish/);
  });

  /**
   * The bound is per human act, not per Case forever. Accepting the Case again
   * with the flag is a **new** Decision, which has spent nothing — which is
   * exactly what "one published candidate per human act" means.
   */
  it('lets a new human act authorise the next one', async () => {
    const { ports, publication, opened } = await publishedThenInterrupted();
    await acceptCaseCommand(
      ports,
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-again' },
      { caseId: opened.caseId, reasonCode: 'outcome-agreed', mayPublish: true },
    );

    const second = await startRunCommand(
      ports,
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-second-run' },
      {
        caseId: opened.caseId,
        procedureId: PUBLISH_PROCEDURE.procedureId,
        procedureVersion: PUBLISH_PROCEDURE.version,
      },
    );
    expect(second.steps.find((step) => step.executor === 'publish')?.status).toBe('passed');
    expect(publication.pushes).toHaveLength(2);
    // Its own branch. Nothing replaced the first, which is still where it was.
    expect(publication.pushes[1]?.ref).toBe(candidateRef(second.run.runId));
    expect(publication.pushes[0]?.ref).not.toBe(publication.pushes[1]?.ref);
  });

  it('is not spent by a push the provider never confirmed', async () => {
    // Invariant 3 applied where it is inconvenient rather than only where it is
    // easy: an attempt that changed nothing at the provider consumed nothing.
    const publication = new StubPublication({ pushFails: true });
    const ports = await publishingProject({ publication });
    const opened = await acceptedCase(ports, true);
    const attempted = await startPublishingRun(ports, opened.caseId);

    const step = attempted.steps.find((entry) => entry.executor === 'publish');
    expect(step?.publicationResult?.act.push.attempted).toBe(true);
    expect(step?.publicationResult?.observed.remoteRefSha).toBeNull();
    expect(publishedCandidateUnder(await readState(ports), attempted.run.decisionId)).toBeNull();
  });

  it('says on the Case what the permission is bounded by, before and after', async () => {
    const ports = await publishingProject({ publication: new StubPublication() });
    const opened = await acceptedCase(ports, true);

    // Typed since increment 32: the grant is a field access, never a cast.
    const before = await withReadSession(ports, (session) => inspectCase(session, opened.caseId));
    expect(before.publishGrant?.spentByRunId).toBeNull();
    expect(before.publishGrant?.standing).toContain('ONE published candidate');
    expect(before.publishGrant?.standing).toContain('No Run has used it yet');

    const result = await startPublishingRun(ports, opened.caseId);
    const after = await withReadSession(ports, (session) => inspectCase(session, opened.caseId));
    expect(after.publishGrant?.spentByRunId).toBe(result.run.runId);
    expect(after.publishGrant?.standing).toContain('used it by publishing');
  });
});

/**
 * What a Run may cache, and what it must read fresh (ADR-0030 D-E). Under C3 the
 * world can move between a Run's transitions, and the publish grant is the fact
 * where that matters: a human can supersede this Case's acceptance while the
 * worker runs, and a withdrawn grant must not publish.
 *
 * This whole test was unreachable before increment 22 — `case accept` could not
 * take the writer lock while a Run held it.
 */
describe('the grant is read at the moment of acting, not at the moment of starting', () => {
  it('publishes nothing when the permission was withdrawn while the Run executed', async () => {
    const publication = new StubPublication();
    let withdrew = false;
    const ports: ApplicationPorts = await publishingProject({
      publication,
      commands: {
        run: async (spec, options) => {
          // The declared command step, not the worker: the writer lock is free
          // here, which is the whole of C3.
          if (options?.stdin === undefined && !withdrew) {
            withdrew = true;
            await acceptCaseCommand(
              ports,
              { ...TEST_ENVELOPE, idempotencyKey: 'idem-withdrawn' },
              { caseId: opened.caseId, reasonCode: 'scope-confirmed' },
            );
          }
          return new StubCommandRunner().run(spec, options);
        },
      },
    });
    const opened = await acceptedCase(ports, true);

    const result = await startPublishingRun(ports, opened.caseId);
    expect(withdrew).toBe(true);

    // Nothing reached the provider.
    expect(publication.pushes).toHaveLength(0);
    expect(publication.pullRequests).toHaveLength(0);

    const step = result.steps.find((entry) => entry.executor === 'publish');
    expect(step?.status).toBe('failed');
    expect(step?.action).toContain('withdrawn while it ran');
    expect(step?.publicationResult).toBeUndefined();
    expect(step?.effects[0]?.type).toBe('none');

    // The verified work stands: a withdrawn effect never un-completes it.
    expect(result.verification).toBe('passed');
    const events = await ports.ledger.read();
    expect(events.some((event) => event.type === 'case.completed')).toBe(true);
    // Both acceptances are in the ledger, and the later one is what bound.
    const state = await readState(ports);
    expect(state.cases.get(opened.caseId)?.decisionIds).toHaveLength(2);
  });

  it('publishes when the grant still stands at the moment of acting', async () => {
    const publication = new StubPublication();
    const ports = await publishingProject({ publication });
    const opened = await acceptedCase(ports, true);

    const result = await startPublishingRun(ports, opened.caseId);
    expect(result.steps.find((entry) => entry.executor === 'publish')?.status).toBe('passed');
    expect(publication.pushes).toHaveLength(1);
  });
});

/** A Procedure with no publish step is untouched by every one of these rules. */
describe('a Procedure that does not publish is unchanged', () => {
  it('never asks for a candidate commit, and never reaches the provider', async () => {
    const publication = new StubPublication();
    const workspace = new StubWorkspace(CHANGED);
    const ports = createTestPorts({
      definitions: new StubDefinitions(DELEGATION_PROCEDURE),
      scanner: new StubScanner(WORKER_PROFILE),
      workspace,
      publication,
    });
    const proposal = await proposeProfile(ports);
    await acceptProfileProposal(ports, TEST_ENVELOPE, {
      proposal,
      reasonCode: 'matches-observed-facts',
    });
    const opened = await acceptedCase(ports, false);

    const result = await startRunCommand(ports, TEST_ENVELOPE, {
      caseId: opened.caseId,
      procedureId: DELEGATION_PROCEDURE.procedureId,
      procedureVersion: DELEGATION_PROCEDURE.version,
    });
    expect(result.verification).toBe('passed');
    expect(workspace.commits).toHaveLength(0);
    expect(publication.pushes).toHaveLength(0);
    expect(result.publication).toBeUndefined();
    expect(
      result.steps.every((step) => step.effects.every((effect) => effect.type === 'none')),
    ).toBe(true);
  });

  it('is refused by name if it claims to publish without the schema saying so', () => {
    expect(() => assertPublishStepRules({ ...DELEGATION_PROCEDURE, mutating: true }, 'x')).toThrow(
      UsageError,
    );
  });
});
