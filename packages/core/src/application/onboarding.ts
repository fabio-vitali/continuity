import type {
  Decision,
  ProjectProfile,
  ProjectProfileProposal,
} from '@continuity/contracts/runtime';
import { canonicalJson, toRecord } from '@continuity/contracts/runtime';

import { acceptProfile } from '../engine.js';
import { UsageError } from '../errors.js';
import { assertModeSupported } from '../policy.js';
import type { ApplicationPorts, ProjectScanOptions } from '../ports.js';
import { diffProfile } from '../profile-diff.js';
import {
  assertDecisionReasonCode,
  profileDigest,
  profileDriftError,
  withWriteSession,
  type CommandEnvelope,
} from './context.js';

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
    return await ports.scanner.scan(options);
  } finally {
    span.end();
  }
}

export interface AcceptProfileResult {
  readonly profile: ProjectProfile;
  readonly decision: Decision;
  readonly digest: string;
  readonly alreadyAccepted: boolean;
}

/**
 * `continuity init --accept` — the first acceptance. It reuses the existing
 * `profile-change` Decision kind: a first acceptance and a later accepted diff
 * are the same kind of authority over the same target, so no Decision kind is
 * introduced here.
 */
export async function acceptProfileProposal(
  ports: ApplicationPorts,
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
  },
): Promise<AcceptProfileResult> {
  const reasonCode = assertDecisionReasonCode(input.reasonCode);
  assertModeSupported(input.proposal.mode);

  return withWriteSession(ports, envelope, 'continuity.init.accept', undefined, async (session) => {
    const existing = session.state.profile;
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
    }

    const profileId = ports.ids.next('profile');
    const decisionId = ports.ids.next('decision');
    const at = session.context.at;

    const profile: ProjectProfile = {
      schemaVersion: '0.1.0',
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

    const decision: Decision = {
      decisionId,
      kind: 'profile-change',
      status: 'approved',
      target: { type: 'project-profile', id: profileId },
      basis: { id: 'human-review', version: '1.0.0' },
      scope: ['project-profile'],
      requestedBy: envelope.actor,
      requestedAt: at,
      actor: envelope.actor,
      decidedAt: at,
      summary:
        `Accept the proposed Project Profile for ${profile.projectName} in ${profile.mode} mode.` +
        (input.testScript
          ? ` The reviewed test command is the declared "${input.testScript}" script: ` +
            `${profile.commands.test.argv.join(' ')}.`
          : ''),
      reasonCode,
    };

    // Product truth is persisted before the reviewed configuration it authorises:
    // a profile on disk with no accepted Decision behind it would be exactly the
    // silent configuration change invariant 8 forbids.
    await session.apply(
      acceptProfile(session.state, session.context, {
        profileId,
        projectName: profile.projectName,
        mode: profile.mode,
        profileDigest: digest,
        decision,
      }),
    );
    await ports.profiles.write(profile);

    session.span.setAttributes({ 'continuity.decision.id': decisionId });
    return { profile, decision, digest, alreadyAccepted: false };
  });
}
