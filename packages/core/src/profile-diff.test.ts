import { describe, expect, it } from 'vitest';

import type {
  CommandSpec,
  ProjectFact,
  ProjectProfile,
  ProjectProfileProposal,
} from '@continuity/contracts/runtime';

import { boundScriptName, diffProfile } from './profile-diff.js';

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

function proposal(overrides: Partial<ProjectProfileProposal> = {}): ProjectProfileProposal {
  return {
    schemaVersion: '0.1.0',
    projectName: 'sample',
    mode: 'observe',
    facts: FACTS,
    commands: { test: spec('test') },
    ...overrides,
  };
}

describe('diffProfile', () => {
  it('reports no change when the fresh proposal equals the accepted content', () => {
    const diff = diffProfile({ accepted: profile(), proposal: proposal() });
    expect(diff).toEqual({
      schemaVersion: '0.1.0',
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
