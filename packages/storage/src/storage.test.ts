import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { chmod, mkdtemp, readdir, readFile, rm, stat, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import type { PendingEvent } from '@continuity/contracts/runtime';
import { canonicalJson, toRecord } from '@continuity/contracts/runtime';
import { LockHeldError, PersistenceError, UsageError } from '@continuity/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { FileDiagnosticsStore } from './diagnostics.js';
import { ContentAddressedEvidenceStore, Sha256Digest } from './evidence.js';
import { createIdGenerator, FixedClock } from './identity.js';
import { JsonlLedger } from './ledger.js';
import { FileLock, runLockHeldMessage } from './lock.js';
import { CONTINUITY_GITIGNORE, continuityPaths, type ContinuityPaths } from './paths.js';
import { JsonProfileStore } from './profile.js';
import { initializeWorkspace } from './workspace.js';

const CLOCK = new FixedClock('2026-07-22T09:00:00.000Z');
const TRACE = '0af7651916cd43dd8448eb211c80319c';

let root: string;
let paths: ContinuityPaths;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'continuity-storage-'));
  paths = continuityPaths(root);
  await initializeWorkspace(paths);
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

function ledger(seed = 'seed') {
  return new JsonlLedger({
    file: paths.ledgerFile,
    clock: CLOCK,
    ids: createIdGenerator(seed),
  });
}

function dedupEvent(fingerprint: string): PendingEvent {
  return {
    type: 'signal.deduplicated',
    data: {
      fingerprint,
      duplicateOfSignalId: 'sig-0123456789ab',
      envelopeId: 'SIG-1045',
      envelopeDigest: `sha256:${'a'.repeat(64)}`,
      receivedAt: '2026-07-22T09:00:00.000Z',
    },
    actor: 'human:fabio',
    correlationId: 'corr-1',
    causationId: 'corr-1',
    traceId: TRACE,
  };
}

describe('append-only ledger', () => {
  it('assigns monotonic seq and replays what it wrote', async () => {
    const store = ledger();
    await store.append([dedupEvent('one')]);
    await store.append([dedupEvent('two'), dedupEvent('three')]);

    const replayed = await ledger().read();
    expect(replayed.map((event) => event.seq)).toEqual([1, 2, 3]);
    expect(replayed.map((event) => event.eventId)).toHaveLength(3);
    expect(new Set(replayed.map((event) => event.eventId)).size).toBe(3);
  });

  it('writes a format header first, then one transition per line', async () => {
    await ledger().append([dedupEvent('one'), dedupEvent('two')]);
    await ledger('second').append([dedupEvent('three')]);
    const content = await readFile(paths.ledgerFile, 'utf8');
    expect(content.endsWith('\n')).toBe(true);

    const lines = content.trimEnd().split('\n');
    expect(lines).toHaveLength(3);
    // The file is self-describing: the header identifies format 2 and appears
    // exactly once, at birth.
    expect(JSON.parse(lines[0]!)).toEqual({ ledger_format: 2 });
    // Each subsequent line is one whole transition: the complete list of
    // envelopes one append call accepted.
    const first = JSON.parse(lines[1]!) as unknown[];
    const second = JSON.parse(lines[2]!) as unknown[];
    expect(first).toHaveLength(2);
    expect(second).toHaveLength(1);
    expect((first as { seq: number }[]).map((event) => event.seq)).toEqual([1, 2]);
    expect((second as { seq: number }[]).map((event) => event.seq)).toEqual([3]);
  });

  it('replays a converted file whose header names its provenance', async () => {
    await ledger().append([dedupEvent('one')]);
    const lines = (await readFile(paths.ledgerFile, 'utf8')).trimEnd().split('\n');
    const provenance = { digest: `sha256:${'b'.repeat(64)}`, events: 1 };
    await writeFile(
      paths.ledgerFile,
      `${JSON.stringify({ ledger_format: 2, converted_from: provenance })}\n${lines[1]}\n`,
      'utf8',
    );

    const replayed = await ledger().read();
    expect(replayed).toHaveLength(1);
    expect(replayed[0]?.seq).toBe(1);
  });

  it('refuses a first-epoch file by name, not as corruption', async () => {
    await ledger().append([dedupEvent('one')]);
    const lines = (await readFile(paths.ledgerFile, 'utf8')).trimEnd().split('\n');
    const transition = JSON.parse(lines[1]!) as unknown[];
    // A first-epoch file is one bare envelope per line, no header.
    await writeFile(paths.ledgerFile, `${JSON.stringify(transition[0])}\n`, 'utf8');

    const error = (await ledger()
      .read()
      .catch((thrown) => thrown)) as Error;
    expect(error).toBeInstanceOf(PersistenceError);
    expect(error.message).toMatch(/first-epoch format/);
    expect(error.message).toMatch(/tools\/convert-ledger/);
    expect(error.message).toMatch(/ADR-0024/);
    expect(error.message).not.toMatch(/corrupt/);
  });

  it('fails closed on a header naming a format this runtime does not read', async () => {
    await ledger().append([dedupEvent('one')]);
    const lines = (await readFile(paths.ledgerFile, 'utf8')).trimEnd().split('\n');
    await writeFile(paths.ledgerFile, `{"ledger_format":3}\n${lines[1]}\n`, 'utf8');

    await expect(ledger().read()).rejects.toThrow(PersistenceError);
    await expect(ledger().read()).rejects.toThrow(/reads only format 2/);
  });

  it('ignores a crash-truncated final line and truncates it on the next append', async () => {
    await ledger().append([dedupEvent('one')]);
    const complete = await readFile(paths.ledgerFile, 'utf8');
    await writeFile(paths.ledgerFile, `${complete}[{"schema_version":"0.3.0","seq":2,"eve`, 'utf8');

    const warnings: string[] = [];
    const recovering = new JsonlLedger({
      file: paths.ledgerFile,
      clock: CLOCK,
      ids: createIdGenerator('recover'),
      warn: (message) => warnings.push(message),
    });

    const replayed = await recovering.read();
    expect(replayed).toHaveLength(1);
    expect(warnings.join(' ')).toMatch(/incomplete final ledger line/);

    await recovering.append([dedupEvent('two')]);
    const after = await ledger().read();
    expect(after.map((event) => event.seq)).toEqual([1, 2]);
    const rewritten = await readFile(paths.ledgerFile, 'utf8');
    expect(rewritten.trimEnd().split('\n')).toHaveLength(3);
    expect(rewritten.endsWith('\n')).toBe(true);
  });

  it('never lets tail truncation half-apply a multi-event transition', async () => {
    // One append call, two events: one transition. The ledger's own contract
    // says a transition can never be partially applied.
    await ledger().append([dedupEvent('one'), dedupEvent('two')]);

    // Simulate the torn write: the file keeps the first event's bytes whole
    // and loses the transition's tail mid-way through the second event's.
    const content = await readFile(paths.ledgerFile);
    const text = content.toString('utf8');
    const firstEvent = text.indexOf('"one"');
    const cut = text.indexOf('"two"');
    expect(firstEvent).toBeGreaterThan(-1);
    expect(cut).toBeGreaterThan(firstEvent);
    await writeFile(paths.ledgerFile, content.subarray(0, cut));

    // Replay must surface the transition whole or not at all. Any events
    // visible here would be a half-applied transition: state no engine
    // accepted, presented as accepted history.
    const replayed = await ledger().read();
    expect(replayed).toEqual([]);
  });

  it('fails closed on an invalid line anywhere but the tail', async () => {
    await ledger().append([dedupEvent('one'), dedupEvent('two')]);
    const lines = (await readFile(paths.ledgerFile, 'utf8')).trimEnd().split('\n');
    await writeFile(paths.ledgerFile, `${lines[0]}\nnot json\n${lines[1]}\n`, 'utf8');

    await expect(ledger().read()).rejects.toThrow(PersistenceError);
    await expect(ledger().read()).rejects.toThrow(/corrupt at line 2/);
  });

  it('fails closed on a ledger whose seq is not monotonic', async () => {
    await ledger().append([dedupEvent('one'), dedupEvent('two')]);
    const content = await readFile(paths.ledgerFile, 'utf8');
    await writeFile(paths.ledgerFile, content.replace('"seq":2', '"seq":5'), 'utf8');

    await expect(ledger().read()).rejects.toThrow(/expected seq 2 but found 5/);
  });

  it('refuses to persist an event that does not satisfy its schema', async () => {
    const invalid = {
      ...dedupEvent('one'),
      data: { fingerprint: 'only' },
    } as unknown as PendingEvent;

    await expect(ledger().append([invalid])).rejects.toThrow(PersistenceError);
    await expect(ledger().read()).resolves.toEqual([]);
  });

  it('treats an absent ledger as an empty history rather than an error', async () => {
    await expect(ledger().read()).resolves.toEqual([]);
  });
});

describe('single-writer lock', () => {
  const lockFor = (options: { pid?: number; alive?: (pid: number) => boolean } = {}) =>
    new FileLock({
      file: paths.lockFile,
      clock: CLOCK,
      ...(options.pid === undefined ? {} : { pid: options.pid }),
      ...(options.alive === undefined ? {} : { isAlive: options.alive }),
      host: 'test-host',
    });

  it('refuses a second writer while the holder is alive', async () => {
    const first = lockFor({ pid: 4242, alive: () => true });
    await first.acquire('continuity.run.start');

    const second = lockFor({ pid: 4243, alive: () => true });
    await expect(second.acquire('continuity.case.open')).rejects.toThrow(LockHeldError);
    await expect(second.acquire('continuity.case.open')).rejects.toMatchObject({ exitCode: 3 });
  });

  it('takes over a stale lock whose holder is gone, and says so', async () => {
    await lockFor({ pid: 4242, alive: () => true }).acquire('continuity.run.start');

    const warnings: string[] = [];
    const successor = new FileLock({
      file: paths.lockFile,
      clock: CLOCK,
      pid: 4243,
      host: 'test-host',
      isAlive: () => false,
      warn: (message) => warnings.push(message),
    });

    const handle = await successor.acquire('continuity.case.open');
    expect(warnings.join(' ')).toMatch(/stale lock left by pid 4242/);
    await handle.release();
    await expect(successor.inspect()).resolves.toBeNull();
  });

  it('reports the holder and its liveness without taking the lock', async () => {
    await lockFor({ pid: 4242, alive: () => true }).acquire('continuity.run.start');
    const observed = await lockFor({ pid: 4243, alive: () => true }).inspect();
    expect(observed?.holder).toMatchObject({ pid: 4242, command: 'continuity.run.start' });
    expect(observed?.alive).toBe(true);
  });

  it('releases the lock so the next command may take it', async () => {
    const lock = lockFor({ pid: 4242, alive: () => true });
    const handle = await lock.acquire('continuity.init.accept');
    await handle.release();
    await expect(lock.acquire('continuity.case.open')).resolves.toBeDefined();
  });
});

/**
 * The second instance of the same mechanism (ADR-0030 D-B). It carries a Run's
 * liveness once the writer lock stopped spanning the Run, so what it owes is a
 * refusal that names a **Run**, and a way for a bystander to clear it without
 * taking it.
 */
describe('the run lock', () => {
  const runLockFor = (options: {
    pid?: number;
    alive?: (pid: number) => boolean;
    warn?: (message: string) => void;
  }) =>
    new FileLock({
      file: paths.runLockFile,
      clock: CLOCK,
      host: 'test-host',
      describeHeld: runLockHeldMessage,
      ...(options.pid === undefined ? {} : { pid: options.pid }),
      ...(options.alive === undefined ? {} : { isAlive: options.alive }),
      ...(options.warn === undefined ? {} : { warn: options.warn }),
    });

  it('lives beside the writer lock, under the one ignore pattern', async () => {
    await runLockFor({ pid: 4242, alive: () => true }).acquire('continuity.run.start');
    await expect(readdir(paths.lockDir)).resolves.toContain('run');
  });

  it('refuses a second Run by naming a Run, not a command', async () => {
    await runLockFor({ pid: 4242, alive: () => true }).acquire('continuity.run.start');

    const second = runLockFor({ pid: 4243, alive: () => true });
    await expect(second.acquire('continuity.run.start')).rejects.toThrow(LockHeldError);
    await expect(second.acquire('continuity.run.start')).rejects.toThrow(
      /A Run has been executing in this project/,
    );
    // Short commands are not blocked by it, and the message must not suggest so.
    await expect(second.acquire('continuity.run.start')).rejects.toThrow(
      /Other commands are not blocked by it/,
    );
  });

  it('leaves a live holder alone when a bystander asks it to reclaim', async () => {
    await runLockFor({ pid: 4242, alive: () => true }).acquire('continuity.run.start');
    const bystander = runLockFor({ pid: 4243, alive: () => true });
    await expect(bystander.reclaimIfStale()).resolves.toBeNull();
    await expect(bystander.inspect()).resolves.toMatchObject({ alive: true });
  });

  it('reclaims a holder whose process is gone, loudly, without taking the lock', async () => {
    await runLockFor({ pid: 4242, alive: () => true }).acquire('continuity.run.start');

    const warnings: string[] = [];
    const bystander = runLockFor({
      pid: 4243,
      alive: () => false,
      warn: (message) => warnings.push(message),
    });
    await expect(bystander.reclaimIfStale()).resolves.toMatchObject({ pid: 4242 });
    expect(warnings.join(' ')).toMatch(/stale lock left by pid 4242/);
    // Cleared, and not claimed: a bystander records the Run interrupted, it
    // does not start one.
    await expect(bystander.inspect()).resolves.toBeNull();
    await expect(readdir(paths.lockDir)).resolves.not.toContain('run');
  });

  it('calls a holder on another machine neither alive nor this process’s business', async () => {
    await runLockFor({ pid: 4242, alive: () => true }).acquire('continuity.run.start');
    const elsewhere = new FileLock({
      file: paths.runLockFile,
      clock: CLOCK,
      host: 'another-host',
      isAlive: () => true,
      describeHeld: runLockHeldMessage,
    });
    // `kill(pid, 0)` says nothing about a pid on a different machine, so the
    // holder is not called alive — the same rule the writer lock has always had.
    await expect(elsewhere.inspect()).resolves.toMatchObject({ alive: false });
  });
});

describe('content-addressed evidence', () => {
  const store = () =>
    new ContentAddressedEvidenceStore({ dir: paths.evidenceDir, digest: new Sha256Digest() });

  it('addresses identical payloads identically and records bounded facts', async () => {
    const first = await store().put({
      kind: 'command-stdout',
      payload: 'TAP version 13\nok 1 - orders outbox dispatches once\n',
      truncated: false,
      retentionReason: 'required-by-completion-rule',
    });
    const second = await store().put({
      kind: 'command-stdout',
      payload: 'TAP version 13\nok 1 - orders outbox dispatches once\n',
      truncated: false,
      retentionReason: 'required-by-completion-rule',
    });

    expect(first.digest).toBe(second.digest);
    expect(first.evidenceId).toBe(second.evidenceId);
    expect(first.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(first.bytes).toBe(
      Buffer.byteLength('TAP version 13\nok 1 - orders outbox dispatches once\n', 'utf8'),
    );
    expect(first.availability).toBe('retained');
    expect(first.sanitized).toBe(false);
  });

  it('reports an absent payload as not retained, as in a fresh clone', async () => {
    const reference = await store().put({
      kind: 'command-stdout',
      payload: 'bounded output',
      truncated: false,
      retentionReason: 'required-by-completion-rule',
    });
    await rm(paths.evidenceDir, { recursive: true, force: true });

    await expect(store().has(reference.digest)).resolves.toBe(false);
    await expect(store().read(reference.digest)).resolves.toBeNull();
    // The recorded reference is unchanged: history is never rewritten.
    expect(reference.availability).toBe('retained');
  });
});

describe('reviewed Project Profile', () => {
  const profileStore = () => new JsonProfileStore({ file: paths.profileFile });

  const profile = {
    schemaVersion: '0.1.0' as const,
    profileId: 'prof-0123456789ab',
    projectName: 'tiny-orders',
    mode: 'observe' as const,
    facts: [
      {
        factId: 'fact-0123456789ab',
        kind: 'test-command' as const,
        value: 'node --test',
        source: 'package.json#scripts.test',
        confidence: 1,
        method: 'deterministic' as const,
      },
    ],
    commands: {
      test: {
        argv: ['npm', 'run', '--silent', 'test'],
        timeoutMs: 120000,
        maxOutputBytes: 1048576,
        envAllowlist: ['PATH', 'HOME', 'LANG'],
      },
    },
    acceptedAt: '2026-07-22T09:00:00.000Z',
    acceptedBy: 'human:fabio',
    decisionId: 'dec-0123456789ab',
  };

  it('round-trips a reviewed profile as snake_case JSON', async () => {
    await profileStore().write(profile);
    const raw = JSON.parse(await readFile(paths.profileFile, 'utf8'));
    expect(raw).toMatchObject({
      schema_version: '0.1.0',
      project_name: 'tiny-orders',
      commands: { test: { max_output_bytes: 1048576 } },
    });
    await expect(profileStore().read()).resolves.toEqual(profile);
  });

  it('reports an absent profile rather than inventing one', async () => {
    await expect(profileStore().read()).resolves.toBeNull();
    await expect(profileStore().exists()).resolves.toBe(false);
  });

  it('refuses a profile edited into an invalid shape', async () => {
    await profileStore().write(profile);
    const raw = JSON.parse(await readFile(paths.profileFile, 'utf8'));
    delete raw.commands;
    await writeFile(paths.profileFile, JSON.stringify(raw), 'utf8');

    await expect(profileStore().read()).rejects.toThrow(UsageError);
  });

  /** The digest an acceptance records over a profile: the same recipe `profile.accepted` pins. */
  const acceptedDigest = (value: typeof profile) =>
    createHash('sha256')
      .update(canonicalJson(toRecord(value)))
      .digest('hex');

  /**
   * A profile large enough that a plain truncate-and-write leaves an observable
   * window. Every revision serializes to the same byte length, so the target's
   * size is a complete/incomplete oracle a reader can sample cheaply enough to
   * catch that window.
   */
  const largeProfile = (revision: number) => ({
    ...profile,
    projectName: `tiny-orders-${revision.toString().padStart(2, '0')}`,
    facts: Array.from({ length: 4000 }, (_, index) => ({
      factId: `fact-${index.toString(16).padStart(12, '0')}`,
      kind: 'test-command' as const,
      value: 'node --test',
      source: `package.json#scripts.test.${index.toString().padStart(4, '0')}.${'x'.repeat(40)}`,
      confidence: 1,
      method: 'deterministic' as const,
    })),
  });

  it('never lets a reader observe a partial or missing Project Profile during a rewrite', async () => {
    // Every command reads this file and checks it against the digest its
    // acceptance recorded. A reader that catches a rewrite mid-flight sees bytes
    // that were never accepted, and reports drift the user did not cause.
    const store = profileStore();
    await store.write(largeProfile(0));
    const completeSize = (await stat(paths.profileFile)).size;

    let sampling = true;
    let samples = 0;
    const sizesSeen = new Set<number>();
    let missing = 0;
    const reader = (async () => {
      while (sampling) {
        try {
          sizesSeen.add(statSync(paths.profileFile).size);
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code === 'ENOENT') missing += 1;
          else throw error;
        }
        samples += 1;
        await new Promise<void>((resolve) => setImmediate(resolve));
      }
    })();

    for (let revision = 1; revision <= 20; revision += 1) await store.write(largeProfile(revision));
    sampling = false;
    await reader;

    // The sampling has to have happened at all for its silence to mean anything.
    expect(samples).toBeGreaterThan(100);
    // A complete document is the only thing on that path, ever: the rewrite is a
    // whole-file replacement, so no reader sees a truncated or absent profile.
    expect([...sizesSeen].sort((a, b) => a - b)).toEqual([completeSize]);
    expect(missing).toBe(0);
    // And what a reader would have read at any of those moments still parses.
    JSON.parse(readFileSync(paths.profileFile, 'utf8'));
  }, 30000);

  it('leaves the previously accepted profile intact when its replacement cannot be written', async () => {
    // Running as root would bypass the permission this test relies on, and the
    // test would then prove nothing rather than fail honestly.
    if (process.getuid?.() === 0) return;

    const store = profileStore();
    await store.write(profile);
    const acceptedBytes = await readFile(paths.profileFile, 'utf8');
    const digestAtAcceptance = acceptedDigest(profile);

    const dir = dirname(paths.profileFile);
    const before = (await readdir(dir)).sort();
    const { mode } = await stat(dir);
    // The replacement is written beside its target and renamed over it, so
    // denying new files in that directory is a write that cannot complete.
    await chmod(dir, 0o555);
    try {
      await expect(
        store.write({ ...profile, projectName: 'replacement-that-fails' }),
      ).rejects.toThrow();

      const onDisk = await readFile(paths.profileFile, 'utf8');
      expect(onDisk).toBe(acceptedBytes);
      const reread = await profileStore().read();
      expect(reread).not.toBeNull();
      // The accepted bytes still match the digest their acceptance recorded, so
      // the drift refusal does not fire for a write the product itself abandoned.
      expect(acceptedDigest(reread as typeof profile)).toBe(digestAtAcceptance);
    } finally {
      await chmod(dir, mode);
    }

    // No temporary artifact was left behind beside the target.
    await expect(readdir(dir).then((entries) => entries.sort())).resolves.toEqual(before);
  });
});

describe('local diagnostic capture', () => {
  it('counts only unexpired spans for the Run being inspected', async () => {
    const store = new FileDiagnosticsStore({
      dir: paths.diagnosticsDir,
      clock: CLOCK,
      retentionMs: 60_000,
    });
    await store.record({
      name: 'continuity.run.start',
      trace_id: TRACE,
      span_id: '0123456789abcdef',
      started_at: '2026-07-22T08:59:30.000Z',
      ended_at: '2026-07-22T08:59:31.000Z',
      attributes: { 'continuity.run.id': 'run-0123456789ab' },
    });
    await store.record({
      name: 'continuity.run.start',
      trace_id: TRACE,
      span_id: '0123456789abcde0',
      started_at: '2026-07-22T08:00:00.000Z',
      ended_at: '2026-07-22T08:00:01.000Z',
      attributes: { 'continuity.run.id': 'run-0123456789ab' },
    });
    await store.record({
      name: 'continuity.run.start',
      trace_id: TRACE,
      span_id: '0123456789abcde1',
      started_at: '2026-07-22T08:59:30.000Z',
      ended_at: '2026-07-22T08:59:31.000Z',
      attributes: { 'continuity.run.id': 'run-ffffffffffff' },
    });

    await expect(store.summarize('run-0123456789ab')).resolves.toEqual({
      retainedSpanCount: 1,
      expiresAt: '2026-07-22T09:00:30.000Z',
    });
  });

  it('reports nothing retained when no capture happened', async () => {
    await mkdir(paths.diagnosticsDir, { recursive: true });
    const store = new FileDiagnosticsStore({ dir: paths.diagnosticsDir, clock: CLOCK });
    await expect(store.summarize('run-0123456789ab')).resolves.toEqual({
      retainedSpanCount: 0,
      expiresAt: null,
    });
  });
});

describe('workspace initialization', () => {
  /**
   * The bytes are frozen (ADR-0030 D-B). `.continuity/.gitignore` is written if
   * absent and never rewritten (increment 11), so every consumer that ever ran
   * `init --accept` carries this exact text — including Nestfolio, where it is
   * committed. C3 added a second lock and moved both into `.continuity/lock/`
   * precisely so that not one byte here had to move: the `lock` pattern matches
   * a file *or* a directory of that name.
   *
   * A change to this constant is a change to a file the product cannot rewrite,
   * so it must be a deliberate decision rather than a side effect. This test is
   * what makes it one.
   */
  it('keeps the ignore template byte-unchanged, because the product never rewrites it', () => {
    expect(CONTINUITY_GITIGNORE).toBe(
      '# Written by Continuity on `continuity init --accept`.\n' +
        '# Portable truth — the reviewed Project Profile and the accepted-event ledger —\n' +
        '# is committed. Everything below is local, rebuildable, or expiring.\n' +
        'evidence/\n' +
        'diagnostics/\n' +
        'lock\n',
    );
    // Both lock files live under the one pattern that was already there.
    const derived = continuityPaths('/anywhere');
    expect(derived.lockDir).toBe('/anywhere/.continuity/lock');
    expect(derived.lockFile.startsWith(`${derived.lockDir}/`)).toBe(true);
    expect(derived.runLockFile.startsWith(`${derived.lockDir}/`)).toBe(true);
  });

  it('writes an ignore file that keeps local material out of the consumer history', async () => {
    const content = await readFile(paths.gitignoreFile, 'utf8');
    const rules = content
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line !== '' && !line.startsWith('#'));

    expect(rules).toEqual(['evidence/', 'diagnostics/', 'lock']);
    // Portable truth is never ignored: the reviewed profile and the ledger are
    // what a consumer commits.
    expect(rules).not.toContain('profile.json');
    expect(rules.some((rule) => rule.includes('ledger'))).toBe(false);
  });

  it('reports that it wrote the ignore file when none existed', async () => {
    const fresh = await mkdtemp(join(tmpdir(), 'continuity-workspace-'));
    try {
      await expect(initializeWorkspace(continuityPaths(fresh))).resolves.toEqual({
        gitignore: 'written',
      });
    } finally {
      await rm(fresh, { recursive: true, force: true });
    }
  });

  it('keeps an existing ignore file byte-identical, whoever wrote it', async () => {
    const fresh = await mkdtemp(join(tmpdir(), 'continuity-workspace-'));
    try {
      const freshPaths = continuityPaths(fresh);
      await mkdir(freshPaths.continuityDir, { recursive: true });
      // Deliberately consumer-shaped bytes that do NOT ignore the product's
      // local categories: yielding means yielding, not merging.
      const consumerOwned = '# the consumer own ignore rules\nnothing-of-continuity/\n';
      await writeFile(freshPaths.gitignoreFile, consumerOwned, 'utf8');

      await expect(initializeWorkspace(freshPaths)).resolves.toEqual({ gitignore: 'kept' });
      await expect(readFile(freshPaths.gitignoreFile, 'utf8')).resolves.toBe(consumerOwned);
    } finally {
      await rm(fresh, { recursive: true, force: true });
    }
  });
});
