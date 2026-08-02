#!/usr/bin/env node
// The opt-in real-tracker poll (increment 20, ADR-0028 D-L).
//
// It drives the exact machinery consumer-test scenario n asserts and demo
// scenario P narrates — `continuity poll`, through the packed binary — against
// a REAL GitHub repository, once.
//
// **No consumer repository is involved at all.** Not Nestfolio, not this one.
// What is under test is the adapter against the real provider, so the runner
// creates a fresh temporary project, `git init`s it, onboards it with
// `continuity init --accept`, polls, prints, and destroys the whole thing. The
// record it produces evaporates with the project it was made in, deliberately:
// nothing here is evidence anybody keeps.
//
// **Nothing is written to GitHub.** One bounded authenticated `GET`. No issue,
// comment, label, or any other artifact is created — that is publishing, and
// publishing is always the owner's to request.
//
// It is NEVER part of `verify`, `test`, `test:consumer`, `test:real-consumer`,
// or `demo`, and it is **not covered by the arc proof** — state that limit
// rather than implying otherwise. It is also far thinner than the delegated-run
// runner: one command, no Procedure, no Run, no consumer.
//
// It is gated exactly as the live test and the real-consumer runner are gated:
// it refuses loudly unless CONTINUITY_REAL_TRACKER=1 is set and
// CONTINUITY_REAL_TRACKER_CONTAINER names an `<owner>/<repo>`. The container is
// named by the operator at the moment of use; **no default exists and no
// container is encoded in any file here** — boundary guard 1's rule, applied to
// a tracker.
//
// The credential is read the way the product reads it: from
// CONTINUITY_GITHUB_TOKEN, or GITHUB_TOKEN, in the environment, at the moment
// of use. This runner never prints one, never writes one anywhere, and never
// asks for one to be pasted.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { installSidecar, mustRun, packArtifact, run } from '../harness/consumer-harness.mjs';
// The runner's exit-code contract lives in one module (ADR-0020 D-C). This
// script redefined `EXIT_MACHINERY` rather than importing it, so the two could
// have drifted with nothing to notice (ADR-0041).
import { EXIT_MACHINERY } from './exit-codes.mjs';

const say = (line = '') => console.log(line);

function wrap(text, indent = '  ') {
  const words = text.split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (current.length + word.length + 1 > 74) {
      lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);
  return lines.map((line) => `${indent}${line}`).join('\n');
}

// ------------------------------------------------------------- the gate --

const acknowledged = process.env['CONTINUITY_REAL_TRACKER'] === '1';
const container = process.env['CONTINUITY_REAL_TRACKER_CONTAINER'];

if (!acknowledged) {
  console.error(
    'pnpm poll:real-tracker makes one bounded authenticated read of a real GitHub ' +
      'repository’s open issues, and runs only when CONTINUITY_REAL_TRACKER=1 is set. It ' +
      'never silently skips: set it to run this, or do not invoke it. It writes nothing to ' +
      'GitHub and invokes no model, but it is a deliberate act against a real service, so it ' +
      'is opt-in exactly as the live test is.',
  );
  process.exit(EXIT_MACHINERY);
}
if (container === undefined || container.length === 0) {
  console.error(
    'CONTINUITY_REAL_TRACKER_CONTAINER is not set. This runner takes the container from the ' +
      'environment only — nothing in this repository encodes a tracker container — so name it ' +
      'at the moment of use, e.g. CONTINUITY_REAL_TRACKER_CONTAINER=owner/repo. It refuses ' +
      'loudly rather than skipping.',
  );
  process.exit(EXIT_MACHINERY);
}
if (!process.env['CONTINUITY_GITHUB_TOKEN'] && !process.env['GITHUB_TOKEN']) {
  console.error(
    'No credential is in the environment. This runner hands the product exactly what the ' +
      'product reads — CONTINUITY_GITHUB_TOKEN, or GITHUB_TOKEN — at the moment of use, and ' +
      'stores none of it. The command needs read access to issues on the one container being ' +
      'polled and nothing else. It refuses loudly rather than skipping.',
  );
  process.exit(EXIT_MACHINERY);
}

// -------------------------------------------------------------- the act --

say('Continuity — one real poll of a real tracker (opt-in, ADR-0028 D-L)');
say();
say(
  wrap(
    'A fresh temporary project this runner creates and destroys. No consumer repository is ' +
      'involved: what is under test is the adapter against the real provider, not a consumer. ' +
      'The record evaporates with the project.',
  ),
);
say();

const project = mkdtempSync(join(tmpdir(), 'continuity-real-tracker-'));
const { tarball, packDir } = packArtifact();
const sidecar = installSidecar(tarball);
const cli = (args, options = {}) => sidecar.cliFor(project)(args, options);

let exitCode = 0;
try {
  // The smallest project the product will onboard: a manifest with a declared
  // test script, and a git repository.
  writeFileSync(
    join(project, 'package.json'),
    `${JSON.stringify(
      { name: 'real-tracker-poll', private: true, scripts: { test: 'node --test' } },
      null,
      2,
    )}\n`,
    'utf8',
  );
  mustRun('git', ['init', '--quiet', '--initial-branch=main'], { cwd: project });
  mustRun('git', ['config', 'user.email', 'operator@example.invalid'], { cwd: project });
  mustRun('git', ['config', 'user.name', 'Operator'], { cwd: project });

  const onboarded = cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
  if (onboarded.status !== 0) {
    console.error(`onboarding the temporary project failed:\n${onboarded.stderr}`);
    process.exit(EXIT_MACHINERY);
  }

  say(`── The poll: continuity poll ${container}`);
  say();
  const started = Date.now();
  const polled = cli(['poll', container]);
  const elapsed = Date.now() - started;
  say(polled.stdout.trimEnd() || '(no output)');
  if (polled.stderr.trim()) {
    say();
    say('── stderr');
    say(polled.stderr.trimEnd());
  }
  say();
  say(`── exit ${polled.status}, ${(elapsed / 1000).toFixed(1)} s`);

  const structured = cli(['poll', container, '--format', 'json']);
  if (structured.status === 0) {
    const parsed = JSON.parse(structured.stdout);
    say();
    say('── what it proves, and nothing more');
    say(
      wrap(
        `Authentication against the real provider: the read of ${parsed.container} at ` +
          `${parsed.host} succeeded, so the credential in the environment was accepted and ` +
          'the operator can see that container.',
      ),
    );
    say(
      wrap(
        `The one bounded page held ${parsed.items_read} ` +
          `${parsed.items_read === 1 ? 'item' : 'items'}: ${parsed.issues.length} ` +
          `${parsed.issues.length === 1 ? 'issue' : 'issues'} and ` +
          `${parsed.pull_requests_skipped} pull ${parsed.pull_requests_skipped === 1 ? 'request' : 'requests'}` +
          `, filtered out on the real path. More pages exist: ${parsed.more_pages_exist}.`,
      ),
    );
    if (parsed.issues.length > 0) {
      say(wrap('The immutable ids, as the provider reports them:'));
      for (const issue of parsed.issues) {
        say(`    #${issue.display_key} — ${issue.item_id} — ${issue.outcome}`);
      }
    } else {
      say(
        wrap(
          'Zero open issues: a complete, successful observation of nothing, distinguished in ' +
            'words from a failure. That is a real branch, and it is a thin one — it proves ' +
            'authentication and the empty-result path, and nothing about reading an actual ' +
            'issue.',
        ),
      );
    }
    const ledger = readFileSync(join(project, '.continuity', 'ledger', 'events.jsonl'), 'utf8');
    const types = ledger
      .split('\n')
      .filter(Boolean)
      .slice(1)
      .flatMap((line) => JSON.parse(line))
      .map((event) => event.type)
      .filter((type) => type.startsWith('signal.'));
    say(
      wrap(
        `The ledger of the temporary project recorded: ${types.length === 0 ? 'no signal events' : types.join(', ')}. ` +
          'It evaporates with the project.',
      ),
    );
  } else {
    say();
    say('── the second poll (structured) did not succeed');
    say(structured.stderr.trimEnd());
  }

  exitCode = polled.status === 0 ? 0 : EXIT_MACHINERY;

  say();
  say(
    wrap(
      'Nothing was written to GitHub: one bounded authenticated GET, and no issue, comment, ' +
        'label, or any other artifact was created. This script is not covered by the arc ' +
        'proof, unlike the delegated-run runner — it is one command against one provider and ' +
        'one container, and the same command against a fixture is proven in the chain by ' +
        'consumer scenario n.',
    ),
  );
} finally {
  sidecar.dispose();
  rmSync(packDir, { recursive: true, force: true });
  rmSync(project, { recursive: true, force: true });
}

process.exit(exitCode);
