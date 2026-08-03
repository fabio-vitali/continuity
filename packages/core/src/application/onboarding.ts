import type {
  Decision,
  ProfileDiff,
  ProjectProfile,
  ProjectProfileProposal,
} from '@continuity/contracts/runtime';
import {
  canonicalJson,
  CURRENT_PROJECT_PROFILE_VERSION,
  toRecord,
} from '@continuity/contracts/runtime';

import { acceptProfile } from '../engine.js';
import { UsageError } from '../errors.js';
import { assertModeSupported } from '../policy.js';
import type { ProfileAcceptPorts, RecordReadPorts } from '../capabilities.js';
import type { ApplicationPorts, ProjectScanOptions, ReviewedCommandBounds } from '../ports.js';
import { boundScriptName, diffProfile, summarizeProfileDiff } from '../profile-diff.js';
import {
  assertDecisionReasonCode,
  humanReviewDecision,
  withWriteSession,
  type CommandEnvelope,
} from './context.js';
import { profileDigest, profileDriftError, requireAcceptedProfile } from './read-session.js';
import { resolveWorkerModels } from './worker-model.js';

/**
 * `continuity init` — scan and propose. It writes nothing: before acceptance
 * there is no `.continuity/` directory and therefore no ledger. The two-step
 * print/accept flow is the onboarding review.
 *
 * The same scan options reach `--accept`, so the preview is exactly the
 * proposal acceptance would record.
 */
export async function proposeProfile(
  ports: ApplicationPorts,
  options: ProjectScanOptions = {},
): Promise<ProjectProfileProposal> {
  const span = ports.telemetry.startSpan('continuity.init.scan');
  try {
    const proposal = await ports.scanner.scan(options);
    // A worker declaration's shape is the scanner's; whether the tier it names
    // is one this build ships is not, because the scanner has no catalog and
    // does not acquire one (ADR-0058 D-D). Judging it **here** rather than only
    // at acceptance is what keeps ADR-0026 D-D's rule intact: `init` and
    // `init --accept` see the identical proposal and refuse identically.
    await assertWorkerModelsResolve(ports, proposal.commands, 'so nothing was proposed');
    return proposal;
  } finally {
    span.end();
  }
}

/**
 * The catalog half of a worker declaration, applied wherever a Profile's
 * bindings are proposed or accepted (ADR-0058 D-D refusals 2, 3 and 5).
 *
 * It reads the catalog and throws the refusal by name. Nothing is resolved for
 * use here — the value a Run supplies is resolved once, in the Run plan — so
 * this is purely a gate.
 */
async function assertWorkerModelsResolve(
  ports: Pick<ApplicationPorts, 'definitions'>,
  commands: ProjectProfileProposal['commands'],
  consequence: string,
): Promise<void> {
  // Read the catalog only when something declares a model, so a project with no
  // worker binding resolves nothing and the ordinary path is unchanged.
  if (!Object.values(commands).some((spec) => spec.workerModel !== undefined)) return;
  const catalog = (await ports.definitions.loadModelCatalog()).definition;
  resolveWorkerModels(commands, catalog, consequence);
}

/**
 * The accepted bounds of every accepted binding, with an explicit review
 * layered over them per bound. A rescan compares like with like: the values a
 * human accepted are the comparison basis, and only what they typed this time
 * moves (ADR-0026 D-E).
 *
 * A binding the fresh scan no longer produces simply has no entry to apply —
 * the scanner refuses an unknown name, so the entry is dropped here rather
 * than turned into a refusal about a binding the human never mentioned.
 *
 * Exported because the self-hosting fact "a fresh deterministic scan proposes
 * no change to the accepted Project Profile" has to derive a rescan's inputs
 * the way a rescan derives them. It carried the accepted selections and not
 * the accepted bounds, so a binding reviewed at anything but the defaults made
 * the fact report a diff the real rescan does not propose (ADR-0056). One
 * derivation, applied by both, is the same rule ADR-0041 D-D applies to every
 * other authority this repository states once.
 */
export function carryAcceptedBounds(
  accepted: ProjectProfile,
  explicit: Readonly<Record<string, ReviewedCommandBounds>> | undefined,
): Record<string, ReviewedCommandBounds> {
  const carried: Record<string, ReviewedCommandBounds> = {};
  for (const [name, spec] of Object.entries(accepted.commands)) {
    carried[name] = {
      timeoutMs: spec.timeoutMs,
      maxOutputBytes: spec.maxOutputBytes,
      envAllowlist: [...spec.envAllowlist],
      // The worker declaration is carried in its **three parts** rather than as
      // the one object the contract stores it in, and that is what makes the
      // per-bound override work: a review naming a tier leaves the accepted
      // effort and reason alone, exactly as one naming a timeout leaves the
      // output cap alone (ADR-0026 D-E, extended in ADR-0058 D-E). A binding
      // that declared nothing carries nothing, so the ordinary case is
      // byte-identical to what it was.
      ...(spec.workerModel === undefined
        ? {}
        : {
            workerModelCatalogId: spec.workerModel.selection.catalogId,
            workerModelEffort: spec.workerModel.selection.effort,
            workerModelJustification: spec.workerModel.justification,
          }),
      ...(explicit?.[name] ?? {}),
    };
  }
  // A bound reviewed for a binding the acceptance does not carry — a name
  // arriving with its own `--bind-command` in the same invocation — passes
  // through untouched, and the scanner decides whether the name is real.
  for (const [name, bounds] of Object.entries(explicit ?? {})) {
    if (!(name in carried)) carried[name] = bounds;
  }
  return carried;
}

export interface ProfilePreview {
  /** The fresh proposal, or `null` when the rescan caught the scanner's refusal. */
  readonly proposal: ProjectProfileProposal | null;
  /** The rescan comparison; `null` on a first scan, where nothing exists to compare. */
  readonly diff: ProfileDiff | null;
  /** The script selection the scan applied, and where it came from. */
  readonly testScript: {
    readonly name: string;
    readonly source: 'explicit' | 'accepted-binding';
  } | null;
}

/**
 * What the rescan preview reads: the accepted record, and the deterministic
 * scanner. Narrowed (ADR-0049's discipline) because increment 32 gives the
 * preview a second caller — the Studio snapshot derives the pending Profile
 * proposal from it (ADR-0055 D-D clause 1) — and a preview is a reading, so
 * the type says it can be nothing else.
 */
export type ProfilePreviewPorts = RecordReadPorts &
  Pick<ApplicationPorts, 'definitions' | 'scanner' | 'telemetry'>;

/**
 * What the rescan half needs on its own: the deterministic scanner, and the
 * definitions the shipped Model Catalog is read from. The catalog joined it in
 * increment 35, because a rescan re-applies a binding's accepted worker
 * declaration and a declaration that no longer resolves is drift a person must
 * see (ADR-0058 D-D).
 */
export type ProfileRescanPorts = Pick<ApplicationPorts, 'definitions' | 'scanner'>;

/**
 * `continuity init`, rescan-aware: with no accepted profile this is the first
 * scan; with one, the same deterministic scanner re-runs and the fresh
 * proposal is compared to the accepted content. Either way it writes nothing.
 *
 * The rescan compares like with like: the accepted test selection is derived
 * from the accepted bound command and re-applied by default; an explicit
 * `--test-script` overrides it, and the diff then shows the binding move. A
 * scanner refusal — the accepted bound script is gone — is caught and
 * reported as the diff it is, never thrown: that mismatch IS the drift a
 * human must resolve.
 */
export async function previewProfile(
  ports: ProfilePreviewPorts,
  options: ProjectScanOptions = {},
): Promise<ProfilePreview> {
  const span = ports.telemetry.startSpan('continuity.init.scan');
  try {
    if ((await ports.profiles.read()) === null) {
      return {
        proposal: await ports.scanner.scan(options),
        diff: null,
        testScript:
          options.testScript === undefined
            ? null
            : { name: options.testScript, source: 'explicit' },
      };
    }

    // The comparison basis is the accepted profile, drift-checked: a
    // hand-edited file cannot decide what a rescan changed.
    const accepted = await requireAcceptedProfile(ports);
    return rescanPreview(ports, accepted, options);
  } finally {
    span.end();
  }
}

/**
 * The rescan half of {@link previewProfile}, against an accepted Profile the
 * caller has already resolved. Split out in increment 32 so the Studio
 * snapshot can derive the pending Profile proposal from the session's own
 * resolved Profile (ADR-0055 D-D clause 1) without a second replay — the
 * snapshot's one-replay property is an executed counter, not a convention.
 */
export async function rescanPreview(
  ports: ProfileRescanPorts,
  accepted: ProjectProfile,
  options: ProjectScanOptions = {},
): Promise<ProfilePreview> {
  const testScript =
    options.testScript === undefined
      ? ({ name: boundScriptName(accepted.commands.test), source: 'accepted-binding' } as const)
      : ({ name: options.testScript, source: 'explicit' } as const);
  // Every accepted binding is re-applied, so the rescan compares like with
  // like; an explicit --bind-command adds to them — one surface, no special
  // case at first acceptance or at rescan.
  const acceptedBinds = Object.keys(accepted.commands).filter((name) => name !== 'test');
  const bindCommands = [...new Set([...acceptedBinds, ...(options.bindCommands ?? [])])];
  // …and so are the accepted **bounds**, for exactly the same reason
  // (ADR-0026 D-E). The scanner mints its defaults on every scan, so without
  // this an unchanged rescan would propose reverting a reviewed 900 s
  // timeout to 120 s — invariant 8 inverted, the scanner silently rewriting
  // reviewed configuration. An explicit flag overrides, per binding and per
  // bound, and the diff then shows what moved.
  const commandBounds = carryAcceptedBounds(accepted, options.commandBounds);
  let proposal: ProjectProfileProposal;
  try {
    proposal = await ports.scanner.scan({
      testScript: testScript.name,
      ...(bindCommands.length === 0 ? {} : { bindCommands }),
      commandBounds,
    });
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    // Blame assignment: a refusal of what the human just typed is a usage
    // error; a refusal of what the accepted profile re-applied is the drift
    // the diff must report. A probe scan with only the explicit inputs tells
    // the two apart — it throws exactly when the explicit input is at fault.
    //
    // A reviewed bound is an explicit input too, and the probe must be able
    // to represent it: a bound naming a binding the acceptance already holds
    // needs that binding in the probe, or the probe would invent a "no such
    // binding" refusal the human is not responsible for.
    const explicitBounds = Object.keys(options.commandBounds ?? {});
    const probeBinds = [
      ...new Set([
        ...(options.bindCommands ?? []),
        ...explicitBounds.filter((name) => name !== 'test' && acceptedBinds.includes(name)),
      ]),
    ];
    if (options.testScript !== undefined || probeBinds.length > 0 || explicitBounds.length > 0) {
      await ports.scanner.scan({
        ...(options.testScript === undefined ? {} : { testScript: options.testScript }),
        ...(probeBinds.length === 0 ? {} : { bindCommands: probeBinds }),
        ...(options.commandBounds === undefined ? {} : { commandBounds: options.commandBounds }),
      });
    }
    return {
      proposal: null,
      diff: diffProfile({ accepted, proposal: null, scanRefusal: error.message }),
      testScript,
    };
  }

  // The catalog half, judged after the scan and with its own blame rule
  // (ADR-0058 D-D). The scanner has no catalog, so its probe cannot tell these
  // two apart: a tier the human named **this time** is their error and is
  // thrown, exactly as a bad timeout is; a tier the accepted Profile carried
  // forward is drift, and drift is reported as the diff a person must resolve
  // rather than as a refusal that hides the state they need to see.
  try {
    await assertWorkerModelsResolve(ports, proposal.commands, 'so nothing was proposed');
  } catch (error) {
    if (!(error instanceof UsageError) || reviewsAWorkerModel(options.commandBounds)) throw error;
    return {
      proposal: null,
      diff: diffProfile({ accepted, proposal: null, scanRefusal: error.message }),
      testScript,
    };
  }
  return { proposal, diff: diffProfile({ accepted, proposal }), testScript };
}

/** Whether this review typed any part of a worker declaration. */
function reviewsAWorkerModel(
  bounds: Readonly<Record<string, ReviewedCommandBounds>> | undefined,
): boolean {
  return Object.values(bounds ?? {}).some(
    (reviewed) =>
      reviewed.workerModelCatalogId !== undefined ||
      reviewed.workerModelEffort !== undefined ||
      reviewed.workerModelJustification !== undefined,
  );
}

export interface AcceptProfileResult {
  readonly profile: ProjectProfile;
  readonly decision: Decision;
  readonly digest: string;
  /** True when nothing was written: the rescan proposed no change. */
  readonly alreadyAccepted: boolean;
  /** Present when this acceptance recorded a new version superseding the named profile. */
  readonly supersededProfileId?: string;
}

/**
 * `continuity init --accept` — the first acceptance, and every acceptance
 * after it. Both reuse the `profile-change` Decision kind: a first acceptance
 * and a later accepted diff are the same kind of authority over the same
 * target. A later acceptance is a new profile version whose event supersedes
 * the previous one by id — never a rewrite — and an unchanged rescan is the
 * honest no-op, decided by content.
 */
export async function acceptProfileProposal(
  ports: ProfileAcceptPorts,
  envelope: CommandEnvelope,
  input: {
    readonly proposal: ProjectProfileProposal;
    readonly reasonCode: string;
    /**
     * The script the human selected, when they selected one. It changes nothing
     * about what is persisted except the Decision's own summary: a review that
     * happened is visible in product truth, not only in configuration.
     */
    readonly testScript?: string;
    /**
     * Additional bound commands the human selected with `--bind-command`, for
     * the Decision summary only — the bindings themselves arrive through the
     * proposal, exactly like the test selection.
     */
    readonly bindCommands?: readonly string[];
    /**
     * The bounds the human reviewed for a binding, for the Decision summary
     * only — the values themselves arrive through the proposal, exactly like
     * the test selection and the bindings.
     */
    readonly commandBounds?: Readonly<Record<string, ReviewedCommandBounds>>;
  },
): Promise<AcceptProfileResult> {
  const reasonCode = assertDecisionReasonCode(input.reasonCode);
  assertModeSupported(input.proposal.mode);
  // The second of the two places a worker declaration is judged against the
  // catalog (ADR-0058 D-D). Accepting is when a declaration becomes authority,
  // and the third place is where a Run resolves its bindings — the same pattern
  // the `worker_ref` refusals use, and for the same reason: a later build's
  // catalog may have moved underneath what a Profile still names.
  await assertWorkerModelsResolve(ports, input.proposal.commands, 'so nothing was accepted');

  return withWriteSession(ports, envelope, 'continuity.init.accept', undefined, async (session) => {
    const existing = session.state.profile;
    let supersedes: { readonly previousId: string; readonly changes: string } | undefined;
    if (existing) {
      const current = await ports.profiles.read();
      if (!current) {
        throw new UsageError(
          'The ledger records an accepted Project Profile, but .continuity/profile.json is ' +
            'missing. Restore the accepted file from version control before accepting anything.',
        );
      }
      // The comparison basis must itself be the accepted content: a hand-edited
      // file cannot decide whether a rescan changed anything.
      if (profileDigest(ports, current) !== existing.digest) {
        throw profileDriftError(existing.acceptedAt);
      }
      // The fork between "honest no-op" and "new version" is decided by
      // content, through the same pure diff the rescan renders — never by the
      // mere existence of a profile.
      const diff = diffProfile({ accepted: current, proposal: input.proposal });
      if (!diff.changed) {
        const decision = session.state.decisions.get(existing.decisionId);
        if (decision) {
          return { profile: current, decision, digest: existing.digest, alreadyAccepted: true };
        }
      }
      supersedes = { previousId: existing.profileId, changes: summarizeProfileDiff(diff) };
    }

    const profileId = ports.ids.next('profile');
    const decisionId = ports.ids.next('decision');
    const at = session.context.at;

    const profile: ProjectProfile = {
      schemaVersion: CURRENT_PROJECT_PROFILE_VERSION,
      profileId,
      projectName: input.proposal.projectName,
      mode: input.proposal.mode,
      facts: input.proposal.facts,
      commands: input.proposal.commands,
      acceptedAt: at,
      acceptedBy: envelope.actor,
      decisionId,
    };
    const digest = ports.digest.sha256(canonicalJson(toRecord(profile)));

    const decision = humanReviewDecision({
      decisionId,
      at,
      actor: envelope.actor,
      reasonCode,
      kind: 'profile-change',
      target: { type: 'project-profile', id: profileId },
      scope: ['project-profile'],
      // A supersession summary names what changed — the diff in words — so
      // product truth records what the review accepted, not merely that bytes
      // moved.
      summary:
        (supersedes
          ? `Accept a rescanned Project Profile for ${profile.projectName} in ${profile.mode} ` +
            `mode, superseding ${supersedes.previousId}. Changes: ${supersedes.changes}.`
          : `Accept the proposed Project Profile for ${profile.projectName} in ` +
            `${profile.mode} mode.`) +
        (input.testScript
          ? ` The reviewed test command is the declared "${input.testScript}" script: ` +
            `${profile.commands.test.argv.join(' ')}.`
          : '') +
        (input.bindCommands ?? [])
          .map((name) => {
            const spec = profile.commands[name];
            return spec
              ? ` The reviewed additional bound command "${name}": ${spec.argv.join(' ')}.`
              : '';
          })
          .join('') +
        // The bounds a Decision approves are the bounds that run, so the
        // Decision says them in words (ADR-0026 D-D). Only what the human
        // reviewed this time is named: a summary restating every default
        // would bury the one line that matters.
        Object.keys(input.commandBounds ?? {})
          .sort()
          .map((name) => {
            const spec = profile.commands[name];
            const reviewed = input.commandBounds?.[name];
            if (!spec || !reviewed) return '';
            const parts = [
              reviewed.timeoutMs === undefined ? '' : `timeout ${spec.timeoutMs} ms`,
              reviewed.maxOutputBytes === undefined
                ? ''
                : `output limit ${spec.maxOutputBytes} bytes`,
              reviewed.envAllowlist === undefined
                ? ''
                : `environment handed over: ${spec.envAllowlist.join(', ')}`,
              // The fourth reviewed bound, named for the same reason as the
              // three above: a Decision records what a review approved, not
              // merely that bytes moved. Without it a review that re-affirmed an
              // already-accepted tier recorded a Decision saying nothing about
              // it — no diff, because nothing moved, and no reviewed clause
              // either. Wording rule 19 governs the phrasing: requested.
              reviewed.workerModelCatalogId === undefined &&
              reviewed.workerModelEffort === undefined &&
              reviewed.workerModelJustification === undefined
                ? ''
                : spec.workerModel === undefined
                  ? ''
                  : `worker model requested ${spec.workerModel.selection.catalogId} at ` +
                    `${spec.workerModel.selection.effort} effort, because: ` +
                    spec.workerModel.justification,
            ].filter(Boolean);
            return parts.length === 0
              ? ''
              : ` The reviewed bounds for "${name}": ${parts.join('; ')}.`;
          })
          .join(''),
    });

    // Product truth is persisted before the reviewed configuration it authorises:
    // a profile on disk with no accepted Decision behind it would be exactly the
    // silent configuration change invariant 8 forbids. The same ordering holds
    // for a rescan acceptance: the superseding Decision and event land first,
    // and only then is the file rewritten.
    await session.apply(
      acceptProfile(session.state, session.context, {
        profileId,
        projectName: profile.projectName,
        mode: profile.mode,
        profileDigest: digest,
        // The acceptance carries what it accepted, so the artifact is
        // reconstructible from the record rather than merely detectable
        // against it (ADR-0024 D-F).
        profile,
        decision,
        ...(supersedes === undefined ? {} : { supersedesProfileId: supersedes.previousId }),
      }),
    );
    await ports.profiles.write(profile);

    session.span.setAttributes({ 'continuity.decision.id': decisionId });
    return {
      profile,
      decision,
      digest,
      alreadyAccepted: false,
      ...(supersedes === undefined ? {} : { supersededProfileId: supersedes.previousId }),
    };
  });
}
