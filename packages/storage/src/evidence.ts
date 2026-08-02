import { createHash } from 'node:crypto';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { EvidenceReference } from '@continuity/contracts/runtime';
import type { DigestPort, EvidencePutRequest, EvidenceStorePort } from '@continuity/core';

export class Sha256Digest implements DigestPort {
  sha256(input: string): string {
    return `sha256:${createHash('sha256').update(input, 'utf8').digest('hex')}`;
  }
}

/**
 * Content-addressed Proof. The ledger records the digest, the byte count, the
 * truncation and sanitization flags, the availability, and an explicit
 * retention reason — never the payload.
 *
 * Payloads live under `.continuity/evidence/`, which is git-ignored. In a fresh
 * clone they are simply absent: `inspect` reports `not-retained` and the
 * historical Check result stands unchanged. A missing optional payload is
 * visible; it never rewrites history.
 */
export class ContentAddressedEvidenceStore implements EvidenceStorePort {
  readonly #dir: string;
  readonly #digest: DigestPort;

  constructor(options: { readonly dir: string; readonly digest: DigestPort }) {
    this.#dir = options.dir;
    this.#digest = options.digest;
  }

  async put(request: EvidencePutRequest): Promise<EvidenceReference> {
    const digest = this.#digest.sha256(request.payload);
    const hex = digest.slice('sha256:'.length);
    const path = join(this.#dir, hex);

    if (!(await this.has(digest))) {
      await mkdir(this.#dir, { recursive: true });
      await writeFile(path, request.payload, 'utf8');
    }

    return {
      // Content-addressed, so the identity is a function of the payload alone:
      // the same evidence recorded twice is the same evidence.
      evidenceId: `ev-${hex.slice(0, 12)}`,
      digest,
      kind: request.kind,
      bytes: Buffer.byteLength(request.payload, 'utf8'),
      truncated: request.truncated,
      // Raw command output is stored verbatim because the Check must read what
      // actually happened. Redaction belongs to the explanation plane.
      sanitized: false,
      availability: 'retained',
      retentionReason: request.retentionReason,
      // Absent means `runner`, which is what it always meant; a delegated run
      // states it on every observation it records (ADR-0025 D-E).
      ...(request.producer ? { producer: request.producer } : {}),
    };
  }

  async read(digest: string): Promise<string | null> {
    try {
      return await readFile(join(this.#dir, digest.slice('sha256:'.length)), 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  }

  async has(digest: string): Promise<boolean> {
    try {
      await access(join(this.#dir, digest.slice('sha256:'.length)));
      return true;
    } catch {
      return false;
    }
  }
}
