import { sanitizeText } from '@continuity/contracts/runtime';
import { UsageError } from '@continuity/core';

/**
 * What the two GitHub adapters share, in one place (ADR-0041 D-F).
 *
 * The tracker adapter and the publication adapter each carried their own
 * `CONTAINER_PATTERN`, `LOOPBACK_HOSTS`, response cap, `bounded()`,
 * `resolveApiBase()` and `readBoundedJson()`. Two of those pairs were
 * byte-identical and three had drifted — one by a `.trim()`, one by the closing
 * sentence of a refusal, and one **by its whole error contract**.
 *
 * **The divergence that matters is preserved as a parameter, not resolved.**
 * The tracker refuses a malformed body **by name**, because a person typed
 * `continuity poll` and deserves to be told what happened. The publication path
 * answers `null`, because there the status and the read-back are what the record
 * leans on, not the prose. Merging them would have changed one of the two
 * behaviours, and `github-plumbing.test.ts` characterizes both so that a later
 * session cannot do it by accident.
 */

/** How much of a response body either adapter will read before refusing it. */
export const MAX_RESPONSE_BYTES = 1_048_576;

/** How much sanitized provider text a message or a record may carry. */
export const DETAIL_LIMIT = 300;

/** The provider's own public endpoint, and the default both adapters use. */
export const GITHUB_PUBLIC_API_BASE = 'https://api.github.com';

/**
 * `<owner>/<repo>`, in the characters the provider permits: an owner of letters,
 * digits and single hyphens, and a repository of letters, digits, `.`, `_` and
 * `-`. `.` and `..` are refused outright, because a path segment is not a name.
 */
export const CONTAINER_PATTERN =
  /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}\/[A-Za-z0-9._-]{1,100}$/;

/** Where an `http://` API base may point. Everything else must be `https://`. */
export const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(['127.0.0.1', 'localhost', '::1']);

/**
 * Provider or git text, sanitized and cut to the detail limit.
 *
 * `trim` is a parameter because the two adapters differ by exactly that: the
 * publication path trims, since its text lands inside a recorded sentence, and
 * the tracker does not.
 */
export function bounded(text: string, options: { readonly trim?: boolean } = {}): string {
  const sanitized = sanitizeText(text, { maxLength: DETAIL_LIMIT }).text;
  return options.trim ? sanitized.trim() : sanitized;
}

/**
 * The API base, judged before anything is built: an absolute `https://` URL, or
 * `http://` restricted to a loopback host. Anything else is refused by name.
 *
 * This is the one place the hermetic chain reaches into the product's own
 * configuration, and the trade is stated rather than hidden: a configurable base
 * is what lets a fake provider over a real socket prove these adapters end to
 * end, and it is also the one place an operator can point their own credential
 * at their own deployment.
 *
 * `nothingHappened` is the caller's own closing sentence — "Nothing was read."
 * for a poll, "Nothing was published." for a publication — because a refusal
 * that names the wrong act is a refusal a reader has to translate.
 */
export function resolveApiBase(value: string, nothingHappened: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new UsageError(
      `CONTINUITY_GITHUB_API_BASE is not an absolute URL ("${value}"). It must be an https:// ` +
        `endpoint, or http:// on a loopback host. ${nothingHappened}`,
    );
  }
  if (url.protocol === 'https:') return url;
  if (url.protocol === 'http:' && LOOPBACK_HOSTS.has(url.hostname)) return url;
  throw new UsageError(
    `CONTINUITY_GITHUB_API_BASE points at ${url.protocol}//${url.host}, and a credential is only ` +
      'ever sent over https:// — or over http:// to a loopback host, which is how a local ' +
      `fixture is reached. ${nothingHappened}`,
  );
}

/**
 * How a caller wants a malformed body reported. **This is the divergence, made
 * explicit**: it was two functions of the same name with opposite contracts.
 *
 * - `refuse` throws a named `UsageError`. `subject` is the caller's own opening
 *   clause — "The tracker at api.github.com" — so the sentence a person reads is
 *   still the sentence that adapter wrote.
 * - `answer-null` returns `null` for every failure. The publication path uses
 *   it: the provider's status and a later read-back are what the record leans
 *   on, and inventing prose about an unreadable body would add nothing true.
 */
export type MalformedBodyMode =
  { readonly kind: 'answer-null' } | { readonly kind: 'refuse'; readonly subject: string };

/**
 * Read the body as text under a named cap, then parse it. Reading text first is
 * what makes the cap real: `response.json()` would parse an unbounded body
 * before anything could refuse it.
 */
export async function readBoundedJson(
  response: Response,
  mode: MalformedBodyMode,
): Promise<unknown> {
  const fail = (rest: string): null => {
    if (mode.kind === 'answer-null') return null;
    throw new UsageError(`${mode.subject} ${rest}`);
  };

  let text: string;
  try {
    text = await response.text();
  } catch (error) {
    return fail(
      `answered with a body that could not be read: ${bounded((error as Error).message)}. ` +
        'Nothing was recorded.',
    );
  }
  const bytes = Buffer.byteLength(text, 'utf8');
  if (bytes > MAX_RESPONSE_BYTES) {
    return fail(
      `answered with a body larger than this command reads (${bytes} bytes against a cap of ` +
        `${MAX_RESPONSE_BYTES}). It was discarded unparsed, and nothing was recorded.`,
    );
  }
  try {
    return JSON.parse(text);
  } catch {
    return fail(
      'answered with a body that is not JSON, so nothing could be read. The malformed body was ' +
        'discarded, not recorded.',
    );
  }
}
