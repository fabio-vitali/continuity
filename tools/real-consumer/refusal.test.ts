import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, describe, expect, it } from 'vitest';

/**
 * The opt-in runner's refusal modes, proven hermetically: the eight standing
 * modes (ADR-0019 D-E; the fourth since ADR-0020 D-B, the fifth since
 * ADR-0021 D-B, the sixth — a first-epoch committed ledger, refused by name —
 * since ADR-0024 D-B, the seventh — a Procedure carrying an `inference`
 * step — since ADR-0027 D-D, and the eighth — a Procedure carrying a `publish`
 * step, refused unconditionally — since ADR-0032 D-D) plus the capture-path refusals of both opt-in
 * captures (ADR-0022 D-A and ADR-0027 D-C — the named file must not resolve
 * inside the source repository and must not already exist) and the two
 * declaration-path shape rules (ADR-0027 D-B — a declaration path is relative
 * to the consumer's own root and may not climb out of it). Every mode refuses
 * loudly — never silently skips — before building anything: no pack, no copy,
 * no scan happens ahead of the gate.
 *
 * The runner takes the source repository, both declaration paths and both
 * capture paths from the environment only; no default source path exists, and
 * its refusals name the variables, or the relative product paths of the missing
 * half, or the capture rule, or the format conversion — never a path into an
 * evidence repository and never an echoed capture path. The one deliberate
 * exception is a **declaration** path, which a refusal does echo: that is the
 * operator's own input about their own repository, and a refusal that hides it
 * is unusable.
 */

const repositoryRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const runner = join(repositoryRoot, 'tools', 'real-consumer', 'run-real-consumer.mjs');

const notARepository = mkdtempSync(join(tmpdir(), 'continuity-refusal-'));

function tinyRepository(prefix: string): { root: string; git: (args: string[]) => void } {
  const root = mkdtempSync(join(tmpdir(), prefix));
  const git = (args: string[]) => {
    spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  };
  git(['init', '--quiet', '--initial-branch=main']);
  git(['config', 'user.email', 'consumer@example.invalid']);
  git(['config', 'user.name', 'Tiny Consumer']);
  return { root, git };
}

// A tiny throwaway git repository with one commit and no `.continuity/`
// declaration — the fourth mode's source: a real repository whose HEAD does
// not carry the consumer's committed declaration.
const undeclared = tinyRepository('continuity-refusal-undeclared-');
undeclared.git([
  'commit',
  '--quiet',
  '--no-gpg-sign',
  '--allow-empty',
  '-m',
  'one commit, no declaration',
]);

// A tiny throwaway repository whose HEAD carries both declaration files
// (dummy bytes suffice — the gate is `ls-tree` existence, pre-copy) but no
// committed profile or ledger — the fifth mode's source: a consumer that
// declared what done means but never committed its acceptance.
const declaredOnly = tinyRepository('continuity-refusal-declared-only-');
mkdirSync(join(declaredOnly.root, '.continuity', 'procedures'), { recursive: true });
mkdirSync(join(declaredOnly.root, '.continuity', 'cases'), { recursive: true });
writeFileSync(
  join(
    declaredOnly.root,
    '.continuity',
    'procedures',
    'project.verify-declared-level1-tests.1.0.0.procedure.json',
  ),
  '{}\n',
);
writeFileSync(join(declaredOnly.root, '.continuity', 'cases', 'level1.case.json'), '{}\n');
declaredOnly.git(['add', '-A']);
declaredOnly.git([
  'commit',
  '--quiet',
  '--no-gpg-sign',
  '-m',
  'the declaration, but no acceptance',
]);

// A tiny throwaway repository whose HEAD carries declaration and acceptance
// paths but whose committed ledger is in the first-epoch format — one bare
// envelope per line, no format header — the sixth mode's source. Dummy bytes
// suffice everywhere but the ledger's first line, whose shape is the gate.
const firstEpoch = tinyRepository('continuity-refusal-first-epoch-');
mkdirSync(join(firstEpoch.root, '.continuity', 'procedures'), { recursive: true });
mkdirSync(join(firstEpoch.root, '.continuity', 'cases'), { recursive: true });
mkdirSync(join(firstEpoch.root, '.continuity', 'ledger'), { recursive: true });
writeFileSync(
  join(
    firstEpoch.root,
    '.continuity',
    'procedures',
    'project.verify-declared-level1-tests.1.0.0.procedure.json',
  ),
  '{}\n',
);
writeFileSync(join(firstEpoch.root, '.continuity', 'cases', 'level1.case.json'), '{}\n');
writeFileSync(join(firstEpoch.root, '.continuity', 'profile.json'), '{}\n');
writeFileSync(
  join(firstEpoch.root, '.continuity', 'ledger', 'events.jsonl'),
  '{"type":"decision.recorded","seq":1}\n',
);
firstEpoch.git(['add', '-A']);
firstEpoch.git(['commit', '--quiet', '--no-gpg-sign', '-m', 'a first-epoch acceptance']);

// A tiny throwaway repository that gets past all six standing modes: both
// declaration paths present at HEAD, a committed profile, and a committed
// ledger whose first line is a format-2 header. It carries TWO Procedures at
// two paths the operator can name — one whose steps are command + check, one
// carrying an `inference` step — which is what the seventh mode and the diff
// capture's added rule are judged against. Dummy bytes suffice everywhere: the
// runner reads only the ledger's first line and the named Procedure's own
// `steps[].executor`, both pre-copy, and the product's own validation is the
// gate for everything else.
const COMMAND_ONLY_PROCEDURE_PATH =
  '.continuity/procedures/project.command-and-check.1.0.0.procedure.json';
const INFERENCE_PROCEDURE_PATH =
  '.continuity/procedures/project.with-an-inference-step.1.0.0.procedure.json';
const PUBLISH_PROCEDURE_PATH =
  '.continuity/procedures/project.delegate-verify-publish.1.0.0.procedure.json';
const namedDeclarations = tinyRepository('continuity-refusal-named-declarations-');
mkdirSync(join(namedDeclarations.root, '.continuity', 'procedures'), { recursive: true });
mkdirSync(join(namedDeclarations.root, '.continuity', 'cases'), { recursive: true });
mkdirSync(join(namedDeclarations.root, '.continuity', 'ledger'), { recursive: true });
writeFileSync(
  join(namedDeclarations.root, COMMAND_ONLY_PROCEDURE_PATH),
  `${JSON.stringify({
    procedure_id: 'project.command-and-check',
    version: '1.0.0',
    steps: [
      { step_id: 'run-the-suite', executor: 'command', command_ref: 'test' },
      { step_id: 'judge-it', executor: 'check' },
    ],
  })}\n`,
);
writeFileSync(
  join(namedDeclarations.root, INFERENCE_PROCEDURE_PATH),
  `${JSON.stringify({
    procedure_id: 'project.with-an-inference-step',
    version: '1.0.0',
    steps: [
      { step_id: 'run-the-suite', executor: 'command', command_ref: 'test' },
      { step_id: 'ask-a-model', executor: 'inference' },
      { step_id: 'judge-it', executor: 'check' },
    ],
  })}\n`,
);
writeFileSync(
  join(namedDeclarations.root, PUBLISH_PROCEDURE_PATH),
  `${JSON.stringify({
    procedure_id: 'project.delegate-verify-publish',
    version: '1.0.0',
    mutating: true,
    steps: [
      { step_id: 'delegate-the-fix', executor: 'delegation' },
      { step_id: 'run-the-suite', executor: 'command', command_ref: 'test' },
      { step_id: 'judge-it', executor: 'check' },
      { step_id: 'publish-the-candidate', executor: 'publish' },
    ],
  })}\n`,
);
writeFileSync(join(namedDeclarations.root, '.continuity', 'cases', 'level1.case.json'), '{}\n');
writeFileSync(join(namedDeclarations.root, '.continuity', 'profile.json'), '{}\n');
writeFileSync(
  join(namedDeclarations.root, '.continuity', 'ledger', 'events.jsonl'),
  '{"ledger_format":2}\n[{"type":"decision.recorded","seq":1}]\n',
);
namedDeclarations.git(['add', '-A']);
namedDeclarations.git([
  'commit',
  '--quiet',
  '--no-gpg-sign',
  '-m',
  'two named Procedures, and an acceptance the runner can read',
]);

// A scratch directory outside every repository, holding one pre-existing
// file — the already-exists capture refusal's target.
const captureScratch = mkdtempSync(join(tmpdir(), 'continuity-refusal-capture-'));
const existingCaptureFile = join(captureScratch, 'already-there.jsonl');
writeFileSync(existingCaptureFile, 'occupied\n');
const freshCaptureFile = join(captureScratch, 'not-there-yet.patch');

afterAll(() => {
  rmSync(notARepository, { recursive: true, force: true });
  rmSync(undeclared.root, { recursive: true, force: true });
  rmSync(declaredOnly.root, { recursive: true, force: true });
  rmSync(firstEpoch.root, { recursive: true, force: true });
  rmSync(namedDeclarations.root, { recursive: true, force: true });
  rmSync(captureScratch, { recursive: true, force: true });
});

function invoke(env: Record<string, string>) {
  return spawnSync('node', [runner], {
    cwd: repositoryRoot,
    encoding: 'utf8',
    // Blank the gate variables first, so the proof holds on a machine where
    // an operator exported them; each mode then sets exactly what it needs.
    env: {
      ...process.env,
      CONTINUITY_REAL_CONSUMER: '',
      CONTINUITY_REAL_CONSUMER_ROOT: '',
      CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE: '',
      CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH: '',
      CONTINUITY_REAL_CONSUMER_PROPOSAL_PATH: '',
      CONTINUITY_REAL_CONSUMER_DIFF_CAPTURE: '',
      ...env,
    },
  });
}

describe('the opt-in real-consumer runner refuses loudly', () => {
  it('without CONTINUITY_REAL_CONSUMER=1, naming the variable', () => {
    const result = invoke({});
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('CONTINUITY_REAL_CONSUMER=1');
    expect(result.stderr).toContain('never silently skips');
  });

  it('without CONTINUITY_REAL_CONSUMER_ROOT, naming the variable and no real path', () => {
    const result = invoke({ CONTINUITY_REAL_CONSUMER: '1' });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('CONTINUITY_REAL_CONSUMER_ROOT is not set');
    expect(result.stderr).toContain('from the environment only');
  });

  it('with a root that is not a git repository', () => {
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: notARepository,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('does not point at a git repository');
  });

  it('with a source whose HEAD carries no committed declaration, naming the two product paths', () => {
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: undeclared.root,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      '.continuity/procedures/project.verify-declared-level1-tests.1.0.0.procedure.json',
    );
    expect(result.stderr).toContain('.continuity/cases/level1.case.json');
    expect(result.stderr).toContain('reads the consumer’s own committed declaration');
    // The played hand is retired, not kept in reserve: the refusal says so.
    expect(result.stderr).toContain('never writes the declaration as a played hand');
  });

  it('with a source whose HEAD carries no committed acceptance, naming the two product paths', () => {
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: declaredOnly.root,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('.continuity/profile.json');
    expect(result.stderr).toContain('.continuity/ledger/events.jsonl');
    expect(result.stderr).toContain('reads the consumer’s own committed acceptance');
    expect(result.stderr).toContain('Commit the accepted profile and the acceptance ledger');
    // The per-run acceptance acts are retired, not kept in reserve.
    expect(result.stderr).toContain('never re-accepts in the copy');
  });

  it('with a committed ledger in the first-epoch format, naming the epoch and the conversion', () => {
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: firstEpoch.root,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('first-epoch format');
    expect(result.stderr).toContain('reads only ledger format 2');
    expect(result.stderr).toContain('tools/convert-ledger');
    expect(result.stderr).toContain('ADR-0024');
    // The conversion is the owner's one deliberate act, never the runner's.
    expect(result.stderr).toContain('never converts on the consumer’s behalf');
    expect(result.stderr).not.toContain('corrupt');
  });

  it('with a capture path inside the source repository, naming the rule and echoing no path', () => {
    const insidePath = join(undeclared.root, 'captured-ledger.jsonl');
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: undeclared.root,
      CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE: insidePath,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE');
    expect(result.stderr).toContain('outside the source repository');
    // The line between the product's hand and the owner's: the runner never
    // gains a way to write into the consumer's tree.
    expect(result.stderr).toContain('never gains a way to write into');
    // The refusal names the rule, not the operator's path.
    expect(result.stderr).not.toContain(insidePath);
    expect(result.stdout).toBe('');
  });

  it('with a capture path that already exists, refusing to overwrite', () => {
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: undeclared.root,
      CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE: existingCaptureFile,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE');
    expect(result.stderr).toContain('already exists');
    expect(result.stderr).toContain('never overwrites');
    expect(result.stderr).not.toContain(existingCaptureFile);
    expect(result.stdout).toBe('');
  });

  it('with a declaration path that is absolute, naming the rule and echoing the path', () => {
    const absolute = join(tmpdir(), 'somewhere', 'else.procedure.json');
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: namedDeclarations.root,
      CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH: absolute,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH');
    expect(result.stderr).toContain('relative to the consumer’s own root');
    // A declaration path IS echoed, deliberately: it is the operator's own
    // input about their own repository (ADR-0027 D-B).
    expect(result.stderr).toContain(absolute);
    expect(result.stdout).toBe('');
  });

  it('with a declaration path that climbs out of the consumer’s root', () => {
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: namedDeclarations.root,
      CONTINUITY_REAL_CONSUMER_PROPOSAL_PATH: '.continuity/../../elsewhere/level1.case.json',
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('CONTINUITY_REAL_CONSUMER_PROPOSAL_PATH');
    expect(result.stderr).toContain('climbs out');
    expect(result.stderr).toContain('tracked bytes at HEAD');
    expect(result.stdout).toBe('');
  });

  it('with a named declaration path the source’s HEAD does not carry', () => {
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: namedDeclarations.root,
      CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH:
        '.continuity/procedures/project.not-committed.1.0.0.procedure.json',
    });
    expect(result.status).toBe(1);
    // The fourth refusal mode, on the path the operator named rather than on a
    // constant — the wall increment 17 hit, now nameable.
    expect(result.stderr).toContain('.continuity/procedures/project.not-committed');
    expect(result.stderr).toContain('reads the consumer’s own committed declaration');
    expect(result.stderr).toContain('CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH');
    expect(result.stdout).toBe('');
  });

  it('with a named Procedure carrying an inference step, refusing to invoke a model', () => {
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: namedDeclarations.root,
      CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH: INFERENCE_PROCEDURE_PATH,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(INFERENCE_PROCEDURE_PATH);
    expect(result.stderr).toContain('`inference` step');
    expect(result.stderr).toContain('spends nothing and invokes no model');
    expect(result.stderr).toContain('is not something it will drive');
    expect(result.stdout).toBe('');
  });

  it('with a named Procedure carrying a publish step, refusing to be the thing that publishes', () => {
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: namedDeclarations.root,
      CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH: PUBLISH_PROCEDURE_PATH,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(PUBLISH_PROCEDURE_PATH);
    expect(result.stderr).toContain('`publish` step');
    // The reason is structural rather than cautious, and the refusal says it.
    expect(result.stderr).toContain('fresh git history');
    expect(result.stderr).toContain('a history the consumer never had');
    expect(result.stderr).toContain('repository whose history it is');
    expect(result.stdout).toBe('');
  });

  it('refuses a publish step unconditionally — no variable turns the eighth mode off', () => {
    // The seventh mode is an opt-out of spending; this one is not an opt-in
    // gate at all (ADR-0032 D-D). Setting every variable this runner reads,
    // including both credentials and an API base, changes nothing.
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: namedDeclarations.root,
      CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH: PUBLISH_PROCEDURE_PATH,
      CONTINUITY_GITHUB_PUBLISH_TOKEN: 'not-a-key-and-not-a-permission',
      CONTINUITY_GITHUB_API_BASE: 'http://127.0.0.1:1',
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('`publish` step');
    expect(result.stdout).toBe('');
    // And the refusal names no escape hatch of its own.
    expect(result.stderr).not.toMatch(/CONTINUITY_[A-Z_]*PUBLISH[A-Z_]*=/);
  });

  it('with a diff capture against a Procedure that has no delegation step', () => {
    // This is also the seventh mode's complement, for free: the same Procedure
    // is read and its executors are `command` and `check`, so the run is
    // refused here — on the diff rule — and not at the inference gate. Only
    // `inference` is refused; every other executor is narrated, never judged.
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: namedDeclarations.root,
      CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH: COMMAND_ONLY_PROCEDURE_PATH,
      CONTINUITY_REAL_CONSUMER_DIFF_CAPTURE: freshCaptureFile,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('CONTINUITY_REAL_CONSUMER_DIFF_CAPTURE');
    expect(result.stderr).toContain('no delegation step');
    expect(result.stderr).toContain('There is no diff to hand over');
    // Refused outright rather than silently ignored, and never overwritten:
    // nothing was written at the named path.
    expect(result.stderr).not.toContain(freshCaptureFile);
    expect(existsSync(freshCaptureFile)).toBe(false);
    expect(result.stdout).toBe('');
  });

  it('with a diff capture path inside the source repository, echoing no path', () => {
    const insidePath = join(namedDeclarations.root, 'observed.patch');
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: namedDeclarations.root,
      CONTINUITY_REAL_CONSUMER_DIFF_CAPTURE: insidePath,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('CONTINUITY_REAL_CONSUMER_DIFF_CAPTURE');
    expect(result.stderr).toContain('outside the source repository');
    expect(result.stderr).toContain('nothing applies a diff anywhere');
    expect(result.stderr).not.toContain(insidePath);
    expect(result.stdout).toBe('');
  });

  it('with a diff capture path that already exists, refusing to overwrite', () => {
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: namedDeclarations.root,
      CONTINUITY_REAL_CONSUMER_DIFF_CAPTURE: existingCaptureFile,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('CONTINUITY_REAL_CONSUMER_DIFF_CAPTURE');
    expect(result.stderr).toContain('already exists');
    expect(result.stderr).toContain('never overwrites');
    expect(result.stderr).not.toContain(existingCaptureFile);
    expect(result.stdout).toBe('');
  });

  it('never names a path into an evidence repository in any refusal', () => {
    const refusals = [
      invoke({}),
      invoke({ CONTINUITY_REAL_CONSUMER: '1' }),
      invoke({ CONTINUITY_REAL_CONSUMER: '1', CONTINUITY_REAL_CONSUMER_ROOT: notARepository }),
      invoke({
        CONTINUITY_REAL_CONSUMER: '1',
        CONTINUITY_REAL_CONSUMER_ROOT: undeclared.root,
      }),
      invoke({
        CONTINUITY_REAL_CONSUMER: '1',
        CONTINUITY_REAL_CONSUMER_ROOT: declaredOnly.root,
      }),
      invoke({
        CONTINUITY_REAL_CONSUMER: '1',
        CONTINUITY_REAL_CONSUMER_ROOT: firstEpoch.root,
      }),
      invoke({
        CONTINUITY_REAL_CONSUMER: '1',
        CONTINUITY_REAL_CONSUMER_ROOT: undeclared.root,
        CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE: join(undeclared.root, 'captured.jsonl'),
      }),
      invoke({
        CONTINUITY_REAL_CONSUMER: '1',
        CONTINUITY_REAL_CONSUMER_ROOT: undeclared.root,
        CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE: existingCaptureFile,
      }),
      invoke({
        CONTINUITY_REAL_CONSUMER: '1',
        CONTINUITY_REAL_CONSUMER_ROOT: namedDeclarations.root,
        CONTINUITY_REAL_CONSUMER_PROPOSAL_PATH: '../outside/level1.case.json',
      }),
      invoke({
        CONTINUITY_REAL_CONSUMER: '1',
        CONTINUITY_REAL_CONSUMER_ROOT: namedDeclarations.root,
        CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH: INFERENCE_PROCEDURE_PATH,
      }),
      invoke({
        CONTINUITY_REAL_CONSUMER: '1',
        CONTINUITY_REAL_CONSUMER_ROOT: namedDeclarations.root,
        CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH: PUBLISH_PROCEDURE_PATH,
      }),
      invoke({
        CONTINUITY_REAL_CONSUMER: '1',
        CONTINUITY_REAL_CONSUMER_ROOT: namedDeclarations.root,
        CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH: COMMAND_ONLY_PROCEDURE_PATH,
        CONTINUITY_REAL_CONSUMER_DIFF_CAPTURE: freshCaptureFile,
      }),
      invoke({
        CONTINUITY_REAL_CONSUMER: '1',
        CONTINUITY_REAL_CONSUMER_ROOT: namedDeclarations.root,
        CONTINUITY_REAL_CONSUMER_DIFF_CAPTURE: join(namedDeclarations.root, 'observed.patch'),
      }),
    ];
    for (const result of refusals) {
      expect(result.stderr).not.toContain('WebstormProjects');
      // A refusal writes nothing to stdout: the narration belongs to a run
      // that was actually allowed to start.
      expect(result.stdout).toBe('');
    }
  });
});
