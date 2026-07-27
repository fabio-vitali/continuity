import { createHash } from 'node:crypto';

import { MAX_BRIEF_BYTES, UsageError } from '@continuity/core';
import { describe, expect, it } from 'vitest';

import {
  briefIdentityFromFilename,
  ProjectBriefSource,
  type AcceptedBriefRecord,
} from './project-briefs.js';

/**
 * The load rules of a consumer-owned Brief — the ninth noun, and the only free
 * text a delegated worker is ever given (ADR-0025 D-B). Every refusal is proven
 * by a test that commits the violation deliberately.
 */

const sha256 = (input: string) => `sha256:${createHash('sha256').update(input).digest('hex')}`;

const BRIEF = [
  '# Make the declared level-1 suite pass',
  '',
  'The suite asserts three facts about the level-1 record. One of them is false.',
  'Find it and fix the source, not the test.',
  '',
].join('\n');

const ID = 'project.fix-the-level1-suite';
const VERSION = '1.0.0';

interface Fixture {
  readonly file: string | null;
  readonly accepted?: readonly AcceptedBriefRecord[];
}

function sourceFor(fixture: Fixture): ProjectBriefSource {
  return new ProjectBriefSource({
    sha256,
    readBriefFile: async () => fixture.file,
    describeLocation: (id, version) => `.continuity/briefs/${id}.${version}.brief.md`,
    acceptedBriefs: async () =>
      new Map(
        (fixture.accepted ?? []).map((record) => [`${record.briefId}@${record.version}`, record]),
      ),
  });
}

const acceptanceOf = (text: string): AcceptedBriefRecord => ({
  briefId: ID,
  version: VERSION,
  digest: sha256(text),
  acceptedAt: '2026-07-27T09:00:00.000Z',
});

async function refusal(fixture: Fixture, id = ID, version = VERSION): Promise<string> {
  const source = sourceFor(fixture);
  return source.loadBrief(id, version).then(
    () => {
      throw new Error('expected the load to be refused');
    },
    (error: unknown) => {
      expect(error).toBeInstanceOf(UsageError);
      return (error as UsageError).message;
    },
  );
}

describe('a Brief loads only when it was accepted and has not changed', () => {
  it('loads an accepted Brief whose bytes still match, verbatim', async () => {
    const source = sourceFor({ file: BRIEF, accepted: [acceptanceOf(BRIEF)] });
    const resolved = await source.loadBrief(ID, VERSION);
    expect(resolved.briefId).toBe(ID);
    expect(resolved.version).toBe(VERSION);
    // Verbatim: the bytes a human reviewed are the bytes a worker is given.
    expect(resolved.text).toBe(BRIEF);
    expect(resolved.digest).toBe(sha256(BRIEF));
    expect(resolved.bytes).toBe(Buffer.byteLength(BRIEF, 'utf8'));
  });

  it('refuses a Brief that was never accepted', async () => {
    const message = await refusal({ file: BRIEF, accepted: [] });
    expect(message).toContain('has not been accepted');
    expect(message).toContain('continuity brief accept');
    expect(message).toContain('no authority by presence');
  });

  it('refuses a Brief that has drifted since acceptance, by one character', async () => {
    // The digest is over the file's own bytes, so a reworded sentence — the
    // whole point of a Brief — is caught exactly as an edited Procedure is.
    const edited = BRIEF.replace('Find it and fix', 'Find it and delete');
    const message = await refusal({ file: edited, accepted: [acceptanceOf(BRIEF)] });
    expect(message).toContain('has changed since it was accepted');
    expect(message).toContain('a changed Brief is a new version, never a rewrite');
  });

  it('names the file it expected when there is none', async () => {
    const message = await refusal({ file: null });
    expect(message).toContain(`.continuity/briefs/${ID}.${VERSION}.brief.md`);
    expect(message).toContain('there is no such file');
  });

  it('refuses an empty Brief', async () => {
    const message = await refusal({ file: '   \n\n  ', accepted: [acceptanceOf('   \n\n  ')] });
    expect(message).toContain('is empty');
  });

  it('refuses a Brief past the stdin bound', async () => {
    const huge = `# Too long\n${'x'.repeat(MAX_BRIEF_BYTES)}`;
    const message = await refusal({ file: huge, accepted: [acceptanceOf(huge)] });
    expect(message).toContain(`at most ${MAX_BRIEF_BYTES}`);
    expect(message).toContain('written to a worker’s stdin');
  });

  it('refuses an id outside the project namespace, without ever reading a file', async () => {
    const source = new ProjectBriefSource({
      sha256,
      readBriefFile: async () => {
        throw new Error('the file must never be read for a reserved namespace');
      },
      describeLocation: (id, version) => `${id}.${version}`,
      acceptedBriefs: async () => new Map(),
    });
    await expect(source.loadBrief('official.impostor', '1.0.0')).rejects.toThrow(
      /must begin with "project\."/,
    );
  });
});

describe('a Brief declares its identity in its file name', () => {
  it('reads the id and version out of the canonical name', () => {
    expect(briefIdentityFromFilename(`${ID}.${VERSION}.brief.md`)).toEqual({
      briefId: ID,
      version: VERSION,
    });
  });

  it('declares nothing for a name that is not the canonical shape', () => {
    for (const name of [
      'brief.md',
      'project.thing.brief.md',
      'project.thing.1.0.brief.md',
      'project.thing.1.0.0.md',
      'Project.Thing.1.0.0.brief.md',
      'thing.1.0.0.brief.md',
    ]) {
      expect(briefIdentityFromFilename(name), name).toBeNull();
    }
  });
});
