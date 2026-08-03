import { describe, expect, it } from 'vitest';

import type {
  CommandSpec,
  ProjectFact,
  ProjectProfile,
  ProjectProfileProposal,
} from '@continuity/contracts/runtime';

import {
  boundScriptName,
  diffProfile,
  profileRegisterLines,
  summarizeProfileDiff,
} from './profile-diff.js';

function spec(script: string, overrides: Partial<CommandSpec> = {}): CommandSpec {
  return {
    argv: ['npm', 'run', '--silent', script],
    timeoutMs: 120_000,
    maxOutputBytes: 1_048_576,
    envAllowlist: ['PATH', 'HOME', 'LANG'],
    ...overrides,
  };
}

function fact(kind: ProjectFact['kind'], value: string, source: string): ProjectFact {
  return {
    factId: `fact-${kind}-${value}`.slice(0, 30),
    kind,
    value,
    source,
    confidence: 1,
    method: 'deterministic',
  };
}

const FACTS: ProjectFact[] = [
  fact('project-name', 'sample', 'package.json#name'),
  fact('test-command', 'node test.mjs', 'package.json#scripts.test'),
];

/**
 * The accepted side stays at `0.1.0` deliberately, and the proposal below is at
 * `0.2.0`: a contract version is not proposal content, so a Profile accepted
 * before the worker declaration existed must diff **clean** against a fresh
 * proposal written at the current version. A rescan that reported "changed"
 * because a schema moved would be the scanner proposing to rewrite reviewed
 * configuration for no reason a person could act on.
 */
function profile(overrides: Partial<ProjectProfile> = {}): ProjectProfile {
  return {
    schemaVersion: '0.1.0',
    profileId: 'profile-000000000001',
    projectName: 'sample',
    mode: 'observe',
    facts: FACTS,
    commands: { test: spec('test') },
    acceptedAt: '2026-07-25T10:00:00.000Z',
    acceptedBy: 'human:fabio',
    decisionId: 'decision-000000000001',
    ...overrides,
  };
}

/**
 * A binding carrying a reviewed worker declaration (ADR-0058 D-A). The diff
 * reports a moved declaration the way it reports a moved timeout — it is a
 * reviewed bound, and it is the one that decides what a Run hands a coding
 * agent.
 */
const DECLARING = {
  ...spec('worker'),
  workerModel: {
    selection: { catalogId: 'anthropic.claude-sonnet', effort: 'high' as const },
    justification: 'The cheapest tier that has finished this Brief unaided.',
  },
};

function proposal(overrides: Partial<ProjectProfileProposal> = {}): ProjectProfileProposal {
  return {
    schemaVersion: '0.2.0',
    projectName: 'sample',
    mode: 'observe',
    facts: FACTS,
    commands: { test: spec('test') },
    ...overrides,
  };
}

describe('a moved worker declaration is a moved binding', () => {
  it('reports a declaration arriving, and says it was requested', () => {
    const diff = diffProfile({
      accepted: profile({ commands: { test: spec('test'), worker: spec('worker') } }),
      proposal: proposal({ commands: { test: spec('test'), worker: DECLARING } }),
    });
    expect(diff.changed).toBe(true);
    expect(summarizeProfileDiff(diff)).toContain(
      'worker model requested (none) → anthropic.claude-sonnet at high effort',
    );
  });

  it('reports a declaration leaving', () => {
    const diff = diffProfile({
      accepted: profile({ commands: { test: spec('test'), worker: DECLARING } }),
      proposal: proposal({ commands: { test: spec('test'), worker: spec('worker') } }),
    });
    expect(summarizeProfileDiff(diff)).toContain(
      'worker model requested anthropic.claude-sonnet at high effort → (none)',
    );
  });

  it('reports a reason that moved on its own, because a review reads the reason', () => {
    const reworded = {
      ...DECLARING,
      workerModel: { ...DECLARING.workerModel, justification: 'A different reason entirely.' },
    };
    const diff = diffProfile({
      accepted: profile({ commands: { test: spec('test'), worker: DECLARING } }),
      proposal: proposal({ commands: { test: spec('test'), worker: reworded } }),
    });
    expect(diff.changed).toBe(true);
    const summary = summarizeProfileDiff(diff);
    expect(summary).toContain('worker model reason');
    expect(summary).toContain('A different reason entirely.');
    // The selection did not move, so the selection line does not appear: a
    // review names what moved and only what moved.
    expect(summary).not.toContain('worker model requested');
  });

  it('says nothing when the declaration did not move', () => {
    const diff = diffProfile({
      accepted: profile({ commands: { test: spec('test'), worker: DECLARING } }),
      proposal: proposal({ commands: { test: spec('test'), worker: DECLARING } }),
    });
    expect(diff.changed).toBe(false);
    expect(summarizeProfileDiff(diff)).toBe('no change');
  });

  /**
   * **Rule 18 gains nothing** (ADR-0058 D-A). A declaration is a binding, so
   * the sentence a binding review already produces is the sentence it needs:
   * accepting changes what every accepted Procedure naming it will execute at
   * the next Run, and no Procedure is re-accepted.
   */
  it('produces the binding register lines, unchanged, for a moved declaration', () => {
    const diff = diffProfile({
      accepted: profile({ commands: { test: spec('test'), worker: spec('worker') } }),
      proposal: proposal({ commands: { test: spec('test'), worker: DECLARING } }),
    });
    const lines = profileRegisterLines(diff, 'accepting').join('\n');
    expect(lines).toContain('What moved in this project’s authority');
    expect(lines).toContain('No Procedure is re-accepted');
  });
});

describe('diffProfile', () => {
  it('reports no change when the fresh proposal equals the accepted content', () => {
    const diff = diffProfile({ accepted: profile(), proposal: proposal() });
    expect(diff).toEqual({
      schemaVersion: '0.2.0',
      changed: false,
      facts: { added: [], removed: [] },
      commands: [],
    });
  });

  it('ignores acceptance bookkeeping: two acceptances of the same content diff empty', () => {
    const accepted = profile({
      profileId: 'profile-fffffffffffe',
      acceptedAt: '2020-01-01T00:00:00.000Z',
      acceptedBy: 'human:someone-else',
      decisionId: 'decision-fffffffffffe',
    });
    expect(diffProfile({ accepted, proposal: proposal() }).changed).toBe(false);
  });

  it('reports a fact present only in the proposal as an addition', () => {
    const added = fact('node-version', '24.14.0', '.node-version');
    const diff = diffProfile({
      accepted: profile(),
      proposal: proposal({ facts: [...FACTS, added] }),
    });
    expect(diff.changed).toBe(true);
    expect(diff.facts.added).toEqual([added]);
    expect(diff.facts.removed).toEqual([]);
  });

  it('reports a fact present only in the accepted profile as a removal', () => {
    const removed = fact('language', 'typescript', 'tsconfig.json');
    const diff = diffProfile({
      accepted: profile({ facts: [...FACTS, removed] }),
      proposal: proposal(),
    });
    expect(diff.facts.added).toEqual([]);
    expect(diff.facts.removed).toEqual([removed]);
  });

  it('reports a same-kind value change as a removal plus an addition, pairable by kind', () => {
    const before = fact('node-version', '22.0.0', '.node-version');
    const after = fact('node-version', '24.14.0', '.node-version');
    const diff = diffProfile({
      accepted: profile({ facts: [...FACTS, before] }),
      proposal: proposal({ facts: [...FACTS, after] }),
    });
    expect(diff.facts.removed).toEqual([before]);
    expect(diff.facts.added).toEqual([after]);
  });

  it('treats a confidence change with identical kind/value/source as a change', () => {
    const before = { ...fact('module-system', 'commonjs', 'package.json#type'), confidence: 0.8 };
    const after = { ...fact('module-system', 'commonjs', 'package.json#type'), confidence: 1 };
    const diff = diffProfile({
      accepted: profile({ facts: [before] }),
      proposal: proposal({ facts: [after] }),
    });
    expect(diff.facts.removed).toEqual([before]);
    expect(diff.facts.added).toEqual([after]);
  });

  it('reports a bound command whose spec moved as changed, pairing by name', () => {
    const diff = diffProfile({
      accepted: profile(),
      proposal: proposal({ commands: { test: spec('test:hermetic') } }),
    });
    expect(diff.changed).toBe(true);
    expect(diff.commands).toEqual([
      {
        name: 'test',
        change: 'changed',
        accepted: spec('test'),
        proposed: spec('test:hermetic'),
      },
    ]);
  });

  it('reports commands only on one side as added or removed', () => {
    const withGate = { test: spec('test'), 'lint:gate': spec('lint:gate') };
    const added = diffProfile({
      accepted: profile(),
      proposal: proposal({ commands: withGate }),
    });
    expect(added.commands).toEqual([
      { name: 'lint:gate', change: 'added', proposed: spec('lint:gate') },
    ]);

    const removed = diffProfile({
      accepted: profile({ commands: withGate }),
      proposal: proposal(),
    });
    expect(removed.commands).toEqual([
      { name: 'lint:gate', change: 'removed', accepted: spec('lint:gate') },
    ]);
  });

  it('reports a project name or mode difference with both sides', () => {
    const diff = diffProfile({
      accepted: profile(),
      proposal: proposal({ projectName: 'renamed' }),
    });
    expect(diff.changed).toBe(true);
    expect(diff.projectName).toEqual({ accepted: 'sample', proposed: 'renamed' });
    expect(diff.mode).toBeUndefined();
  });

  it('turns a scanner refusal into a diff entry instead of an error: the drift IS the diff', () => {
    const refusal =
      'package.json declares no `scripts.test:hermetic`. Continuity selects among the scripts ' +
      'the project already declares; it does not invent one.';
    const diff = diffProfile({ accepted: profile(), proposal: null, scanRefusal: refusal });
    expect(diff.changed).toBe(true);
    expect(diff.scanRefusal).toBe(refusal);
    expect(diff.facts).toEqual({ added: [], removed: [] });
    expect(diff.commands).toEqual([]);
  });

  it('refuses a missing proposal with no quoted refusal — that would hide the drift', () => {
    expect(() => diffProfile({ accepted: profile(), proposal: null })).toThrow(/refusal/);
  });
});

describe('boundScriptName', () => {
  it('derives the reviewed selection as the final argv element, the way the scanner binds it', () => {
    expect(boundScriptName(spec('test'))).toBe('test');
    expect(boundScriptName(spec('test:continuity-level1'))).toBe('test:continuity-level1');
    expect(boundScriptName({ ...spec('test'), argv: ['yarn', 'run', 'check'] })).toBe('check');
  });
});

/**
 * Wording rule 18, as a pure function of the diff (ADR-0037 D-D).
 *
 * Two registers look identical in a rendered diff and mean different things: a
 * **fact** is what the scan read, and accepting it changes the record; a **bound
 * command** is what a Run executes, and accepting it changes what an
 * already-accepted Procedure will run. This function is the only place either
 * sentence is written, and both CLI surfaces call it — the review in the present
 * tense and the accept readout in the past.
 *
 * The one sentence it may never say is that anything is **stale**. That claim
 * needs a look Continuity did not take, and the rescan the reader is already
 * holding is the product's whole answer to "is this still true?".
 */
describe('profileRegisterLines', () => {
  const factsMoved = diffProfile({
    accepted: profile(),
    proposal: proposal({
      facts: [
        fact('project-name', 'sample', 'package.json#name'),
        fact('test-command', 'node --test test.mjs', 'package.json#scripts.test'),
      ],
    }),
  });
  const bindingsMoved = diffProfile({
    accepted: profile(),
    proposal: proposal({ commands: { test: spec('test', { timeoutMs: 900_000 }) } }),
  });

  it('says nothing at all when the rescan proposes no change', () => {
    const unchanged = diffProfile({ accepted: profile(), proposal: proposal() });
    expect(profileRegisterLines(unchanged, 'accepting')).toEqual([]);
    expect(profileRegisterLines(unchanged, 'accepted')).toEqual([]);
  });

  it('names the record register only, when only facts moved', () => {
    const lines = profileRegisterLines(factsMoved, 'accepting').join('\n');
    expect(lines).toContain('the record');
    expect(lines).toContain('by name');
    expect(lines).toContain('does not change what Continuity runs');
    // The authority half must be absent, not merely quieter: a reader who
    // accepts a fact diff has authorized nothing.
    expect(lines).not.toContain('accepted Procedure');
  });

  it('names the authority register only, when only a binding moved', () => {
    const lines = profileRegisterLines(bindingsMoved, 'accepting').join('\n');
    expect(lines).toContain('what a Run executes');
    expect(lines).toContain('every accepted Procedure that names them');
    expect(lines).toContain('No Procedure is re-accepted');
    expect(lines).not.toContain('changes the record');
  });

  it('names both registers, separately, when both moved — which is the real act’s own diff', () => {
    const both = diffProfile({
      accepted: profile(),
      proposal: proposal({
        facts: [
          fact('project-name', 'sample', 'package.json#name'),
          fact('test-command', 'node test.mjs', 'package.json#scripts.test:renamed'),
        ],
        commands: { test: spec('test:renamed') },
      }),
    });
    const lines = profileRegisterLines(both, 'accepting');
    expect(lines.join('\n')).toContain('the record');
    expect(lines.join('\n')).toContain('every accepted Procedure that names them');
    // Two registers stay two: the sentences are not fused into one paragraph.
    expect(lines.filter((line) => line.startsWith('What moved'))).toHaveLength(2);
  });

  it('names no Procedure, ever — a list would be wrong the moment one is accepted', () => {
    const lines = profileRegisterLines(bindingsMoved, 'accepting').join('\n');
    expect(/project\.|official\.|@\d+\.\d+\.\d+/.test(lines)).toBe(false);
  });

  it('never says an accepted Profile or a fact in it is stale, in either tense', () => {
    for (const diff of [factsMoved, bindingsMoved]) {
      for (const tense of ['accepting', 'accepted'] as const) {
        const lines = profileRegisterLines(diff, tense).join('\n');
        expect(
          /stale|out of date|up to date|in sync|no longer valid|needs rebase/i.test(lines),
        ).toBe(false);
      }
    }
  });

  it('says the same claim in the past tense for the accept readout, and never a second claim', () => {
    const present = profileRegisterLines(bindingsMoved, 'accepting').join('\n');
    const past = profileRegisterLines(bindingsMoved, 'accepted').join('\n');
    expect(past).not.toBe(present);
    expect(past).toContain('Accepting these changed what');
    expect(past).toContain('No Procedure was re-accepted');
    expect(present).toContain('Accepting these changes what');
  });

  it('says what a removed binding does, on the branch the public surface cannot reach', () => {
    // `previewProfile` re-applies every accepted binding and the scanner refuses
    // a name the manifest does not declare, so `diffCommands` never returns
    // `removed` outside a hand-built input like this one (ADR-0037 D-M). The
    // shape is kept because a future unbind flag would otherwise be a schema
    // change, and this is the honest place to cover it.
    const removed = diffProfile({
      accepted: profile({ commands: { test: spec('test'), 'lint:gate': spec('lint:gate') } }),
      proposal: proposal(),
    });
    const lines = profileRegisterLines(removed, 'accepting').join('\n');
    expect(lines).toContain('no longer bound');
    expect(lines).toContain('refuses to start, by name, before anything runs');
  });

  it('says nothing about registers when the scan itself refused: there is no diff to sort', () => {
    const refused = diffProfile({
      accepted: profile(),
      proposal: null,
      scanRefusal: 'package.json declares no `scripts.test:gone`.',
    });
    expect(profileRegisterLines(refused, 'accepting')).toEqual([]);
  });

  it('treats a project name or mode move as the record, because no Run reads either', () => {
    const renamed = diffProfile({
      accepted: profile(),
      proposal: proposal({ projectName: 'renamed' }),
    });
    const lines = profileRegisterLines(renamed, 'accepting').join('\n');
    expect(lines).toContain('the record');
    expect(lines).not.toContain('accepted Procedure');
  });
});
