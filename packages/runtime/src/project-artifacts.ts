import type { CaseProposal, CaseProposalJson } from '@continuity/contracts/runtime';
import { assertRecord, toDomain } from '@continuity/contracts/runtime';
import {
  assertAcceptableBrief,
  UsageError,
  type CommittedBriefArtifact,
  type CommittedCaseProposalArtifact,
  type CommittedProcedureArtifact,
  type CommittedSignalEnvelopeArtifact,
  type ProjectArtifactSourcePort,
} from '@continuity/core';

import { assertAcceptableProjectProcedure } from './project-definitions.js';
import { briefIdentityFromFilename } from './project-briefs.js';
import type { OfficialDefinitionSource } from './definitions.js';

/**
 * The committed artefacts a person has put in the project's own tree
 * (ADR-0055 D-D clause 1): the readings behind the record's proposals.
 *
 * **Listing grants nothing.** A file in `.continuity/procedures/`, `briefs/`
 * or `cases/` has no authority by presence — exactly the rule the loaders
 * state — and this source only reports what is there, so that the record can
 * propose the acceptance or opening a person may then perform.
 *
 * **A file the acceptance would refuse on sight is not listed.** A proposal to
 * perform an act that must refuse is not a proposal; the acceptance path names
 * every refusal reason for whoever offers such a file deliberately, and this
 * listing does not repeat those messages. Names come from the directory
 * listing, never from any request, and each is joined to its own directory by
 * the callbacks the composition root injected — no other joining exists.
 */
export interface ProjectArtifactSourceOptions {
  /** The product's own definitions, for the catalog a Procedure validates against. */
  readonly official: OfficialDefinitionSource;
  readonly sha256: (input: string) => string;
  readonly listProcedureFiles: () => Promise<readonly string[]>;
  readonly readProcedureFile: (name: string) => Promise<string | null>;
  readonly listBriefFiles: () => Promise<readonly string[]>;
  readonly readBriefFile: (name: string) => Promise<string | null>;
  readonly listCaseProposalFiles: () => Promise<readonly string[]>;
  readonly readCaseProposalFile: (name: string) => Promise<string | null>;
  readonly listSignalEnvelopeFiles: () => Promise<readonly string[]>;
  readonly readSignalEnvelopeFile: (name: string) => Promise<string | null>;
}

const PROCEDURE_FILENAME = /^(?<id>.+)\.(?<version>\d+\.\d+\.\d+)\.procedure\.json$/;
const CASE_PROPOSAL_FILENAME = /\.case\.json$/;
const SIGNAL_ENVELOPE_FILENAME = /\.signal\.json$/;

/** The CloudEvents fields a listing surfaces whole, after schema validation. */
interface SignalEnvelopeShape {
  readonly source: string;
  readonly type: string;
  readonly subject: string;
  readonly data: {
    readonly summary: string;
    readonly fingerprint: string;
  };
}

export class ProjectArtifactSource implements ProjectArtifactSourcePort {
  readonly #options: ProjectArtifactSourceOptions;

  constructor(options: ProjectArtifactSourceOptions) {
    this.#options = options;
  }

  async listProcedures(): Promise<readonly CommittedProcedureArtifact[]> {
    const names = (await this.#options.listProcedureFiles()).filter((name) =>
      PROCEDURE_FILENAME.test(name),
    );
    const catalog = (await this.#options.official.loadModelCatalog()).definition;
    const artifacts: CommittedProcedureArtifact[] = [];
    for (const name of names) {
      const raw = await this.#options.readProcedureFile(name);
      if (raw === null) continue;
      let document: unknown;
      try {
        document = JSON.parse(raw);
      } catch {
        continue;
      }
      let validated: ReturnType<typeof assertAcceptableProjectProcedure>;
      try {
        validated = assertAcceptableProjectProcedure(document, catalog, this.#options.sha256);
      } catch (error) {
        if (error instanceof UsageError) continue;
        throw error;
      }
      const match = PROCEDURE_FILENAME.exec(name);
      // The file names itself: a definition whose contents disagree with its
      // filename cannot be accepted from where it sits, so it proposes nothing.
      if (
        match?.groups?.['id'] !== validated.definition.procedureId ||
        match.groups['version'] !== validated.definition.version
      ) {
        continue;
      }
      artifacts.push({
        definition: validated.definition,
        document,
        digest: validated.digest,
        location: `.continuity/procedures/${name}`,
      });
    }
    return artifacts;
  }

  async listBriefs(): Promise<readonly CommittedBriefArtifact[]> {
    const names = await this.#options.listBriefFiles();
    const artifacts: CommittedBriefArtifact[] = [];
    for (const name of names) {
      const identity = briefIdentityFromFilename(name);
      if (identity === null) continue;
      const location = `.continuity/briefs/${name}`;
      const text = await this.#options.readBriefFile(name);
      if (text === null) continue;
      try {
        assertAcceptableBrief(text, location);
      } catch (error) {
        if (error instanceof UsageError) continue;
        throw error;
      }
      artifacts.push({
        briefId: identity.briefId,
        version: identity.version,
        text,
        digest: this.#options.sha256(text),
        bytes: Buffer.byteLength(text, 'utf8'),
        location,
      });
    }
    return artifacts;
  }

  async listCaseProposals(): Promise<readonly CommittedCaseProposalArtifact[]> {
    const names = (await this.#options.listCaseProposalFiles()).filter((name) =>
      CASE_PROPOSAL_FILENAME.test(name),
    );
    const artifacts: CommittedCaseProposalArtifact[] = [];
    for (const name of names) {
      const raw = await this.#options.readCaseProposalFile(name);
      if (raw === null) continue;
      let document: unknown;
      try {
        document = JSON.parse(raw);
      } catch {
        continue;
      }
      let record: CaseProposalJson;
      try {
        record = assertRecord<CaseProposalJson>('case-proposal.schema.json', document);
      } catch {
        continue;
      }
      artifacts.push({
        proposal: toDomain<CaseProposal>(record),
        document,
        digest: this.#options.sha256(raw),
        location: `.continuity/cases/${name}`,
      });
    }
    return artifacts;
  }

  /**
   * The committed Signal envelopes under `.continuity/signals/` (ADR-0056
   * D-B): person-authored asks in the exact shape `continuity signal submit
   * <file>` reads. An envelope that fails schema validation is not listed —
   * the ingress would refuse it, and a proposal to perform an act that must
   * refuse is not a proposal. Whether its fingerprint is already captured is
   * the record's question, answered by the derivation over a replayed ledger.
   */
  async listSignalEnvelopes(): Promise<readonly CommittedSignalEnvelopeArtifact[]> {
    const names = (await this.#options.listSignalEnvelopeFiles()).filter((name) =>
      SIGNAL_ENVELOPE_FILENAME.test(name),
    );
    const artifacts: CommittedSignalEnvelopeArtifact[] = [];
    for (const name of names) {
      const raw = await this.#options.readSignalEnvelopeFile(name);
      if (raw === null) continue;
      let document: unknown;
      try {
        document = JSON.parse(raw);
      } catch {
        continue;
      }
      let envelope: SignalEnvelopeShape;
      try {
        envelope = assertRecord<SignalEnvelopeShape>('signal.schema.json', document);
      } catch {
        continue;
      }
      artifacts.push({
        document,
        summary: envelope.data.summary,
        source: envelope.source,
        subject: envelope.subject,
        type: envelope.type,
        fingerprint: envelope.data.fingerprint,
        digest: this.#options.sha256(raw),
        location: `.continuity/signals/${name}`,
      });
    }
    return artifacts;
  }
}
