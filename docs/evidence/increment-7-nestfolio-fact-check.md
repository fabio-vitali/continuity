# Increment 7, checkpoint 1 — read-only fact-check against the real Nestfolio

This is recorded evidence, not a product change. It captures exactly what the
deterministic scanner proposes from Nestfolio's **real** `package.json`, so
ADR-0015 can quote a real outcome rather than an assumed one, and so the reader
can see that Continuity **discovers and proposes what a project declares — it
never invents**.

## What was run, and what was never touched

Nestfolio (`~/WebstormProjects/nestfolio`) is a read-only evidence repository
(operating contract, "Consumer and evidence boundaries"). It was **never
modified and its tests were never run.** The scanner reads only a project's
_declaration_ — `package.json`, a lockfile, `.node-version`, `tsconfig.json`, and
the presence of `.git` — never its source tree, so the fact-check ran against a
**throwaway copy of exactly those declaration files**, assembled in a scratch
directory:

```
cp  ~/WebstormProjects/nestfolio/package.json    <throwaway>/package.json
cp  ~/WebstormProjects/nestfolio/pnpm-lock.yaml   <throwaway>/pnpm-lock.yaml
cp  ~/WebstormProjects/nestfolio/.node-version    <throwaway>/.node-version
git -C <throwaway> init
```

`git status --short` on the real `~/WebstormProjects/nestfolio` after the whole
exercise reported **nothing** — the real directory was untouched throughout.
`continuity init` was run only in its **non-writing** form (no `--accept`), so no
`.continuity/` was created even in the throwaway.

Nestfolio's real declaration, for reference: `scripts.test` is
`nx run-many -t test` and `scripts.test:continuity-level1` is
`node --test tests/continuity-level-1.test.mjs`; the remaining scripts are
`build`, `lint`, `deploy`, `destroy`, `cf-smoke`, `check:typed-fixtures`,
`prepare`, and its home-grown `continuity:*` family — **none of them
test-prefixed, all of them ignored by the scanner.**

## Outcome 1 — the default proposal (no selection)

`continuity init --project <throwaway>` proposed, and wrote nothing:

```
Proposed Project Profile for @nestfolio/source (mode: observe)

Observed facts:
  module-system    commonjs             from package.json#type (absent, Node default)  confidence 0.8
  node-version     24                   from .node-version                             confidence 1
  package-manager  pnpm                 from package.json#packageManager               confidence 1
  project-name     @nestfolio/source    from package.json#name                         confidence 1
  test-command     nx run-many -t test  from package.json#scripts.test                 confidence 1
  version-control  git                  from .git                                      confidence 1

Declared test command: pnpm run --silent test
```

**Exactly one bound command** (`test` → `pnpm run --silent test`), from
`scripts.test`. Every non-test script — `build`, `lint`, `deploy`, `cf-smoke`,
and the rest — was ignored, not bound and not even reported as a fact. This is
ADR-0014 D9 confirmed against a real declaration: `lint` / `build` / `typecheck`
are facts, not commands, and the scanner binds a single test command.

## Outcome 2 — the human selects the second test-prefixed candidate

`continuity init --project <throwaway> --test-script test:continuity-level1`
proposed, and wrote nothing:

```
  test-command     nx run-many -t test                            from package.json#scripts.test                    confidence 1
  test-command     node --test tests/continuity-level-1.test.mjs  from package.json#scripts.test:continuity-level1  confidence 1
  ...
Declared test command: pnpm run --silent test:continuity-level1
  selected from package.json#scripts.test:continuity-level1, reviewed by you rather than detected
```

The declared `scripts.test` fact **stays** — it remains a true observation — and
the reviewed selection is added as a second `test-command` fact with its own true
source. The bound command becomes the selected one. Still **one** bound command:
the second `test-command` entry is a fact about what the project declares, not a
second binding.

## Outcome 3 — the scanner refuses to invent

`continuity init --project <throwaway> --test-script test:does-not-exist` exited
non-zero (exit 2) and refused:

```
package.json declares no `scripts.test:does-not-exist`. Continuity selects among
the scripts the project already declares; it does not invent one. Declared
scripts: build, cf-smoke, check:typed-fixtures, continuity:activate, ...,
test, test:continuity-level1.
```

## Conclusion

The scanner met Nestfolio's real declaration without refusing or mis-proposing.
It proposed one coherent bound command, surfaced the second test candidate only
when a human selected it, and refused an undeclared script rather than inventing
one. **No stop-and-ask condition was triggered** (the checkpoint-1 conditions
were: a refusal or incoherent proposal, or a genuine need for a second bound
command). The one-command limit and the deferral of the command widening and the
exit-code Check (ADR-0014 D8/D9) hold against a real-world declaration; nothing
in Nestfolio's `package.json` forces a second bound command at onboarding.
