import { createHash, randomBytes } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';

import type { CapturePolicy, StudioSnapshot, StudioSurface } from '@continuity/contracts/runtime';
import {
  acceptCaseCommand,
  acceptProfileProposal,
  acceptProjectBrief,
  acceptProjectProcedure,
  assertDecisionReasonCode,
  ContinuityError,
  openCaseFromProposal,
  previewProfile,
  readStudioCaseAct,
  readStudioProposals,
  readStudioRunStart,
  readStudioSnapshot,
  startRunCommand,
  submitSignal,
  type ProjectProcedureValidator,
  type StudioRunStartRequest,
  type StudioSurfacePorts,
  type CommandEnvelope,
  type StudioSnapshotOptions,
} from '@continuity/core';

import { assembleStudioPage, SERVED_MODE_NOTE } from './studio-page.js';

/**
 * The served surface (ADR-0033 D-C, D-D, D-G, D-H; ADR-0055 D-C, D-D;
 * ADR-0056 D-B).
 *
 * `continuity studio --serve` binds **127.0.0.1 on a random port**, serves the
 * page and the seven acts the record may propose — the Case acceptance
 * increment 25 admitted, the three artefact acceptances, Case opening, the
 * recording of a committed Signal envelope, and the start of a Run whose
 * complete line the record proposes and whose plan performs no provider
 * write (ADR-0057 D-C) — and writes no file at all.
 * It is a foreground process: it starts in a terminal, prints what it is
 * doing to that terminal, and ends when the person ends it. Nothing detaches,
 * nothing is installed, nothing survives it.
 *
 * **The claim this module may make, and may not exceed** (D-D): the machinery
 * below does not identify a person. The OS user boundary is still the security
 * model. What it does is stop a *web page the operator visits* from being a
 * confused deputy — the one path a port creates that a file did not. Anything
 * running as the operator could already read the ledger and can still reach this
 * port; nothing here is a boundary against that.
 *
 * This is the only file in the product that may open a socket to listen on, and
 * guard 9 says so with an allowlist of exactly one. Guard 16 says the rest: what
 * it may import from the application layer is a short allowlist — the served
 * surface reaches **nothing that publishes** — and it never names a
 * permission to publish. Every endpoint below calls the same application
 * command the CLI calls, and the record proposes, the page echoes, the server
 * re-derives (ADR-0055 D-D): the page constructs no domain payload, and the
 * bytes an acceptance pins come from the project's own tree behind ports.
 *
 * **No path from a request ever reaches the filesystem.** There is no static
 * file tree, no path routing, no directory served, and no request value is ever
 * joined to a path. The page template arrives as a string; this module imports
 * neither `node:fs` nor `node:path`, and a unit test asserts that.
 */

/** The session cookie's name. Its value is in memory and never on disk. */
export const STUDIO_SESSION_COOKIE = 'continuity_studio_session';

/**
 * The nine exact routes, and there are no others (D-C, ADR-0055 D-D,
 * ADR-0056 D-B, ADR-0057 D-C). No version prefix: they have one client,
 * shipping in the same binary, over a transport that dies with the process.
 * The trigger for versioning them is the same one the snapshot DTO carries —
 * a second client outside this repository.
 *
 * Case opening lives under `/case/`, not `/decision/`, because opening records
 * no Decision: it is authorship, and the opened Case awaits its own acceptance
 * like every other (ADR-0055 D-D). Signal recording lives under `/signal/`
 * for the same reason: capture is not judgment, and no Decision is recorded.
 * Run start lives under `/run/` for the same reason again: starting a Run
 * records `run.started`, which is work under a Decision already recorded, and
 * no Decision is recorded by the click (ADR-0057 D-C).
 */
export const STUDIO_ROUTES = [
  'GET /?k=<token>',
  'GET /',
  'POST /decision/case-acceptance',
  'POST /decision/procedure-acceptance',
  'POST /decision/brief-acceptance',
  'POST /decision/profile-acceptance',
  'POST /case/opening',
  'POST /signal/recording',
  'POST /run/start',
] as const;

/**
 * The act count, derived where the routes are declared: the `POST` half of the
 * table above. The two 404 bodies read it and `STUDIO_ROUTES.length` instead of
 * restating either number, because a printed sentence can do what a document
 * cannot — read the value it is about (ADR-0066 D-2). Until increment 43 the
 * second body hand-wrote both counts and was the one anchored source row whose
 * site could have derived; the row went with the literal (ADR-0066 D-8).
 */
const SERVED_ACT_COUNT = STUDIO_ROUTES.filter((route) => route.startsWith('POST ')).length;

export const ACCEPTANCE_ROUTE = '/decision/case-acceptance';
export const PROCEDURE_ACCEPTANCE_ROUTE = '/decision/procedure-acceptance';
export const BRIEF_ACCEPTANCE_ROUTE = '/decision/brief-acceptance';
export const PROFILE_ACCEPTANCE_ROUTE = '/decision/profile-acceptance';
export const CASE_OPENING_ROUTE = '/case/opening';
export const SIGNAL_RECORDING_ROUTE = '/signal/recording';
export const RUN_START_ROUTE = '/run/start';

/**
 * The exact fields each form posts — an allowlist per endpoint, never a list
 * of things to ignore. No endpoint has a field through which a publish grant,
 * an actor, or any domain content could be asked for: the page sends only the
 * act's identity and the human's choices within it (ADR-0055 D-D clause 2).
 */
export const ACCEPTANCE_FIELDS = ['csrf_token', 'case_id', 'reason_code'] as const;
export const PROCEDURE_ACCEPTANCE_FIELDS = [
  'csrf_token',
  'procedure_id',
  'version',
  'digest',
  'reason_code',
] as const;
export const BRIEF_ACCEPTANCE_FIELDS = [
  'csrf_token',
  'brief_id',
  'version',
  'digest',
  'reason_code',
] as const;
export const PROFILE_ACCEPTANCE_FIELDS = ['csrf_token', 'proposal_digest', 'reason_code'] as const;
export const CASE_OPENING_FIELDS = ['csrf_token', 'proposal_digest', 'signal_id'] as const;
export const SIGNAL_RECORDING_FIELDS = ['csrf_token', 'envelope_digest'] as const;
/**
 * One route, one allowlist, two identities (ADR-0057 D-C): a fresh attempt
 * names the Case and the Procedure ref the record proposed; a continuation
 * names the Run it continues; the unused half travels empty, and a body
 * naming both or neither refuses. There is no field for an actor, a Procedure
 * choice, a reason code, a path, or anything that could grant or spend a
 * publish.
 */
export const RUN_START_FIELDS = [
  'csrf_token',
  'case_id',
  'procedure_ref',
  'resume_run_id',
] as const;

const FORM_CONTENT_TYPE = 'application/x-www-form-urlencoded';

export interface StudioRequest {
  readonly method: string;
  readonly url: string;
  readonly headers: Readonly<Record<string, string | undefined>>;
  readonly body: string;
}

export interface StudioResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

/**
 * One application session per request, with its own idempotency key.
 *
 * The id generator is seeded from that key, so reusing one composition across
 * requests would mint the same Decision id twice. A fresh session per request is
 * what makes a second act a second Decision rather than a replay of the first.
 */
export interface StudioServerSession {
  /**
   * **The whole of what this surface can do** (ADR-0049 D-C). Until `C10` this
   * field was `ApplicationPorts`, so the handler below could push a candidate
   * branch, start a Run or poll a tracker without importing anything — guard 16
   * held the import allowlist and nothing held the capability. What is here now
   * is one composed read and the seven acts the record may propose (ADR-0055
   * D-C, ADR-0056 D-B, ADR-0057 D-C); the publication capability is still
   * `resolveTarget` alone.
   */
  readonly ports: StudioSurfacePorts;
  readonly envelope: CommandEnvelope;
  /**
   * The rules a consumer-owned Procedure definition must satisfy, exactly as
   * the CLI's acceptance applies them — composed at the root and handed in, so
   * this module reaches no definition machinery of its own.
   */
  readonly validateProjectProcedure: ProjectProcedureValidator;
  readonly shutdown: () => Promise<void>;
}

export interface StudioHandlerOptions {
  readonly openSession: () => StudioServerSession;
  readonly template: string;
  readonly projectRoot: string;
  readonly capturePolicy: CapturePolicy;
  readonly continuityVersion: string;
  /** The operator's own console. Reads are silent; acts and refusals are one line each. */
  readonly print: (line: string) => void;
  /**
   * Who a Decision recorded here names (ADR-0033 D-I). The browser cannot name
   * an actor: there is no field on the form, in the body, or in any header this
   * server reads. The Decision records whatever the command was started with,
   * which is strictly narrower than the CLI — and not more authenticated for
   * being narrower, which the page says again beside the control.
   */
  readonly actor: string;
  /** `127.0.0.1:<port>`, known only after the socket is bound. */
  readonly authority: string;
  readonly bootstrapToken: string;
  readonly sessionToken: string;
  readonly csrfToken: string;
}

export interface StudioHandler {
  handle(request: StudioRequest): Promise<StudioResponse>;
}

/**
 * Constant-time string comparison, used for every secret this module compares.
 *
 * A length mismatch is answered `false` immediately, which leaks the length and
 * nothing else: every secret here is a fixed-width hex string minted by this
 * process, so its length carries no information about its value.
 */
export function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

/**
 * Headers every response carries, and the two absences that matter more than
 * any of them (D-D): **no CORS header is ever emitted**, on any route, in any
 * response — so nothing can read a response cross-origin, and nothing can
 * enumerate the port either — and no cache stores a page built from a record.
 *
 * **`Referrer-Policy` is `same-origin` rather than `no-referrer`, and the
 * difference is load-bearing.** The design asked for the bootstrap token to stay
 * out of any referrer, and `no-referrer` does that — but it also makes a browser
 * send `Origin: null` on this page's own form post, because the Fetch standard
 * derives the `Origin` header of a non-CORS request from the referrer policy.
 * That turns the exact-`Origin` refusal against the one request it is supposed
 * to admit, which a real browser found immediately. `same-origin` keeps the
 * token out of every referrer that could **leave** this origin — which is the
 * property that was wanted — and keeps the real `Origin` on a request this page
 * made, which is the property the refusal needs. Nothing here can reach another
 * origin in any case: `default-src 'none'` and `connect-src 'none'` see to that.
 */
const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Referrer-Policy': 'same-origin',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
};

function response(
  status: number,
  body: string,
  extra: Readonly<Record<string, string>> = {},
): StudioResponse {
  return {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', ...SECURITY_HEADERS, ...extra },
    body,
  };
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/**
 * A page with no record on it, for a caller this surface does not recognise.
 *
 * It is self-contained, it carries no snapshot, and it offers no control — it
 * says what happened and what to do, which is all a page can honestly do for
 * someone whose browser did not exchange the bootstrap link. Its own words obey
 * the wording rules exactly as the record's do.
 */
function noticePage(title: string, sentences: readonly string[]): string {
  return [
    '<!doctype html>',
    '<html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>Continuity Studio — ${escapeHtml(title)}</title>`,
    '<style>body{font:16px/1.6 system-ui,-apple-system,sans-serif;margin:0;padding:3rem 1.5rem;',
    'background:#070a11;color:#dbe3f4}main{max-width:44rem;margin:0 auto}',
    'h1{font-size:1.3rem;margin:0 0 1rem;color:#f2f6ff}p{margin:0 0 1rem}</style>',
    '</head><body><main>',
    `<h1>${escapeHtml(title)}</h1>`,
    ...sentences.map((sentence) => `<p>${escapeHtml(sentence)}</p>`),
    '</main></body></html>',
  ].join('');
}

/**
 * The Content-Security-Policy the served page carries (D-D).
 *
 * No external origin of any kind, `connect-src 'none'` so the page cannot become
 * a client of anything even if a future bundle tried, `frame-ancestors 'none'`,
 * `form-action 'self'` and `base-uri 'none'`. The inline script and style are
 * admitted **by their hash**, computed here from the assembled page, which keeps
 * page assembly a pure function: there is no per-response nonce to plumb through
 * it.
 */
export function studioContentSecurityPolicy(
  html: string,
  sha256Base64: (input: string) => string,
): string {
  const hashesOf = (tag: 'script' | 'style') =>
    [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'g'))]
      .map((match) => match[1] ?? '')
      .filter((content) => content.trim().length > 0)
      .map((content) => `'sha256-${sha256Base64(content)}'`);

  const scriptHashes = hashesOf('script');
  const styleHashes = hashesOf('style');
  return [
    "default-src 'none'",
    `script-src ${scriptHashes.join(' ') || "'none'"}`,
    `style-src ${styleHashes.join(' ') || "'none'"}`,
    "img-src 'none'",
    "font-src 'none'",
    "connect-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'none'",
  ].join('; ');
}

/** What a well-formed body carries, or what is wrong with it. */
type ParsedBody =
  | { readonly ok: true; readonly fields: Readonly<Record<string, string>> }
  | { readonly ok: false; readonly problem: string };

/**
 * A body is read against an **allowlist, never an ignore list**: the exact
 * fields one form posts, each exactly once, and nothing else. A field an
 * endpoint does not accept is refused loudly and by name — including any field
 * asking for a permission this surface does not have and cannot obtain, because
 * the refusal is structural rather than a special case someone remembered to
 * write.
 */
function parseActBody(body: string, fields: readonly string[]): ParsedBody {
  const seen = new Map<string, string>();
  for (const [name, value] of new URLSearchParams(body)) {
    if (!fields.includes(name)) {
      return {
        ok: false,
        problem: `it carries a field this endpoint does not accept: "${name}".`,
      };
    }
    if (seen.has(name)) return { ok: false, problem: `it names "${name}" twice.` };
    seen.set(name, value);
  }
  for (const name of fields) {
    if (!seen.has(name)) return { ok: false, problem: `it is missing "${name}".` };
  }
  return { ok: true, fields: Object.fromEntries(seen) };
}

export function createStudioHandler(options: StudioHandlerOptions): StudioHandler {
  const origin = `http://${options.authority}`;
  /** In memory, spent once, and there is no second one (D-D refusal 1). */
  let bootstrapSpent = false;

  const servedSurface = (refusal?: StudioSurface['refusal']): StudioSurface => ({
    mode: 'served',
    mode_note: SERVED_MODE_NOTE,
    csrf_token: options.csrfToken,
    actor: options.actor,
    ...(refusal === undefined ? {} : { refusal }),
  });

  const page = async (surface: StudioSurface, status = 200): Promise<StudioResponse> => {
    const session = options.openSession();
    try {
      const snapshot = await snapshotOf(session.ports, options);
      return response(status, assembleStudioPage(options.template, snapshot, surface));
    } finally {
      await session.shutdown();
    }
  };

  const refuse = (status: number, title: string, sentences: readonly string[]): StudioResponse => {
    options.print(`Refused — ${title}`);
    return response(status, noticePage(title, sentences));
  };

  const hasSession = (request: StudioRequest): boolean => {
    const header = request.headers['cookie'] ?? '';
    for (const pair of header.split(';')) {
      const separator = pair.indexOf('=');
      if (separator === -1) continue;
      if (pair.slice(0, separator).trim() !== STUDIO_SESSION_COOKIE) continue;
      if (constantTimeEqual(pair.slice(separator + 1).trim(), options.sessionToken)) return true;
    }
    return false;
  };

  /**
   * The transport refusals every act inherits unchanged (ADR-0033 D-D,
   * ADR-0055 D-D): the session cookie, the exact `Origin`, `Sec-Fetch-Site`,
   * the single content type, the per-endpoint field allowlist, and the CSRF
   * echo. One implementation, so a new act cannot arrive with a weaker door.
   */
  const actPreflight = (
    request: StudioRequest,
    fields: readonly string[],
  ):
    | { readonly ok: true; readonly fields: Readonly<Record<string, string>> }
    | { readonly ok: false; readonly response: StudioResponse } => {
    // Refusal 2 — a session cookie the browser will not send cross-site. This
    // is the load-bearing one for a form post: a cross-site POST carries no
    // cookie at all and fails here, before anything else is examined.
    if (!hasSession(request)) {
      return {
        ok: false,
        response: refuse(403, 'This browser has no session with this server', [
          'A request to record an act must carry the session this server set when its ' +
            'bootstrap link was opened. This one did not, so nothing was read and nothing was ' +
            'recorded.',
          'If you are the person running the command, open the link it printed. If you did not ' +
            'expect this page, a site you were visiting tried to reach a program on your own ' +
            'machine, and it was refused.',
        ]),
      };
    }

    // Refusal 3 — an exact Origin. `localhost` and every other name that
    // resolves to loopback is refused by the same rule, which is the
    // DNS-rebinding refusal stated once rather than as a special case.
    if (request.headers['origin'] !== origin) {
      return {
        ok: false,
        response: refuse(403, 'That request came from somewhere else', [
          `This server accepts an act only from a page it served itself, at ${origin} exactly. ` +
            'Nothing was recorded.',
        ]),
      };
    }

    // Refusal 4 — `Sec-Fetch-Site: same-origin`, and absence is a refusal.
    // Every browser this product supports sends it, and the caller being
    // defended against is a browser.
    if (request.headers['sec-fetch-site'] !== 'same-origin') {
      return {
        ok: false,
        response: refuse(403, 'That request did not come from this page', [
          'A browser states where a request came from, and this one either said somewhere else ' +
            'or said nothing at all. Nothing was recorded.',
        ]),
      };
    }

    const contentType = request.headers['content-type'] ?? '';
    if (!contentType.split(';')[0]?.trim().toLowerCase().startsWith(FORM_CONTENT_TYPE)) {
      return {
        ok: false,
        response: refuse(400, 'That is not the form this page posts', [
          `This endpoint accepts one native HTML form post, sent as ${FORM_CONTENT_TYPE}. ` +
            'Nothing was recorded.',
        ]),
      };
    }

    const parsed = parseActBody(request.body, fields);
    if (!parsed.ok) {
      return {
        ok: false,
        response: refuse(400, 'That request body is not the one form this page posts', [
          `This endpoint accepts exactly these fields — ${fields.join(', ')} — and ` +
            `${parsed.problem}`,
          'The fields are an allowlist rather than a list of things to ignore, so nothing was ' +
            'read and nothing was recorded.',
          'This surface can only echo an act the record itself proposed. It does not start ' +
            'work, it does not authorise an effect outside this machine, and there is no field ' +
            'here through which it could be asked to.',
        ]),
      };
    }

    // Refusal 5 — a CSRF token in the page, echoed in a hidden field, bound to
    // the session and compared in constant time. A cross-origin page cannot
    // read the page that carries it.
    if (!constantTimeEqual(parsed.fields['csrf_token'] ?? '', options.csrfToken)) {
      return {
        ok: false,
        response: refuse(403, 'That form did not come from this page', [
          'The form this server serves carries a value only this page has. This request did ' +
            'not echo it, so nothing was recorded.',
        ]),
      };
    }

    return parsed;
  };

  /** Post/Redirect/Get: the receipt is the record, not a message. */
  const redirect = (): StudioResponse => ({
    status: 303,
    headers: { Location: '/', ...SECURITY_HEADERS },
    body: '',
  });

  /**
   * The act increment 25 admitted (D-F): `case accept <case-id> --reason
   * <code>`, without a permission to publish, ever.
   */
  const caseAcceptance = async (request: StudioRequest): Promise<StudioResponse> => {
    const parsed = actPreflight(request, ACCEPTANCE_FIELDS);
    if (!parsed.ok) return parsed.response;
    const caseId = parsed.fields['case_id'] ?? '';
    const reasonCode = parsed.fields['reason_code'] ?? '';

    // The reason is chosen deliberately, and an invalid one is refused by the
    // product's own validator. The server calls it here so that it can
    // associate the error with the field that carried it; the application
    // command calls it again as its first act, so this path is not bypassed.
    try {
      assertDecisionReasonCode(reasonCode);
    } catch (error) {
      return domainRefusal(error, { caseId, field: 'reason_code' });
    }

    const session = options.openSession();
    try {
      // The page cannot invent an act, because it can only echo one a query
      // derived — and the server does not take the page's word for it. This is
      // the freshly replayed ledger, asked about **this Case**, before the lock:
      // everything judgeable without one is judged first (ADR-0043 D-B), and the
      // act re-derives the same fact under it (D-C).
      const proposal = await readStudioCaseAct(session.ports, caseId);
      if (proposal.outcome === 'unknown-case') {
        return refusalPage(
          { caseId },
          `There is no Case ${caseId} in this project's record, so nothing was recorded. This ` +
            'surface can only act on what the record itself proposes.',
        );
      }
      if (proposal.outcome !== 'proposes') {
        return refusalPage(
          { caseId },
          `Case ${caseId} is not awaiting an acceptance, so nothing was recorded. The only act ` +
            'this surface can send is one the record already shows as a person’s, and this Case ' +
            'shows none.',
        );
      }

      const accepted = await acceptCaseCommand(session.ports, session.envelope, {
        caseId,
        reasonCode,
        // The reading above is a reading. Under the writer lock the record is
        // asked again, and an acceptance that arrived in between is refused
        // rather than superseded (ADR-0043 D-C).
        onlyWhileProposed: true,
      });
      options.print(
        `Recorded Decision ${accepted.decision.decisionId} — Case ${caseId} accepted, reason ` +
          `${accepted.decision.reasonCode}, actor ${accepted.decision.actor}. ` +
          'No effect outside this machine was authorised, and none can be from here.',
      );
      return redirect();
    } catch (error) {
      return domainRefusal(error, { caseId });
    } finally {
      await session.shutdown();
    }
  };

  /**
   * The three artefact acceptances (ADR-0055 D-C, D-D): each reuses the same
   * application command the CLI calls, over bytes loaded from the project's own
   * tree behind ports — never from the request, which carries only the act's
   * identity, the digest the record proposed, and the reason a person chose.
   */
  const procedureAcceptance = async (request: StudioRequest): Promise<StudioResponse> => {
    const parsed = actPreflight(request, PROCEDURE_ACCEPTANCE_FIELDS);
    if (!parsed.ok) return parsed.response;
    const id = parsed.fields['procedure_id'] ?? '';
    const version = parsed.fields['version'] ?? '';
    const digest = parsed.fields['digest'] ?? '';
    const reasonCode = parsed.fields['reason_code'] ?? '';
    const ref = `${id}@${version}`;

    try {
      assertDecisionReasonCode(reasonCode);
    } catch (error) {
      return domainRefusal(error, { proposalRef: ref, field: 'reason_code' });
    }

    const session = options.openSession();
    try {
      // The freshly replayed ledger and the tree as it is now, before the lock
      // (ADR-0055 D-D clause 3): the act must still be proposed, and the bytes
      // must still be the bytes the page showed.
      const proposals = await readStudioProposals(session.ports);
      const proposal = proposals.procedures.find(
        (entry) => entry.id === id && entry.version === version,
      );
      if (!proposal) {
        return refusalPage(
          { proposalRef: ref },
          `There is no committed Procedure ${ref} awaiting an acceptance in this project, so ` +
            'nothing was recorded. This surface can only act on what the record itself proposes.',
        );
      }
      if (proposal.digest !== digest) {
        return refusalPage(
          { proposalRef: ref },
          `The committed bytes of ${ref} no longer match what this page proposed, so nothing ` +
            'was recorded. Re-open the page and read the definition as it is now.',
        );
      }
      const artifact = (await session.ports.artifacts.listProcedures()).find(
        (entry) =>
          entry.definition.procedureId === id &&
          entry.definition.version === version &&
          entry.digest === digest,
      );
      if (!artifact) {
        return refusalPage(
          { proposalRef: ref },
          `The committed bytes of ${ref} no longer match what this page proposed, so nothing ` +
            'was recorded. Re-open the page and read the definition as it is now.',
        );
      }

      const accepted = await acceptProjectProcedure(
        session.ports,
        session.envelope,
        session.validateProjectProcedure,
        {
          document: artifact.document,
          location: artifact.location,
          reasonCode,
          // The reading above is a reading. Under the writer lock the record
          // is asked again, and an acceptance that arrived in between is
          // refused rather than repeated or superseded (ADR-0055 D-D).
          onlyWhileUnaccepted: true,
        },
      );
      options.print(
        `Recorded Decision ${accepted.decision.decisionId} — Procedure ${ref} accepted, reason ` +
          `${accepted.decision.reasonCode}, actor ${accepted.decision.actor}. Its digest is ` +
          'pinned: the definition loads only while the file still matches what was reviewed. ' +
          'No effect outside this machine was authorised, and none can be from here.',
      );
      return redirect();
    } catch (error) {
      return domainRefusal(error, { proposalRef: ref });
    } finally {
      await session.shutdown();
    }
  };

  const briefAcceptance = async (request: StudioRequest): Promise<StudioResponse> => {
    const parsed = actPreflight(request, BRIEF_ACCEPTANCE_FIELDS);
    if (!parsed.ok) return parsed.response;
    const id = parsed.fields['brief_id'] ?? '';
    const version = parsed.fields['version'] ?? '';
    const digest = parsed.fields['digest'] ?? '';
    const reasonCode = parsed.fields['reason_code'] ?? '';
    const ref = `${id}@${version}`;

    try {
      assertDecisionReasonCode(reasonCode);
    } catch (error) {
      return domainRefusal(error, { proposalRef: ref, field: 'reason_code' });
    }

    const session = options.openSession();
    try {
      const proposals = await readStudioProposals(session.ports);
      const proposal = proposals.briefs.find(
        (entry) => entry.id === id && entry.version === version,
      );
      if (!proposal) {
        return refusalPage(
          { proposalRef: ref },
          `There is no committed Brief ${ref} awaiting an acceptance in this project, so ` +
            'nothing was recorded. This surface can only act on what the record itself proposes.',
        );
      }
      if (proposal.digest !== digest) {
        return refusalPage(
          { proposalRef: ref },
          `The committed bytes of ${ref} no longer match what this page proposed, so nothing ` +
            'was recorded. Re-open the page and read the Brief as it is now.',
        );
      }
      const artifact = (await session.ports.artifacts.listBriefs()).find(
        (entry) => entry.briefId === id && entry.version === version && entry.digest === digest,
      );
      if (!artifact) {
        return refusalPage(
          { proposalRef: ref },
          `The committed bytes of ${ref} no longer match what this page proposed, so nothing ` +
            'was recorded. Re-open the page and read the Brief as it is now.',
        );
      }

      const accepted = await acceptProjectBrief(session.ports, session.envelope, {
        text: artifact.text,
        location: artifact.location,
        briefId: id,
        version,
        reasonCode,
        onlyWhileUnaccepted: true,
      });
      options.print(
        `Recorded Decision ${accepted.decision.decisionId} — Brief ${ref} accepted, reason ` +
          `${accepted.decision.reasonCode}, actor ${accepted.decision.actor}. Its digest is ` +
          'pinned: a delegation step loads it only while the file still matches what was ' +
          'reviewed. No effect outside this machine was authorised, and none can be from here.',
      );
      return redirect();
    } catch (error) {
      return domainRefusal(error, { proposalRef: ref });
    } finally {
      await session.shutdown();
    }
  };

  /**
   * The Profile acceptance, **as proposed** (ADR-0055 D-D): the same
   * deterministic rescan the CLI previews is run freshly, and it is accepted
   * only while it still proposes exactly what the page showed — the digest the
   * form echoes is the record's own identity for the proposal, never content.
   * The selections the CLI offers stay terminal work.
   */
  const profileAcceptance = async (request: StudioRequest): Promise<StudioResponse> => {
    const parsed = actPreflight(request, PROFILE_ACCEPTANCE_FIELDS);
    if (!parsed.ok) return parsed.response;
    const proposalDigest = parsed.fields['proposal_digest'] ?? '';
    const reasonCode = parsed.fields['reason_code'] ?? '';

    try {
      assertDecisionReasonCode(reasonCode);
    } catch (error) {
      return domainRefusal(error, { proposalRef: 'profile', field: 'reason_code' });
    }

    const session = options.openSession();
    try {
      const proposals = await readStudioProposals(session.ports);
      if (proposals.profile === null) {
        return refusalPage(
          { proposalRef: 'profile' },
          'The rescan proposes no change against the accepted Project Profile, so nothing was ' +
            'recorded. This surface can only act on what the record itself proposes.',
        );
      }
      if (proposals.profile.proposal_digest !== proposalDigest) {
        return refusalPage(
          { proposalRef: 'profile' },
          'The rescan no longer proposes what this page proposed, so nothing was recorded. ' +
            'Re-open the page and read the proposal as it is now.',
        );
      }

      const preview = await previewProfile(session.ports);
      if (preview.proposal === null || preview.diff === null || !preview.diff.changed) {
        return refusalPage(
          { proposalRef: 'profile' },
          'The rescan proposes no change against the accepted Project Profile, so nothing was ' +
            'recorded. This surface can only act on what the record itself proposes.',
        );
      }

      const accepted = await acceptProfileProposal(session.ports, session.envelope, {
        proposal: preview.proposal,
        reasonCode,
      });
      if (accepted.alreadyAccepted) {
        return refusalPage(
          { proposalRef: 'profile' },
          'By the moment this was read under the lock, the rescan proposed no change against ' +
            'the accepted Project Profile, so nothing was recorded.',
        );
      }
      options.print(
        `Recorded Decision ${accepted.decision.decisionId} — Project Profile ` +
          `${accepted.profile.profileId} accepted as proposed, reason ` +
          `${accepted.decision.reasonCode}, actor ${accepted.decision.actor}` +
          (accepted.supersededProfileId === undefined
            ? '. '
            : `, superseding ${accepted.supersededProfileId}. The earlier acceptance stays in ` +
              'the ledger exactly as it was. ') +
          'No effect outside this machine was authorised, and none can be from here.',
      );
      return redirect();
    } catch (error) {
      return domainRefusal(error, { proposalRef: 'profile' });
    } finally {
      await session.shutdown();
    }
  };

  /**
   * Case opening (ADR-0055 D-D): no Decision is recorded, because opening is
   * authorship and not acceptance — the opened Case immediately proposes its
   * own acceptance like every other. The Signal the Case answers is chosen
   * from the record's own open Signals and never typed.
   */
  const caseOpening = async (request: StudioRequest): Promise<StudioResponse> => {
    const parsed = actPreflight(request, CASE_OPENING_FIELDS);
    if (!parsed.ok) return parsed.response;
    const proposalDigest = parsed.fields['proposal_digest'] ?? '';
    const signalId = parsed.fields['signal_id'] ?? '';

    const session = options.openSession();
    try {
      const proposals = await readStudioProposals(session.ports);
      const proposal = proposals.cases.find((entry) => entry.digest === proposalDigest);
      if (!proposal) {
        return refusalPage(
          { proposalRef: proposalDigest },
          'No committed Case proposal matches what this page proposed — it may have been ' +
            'edited, opened, or removed — so no Case was opened. This surface can only act on ' +
            'what the record itself proposes.',
        );
      }
      if (!proposals.open_signals.some((signal) => signal.signal_id === signalId)) {
        return refusalPage(
          { proposalRef: proposalDigest, field: 'signal_id' },
          `Signal ${signalId} is not one of this record's open Signals, so no Case was opened. ` +
            'The Signal a Case answers is chosen from the record’s own open Signals, and this ' +
            'record proposes none by that id.',
        );
      }
      const artifact = (await session.ports.artifacts.listCaseProposals()).find(
        (entry) => entry.digest === proposalDigest,
      );
      if (!artifact) {
        return refusalPage(
          { proposalRef: proposalDigest },
          'No committed Case proposal matches what this page proposed — it may have been ' +
            'edited, opened, or removed — so no Case was opened. This surface can only act on ' +
            'what the record itself proposes.',
        );
      }

      const opened = await openCaseFromProposal(session.ports, session.envelope, {
        fromSignalId: signalId,
        document: artifact.document,
        location: artifact.location,
        // The reading above is a reading. Under the writer lock the record is
        // asked again, and a proposal opened in between is refused rather than
        // opened twice (ADR-0055 D-D).
        onlyWhileUnopened: true,
      });
      const conditions = opened.case.completionConditions.length;
      options.print(
        `Opened Case ${opened.case.caseId} — “${opened.case.title}” — from Signal ${signalId}, ` +
          `with ${conditions} completion ${conditions === 1 ? 'condition' : 'conditions'}. ` +
          'No Decision was recorded: opening is authorship, and the Case awaits its own ' +
          'acceptance. No effect outside this machine was authorised, and none can be from here.',
      );
      return redirect();
    } catch (error) {
      return domainRefusal(error, { proposalRef: proposalDigest });
    } finally {
      await session.shutdown();
    }
  };

  /**
   * Signal recording (ADR-0056 D-B): the ask lives in a committed envelope
   * file, the record proposes it while its fingerprint is uncaptured, and the
   * server loads the bytes behind the artifacts port and submits them through
   * `submitSignal` — the same one ingress the CLI calls. **No Decision is
   * recorded**: capture is not judgment, and the Signal enters validated,
   * deduplicated, and with no authority, exactly as from the CLI.
   */
  const signalRecording = async (request: StudioRequest): Promise<StudioResponse> => {
    const parsed = actPreflight(request, SIGNAL_RECORDING_FIELDS);
    if (!parsed.ok) return parsed.response;
    const envelopeDigest = parsed.fields['envelope_digest'] ?? '';

    const session = options.openSession();
    try {
      // The freshly replayed ledger and the tree as it is now, before the lock
      // (ADR-0055 D-D clause 3): the envelope must still be committed with the
      // bytes the page showed, and its fingerprint must still be uncaptured.
      const proposals = await readStudioProposals(session.ports);
      const proposal = proposals.signals.find((entry) => entry.digest === envelopeDigest);
      const artifact = (await session.ports.artifacts.listSignalEnvelopes()).find(
        (entry) => entry.digest === envelopeDigest,
      );
      if (!proposal || !artifact) {
        // A committed envelope that no longer proposes is one whose ask the
        // ledger already captured — the derivation invents no work for a
        // recorded ask, and the refusal says so in the product's own terms.
        if (artifact) {
          return refusalPage(
            { proposalRef: envelopeDigest },
            'The ask this envelope carries is already recorded: deduplication is by ' +
              'fingerprint, its fingerprint is already in the ledger, and the same ask ' +
              'observed again is one ask. No new Signal was recorded.',
          );
        }
        return refusalPage(
          { proposalRef: envelopeDigest },
          'No committed Signal envelope matches what this page proposed — it may have been ' +
            'edited, recorded, or removed — so nothing was recorded. This surface can only ' +
            'act on what the record itself proposes.',
        );
      }

      const submitted = await submitSignal(session.ports, session.envelope, {
        envelope: artifact.document,
      });
      if (submitted.outcome === 'deduplicated') {
        // The race between the reading above and the writer lock, made benign
        // by the ingress's own deduplication: the record noted the same ask
        // observed again, and no second Signal exists.
        return refusalPage(
          { proposalRef: envelopeDigest },
          `By the moment it was read under the writer lock, the same ask was already recorded ` +
            `as ${submitted.duplicateOfSignalId}; no new Signal was added.`,
        );
      }
      options.print(
        `Recorded Signal ${submitted.signal.signalId} (${submitted.signal.type}) from ` +
          `${artifact.location}. No Decision was recorded: a Signal is an ask, it carries no ` +
          'mutation authority, and it names no Case. No effect outside this machine was ' +
          'authorised, and none can be from here.',
      );
      return redirect();
    } catch (error) {
      return domainRefusal(error, { proposalRef: envelopeDigest });
    } finally {
      await session.shutdown();
    }
  };

  /**
   * Run start (ADR-0057 D-C): the seventh act, and the first whose work
   * outlives the request that started it — the residence the fired trigger
   * anticipated. The record proposes; this endpoint echoes only the act's
   * identity; `readStudioRunStart` re-derives freshly that the exact line is
   * still proposed; and then `startRunCommand` — the same application command
   * the CLI calls — re-derives authority under the lock exactly as it always
   * has, with `publication: null` beside the ports, because the served run
   * capability has no publication member: a plan that publishes is refused by
   * name in core, before any lock.
   *
   * The 303 lands when `run.started` is durable, and the Run proceeds in this
   * process; every later page load is a fresh snapshot showing the record as
   * it is. Stopping the server while it executes interrupts it exactly as
   * stopping a CLI `run start` does — the run lock names the process, and the
   * next command sweeps.
   */
  const runStart = async (request: StudioRequest): Promise<StudioResponse> => {
    const parsed = actPreflight(request, RUN_START_FIELDS);
    if (!parsed.ok) return parsed.response;
    const caseId = parsed.fields['case_id'] ?? '';
    const procedureRef = parsed.fields['procedure_ref'] ?? '';
    const resumeRunId = parsed.fields['resume_run_id'] ?? '';

    const namesFresh = caseId !== '' || procedureRef !== '';
    if (
      namesFresh === (resumeRunId !== '') ||
      (namesFresh && (caseId === '' || procedureRef === ''))
    ) {
      return refuse(400, 'That request names no single act', [
        'A run start names exactly one act the record proposed: a fresh attempt, by its Case id ' +
          'and the Procedure ref the record proposed together; or a continuation, by the Run it ' +
          'continues. This body named both, neither, or half of one, so nothing was started and ' +
          'nothing was recorded.',
      ]);
    }
    const asked: StudioRunStartRequest = namesFresh
      ? { kind: 'fresh', caseId, procedureRef }
      : { kind: 'continuation', resumeRunId };
    const at: RefusalTarget = namesFresh ? { caseId } : { proposalRef: resumeRunId };

    const session = options.openSession();
    // The reading below is a reading. Once the command is invoked, the run's
    // own promise owns the session and shuts it down when the Run ends,
    // however it ends — the Run outlives this request on purpose.
    let sessionOwned = true;
    try {
      const act = await readStudioRunStart(session.ports, asked);
      if (act.outcome === 'refuses') return await refusalPage(at, act.message);

      const [procedureId, procedureVersion] = procedureRef.split('@');
      const input =
        asked.kind === 'fresh'
          ? {
              caseId,
              procedureId: procedureId ?? '',
              procedureVersion: procedureVersion ?? '',
            }
          : { resumeRunId };

      sessionOwned = false;
      const outcome = await new Promise<{ kind: 'started' } | { kind: 'refused'; error: unknown }>(
        (resolve) => {
          const execution = startRunCommand(
            { ...session.ports, publication: null },
            session.envelope,
            input,
            {
              onStarted: (run) => {
                options.print(
                  `Started Run ${run.runId} from the page — Case ${run.caseId}, Procedure ` +
                    `${run.procedureId}@${run.procedureVersion}. It runs in this process; ` +
                    'stopping this command interrupts it exactly as it would a terminal Run.',
                );
                resolve({ kind: 'started' });
              },
            },
          );
          void execution
            .then((result) => {
              options.print(
                `Run ${result.run.runId} ended: execution ${result.execution}, verification ` +
                  `${result.verification}.`,
              );
              // A retry that landed on an already-recorded Run started nothing;
              // resolving here answers it (the started hook never fired).
              resolve({ kind: 'started' });
            })
            .catch((error: unknown) => resolve({ kind: 'refused', error }))
            .finally(() => void session.shutdown());
        },
      );
      if (outcome.kind === 'refused') return await domainRefusal(outcome.error, at);
      return redirect();
    } finally {
      if (sessionOwned) await session.shutdown();
    }
  };

  /** Where a refusal belongs on the page: beside the Case or the proposal it refused. */
  interface RefusalTarget {
    readonly caseId?: string;
    readonly proposalRef?: string;
    readonly field?: string;
  }

  /**
   * The record refused. The page answers — 200, the whole record, the product's
   * own sentence beside the Case or the proposal it refused — because a refusal
   * a person can act on belongs where the thing it refused is (D-G). HTTP
   * status is a transport mapping here and never the exit contract; exit 3's
   * own sentence arrives through this path unchanged.
   */
  function domainRefusal(error: unknown, at: RefusalTarget): Promise<StudioResponse> {
    const message = error instanceof ContinuityError ? error.message : String(error);
    return refusalPage(at, message);
  }

  function refusalPage(at: RefusalTarget, message: string): Promise<StudioResponse> {
    options.print(`Refused — ${message.split('\n')[0] ?? message}`);
    return page(
      servedSurface({
        case_id: at.caseId === undefined || at.caseId === '' ? null : at.caseId,
        proposal_ref: at.proposalRef === undefined || at.proposalRef === '' ? null : at.proposalRef,
        field: at.field ?? null,
        message,
      }),
    );
  }

  return {
    async handle(request: StudioRequest): Promise<StudioResponse> {
      // The exact Host, on every request. `localhost:<port>` is refused, and so
      // is every other hostname that resolves to loopback — one rule, and the
      // DNS-rebinding refusal is a case of it rather than a special case.
      if (request.headers['host'] !== options.authority) {
        return refuse(403, 'That address is not this server’s', [
          `This server answers to ${options.authority} and to nothing else — not to a name that ` +
            'resolves to it, and not to a name that resolves to it later. Nothing was recorded.',
        ]);
      }

      // A request target is a path this server recognises or it is nothing. It
      // is never joined to anything, never resolved, and never opened.
      if (!request.url.startsWith('/') || request.url.startsWith('//')) {
        return refuse(404, 'There is nothing at that address', [
          `This server has ${STUDIO_ROUTES.length} addresses and no others.`,
        ]);
      }
      const url = new URL(request.url, origin);

      if (request.method === 'GET' && url.pathname === '/') {
        const offered = url.searchParams.get('k');
        if (offered !== null) {
          // Refusal 1 — the one-shot bootstrap. The token is minted at start,
          // held in memory only, compared in constant time, and spent here. The
          // 303 takes it out of the address bar, `Referrer-Policy: same-origin`
          // keeps it out of every referrer that could leave this origin, and the
          // history entry that remains is spent.
          if (bootstrapSpent || !constantTimeEqual(offered, options.bootstrapToken)) {
            return refuse(403, 'That link has been used, or it is not this server’s', [
              'The link this command printed opens one session, once. There is no second one and ' +
                'no way to ask for one.',
              'Stop the command in your terminal and restart it: `continuity studio --serve` ' +
                'prints a new link.',
            ]);
          }
          bootstrapSpent = true;
          return {
            status: 303,
            headers: {
              Location: '/',
              // In memory, never on disk, dead when this process is. `Secure`
              // is deliberately omitted because the origin is http on
              // 127.0.0.1, and saying so is better than dropping it silently.
              'Set-Cookie':
                `${STUDIO_SESSION_COOKIE}=${options.sessionToken}; ` +
                'HttpOnly; SameSite=Strict; Path=/',
              ...SECURITY_HEADERS,
            },
            body: '',
          };
        }
        if (!hasSession(request)) {
          return refuse(403, 'This browser has not opened this server’s link', [
            'This page is served to one browser, in one session, for as long as one command is ' +
              'running in a terminal you can see. This request carried no session.',
            'Open the link the command printed. If you have already used it, stop the command and ' +
              'restart it: there is no second link, and no control is offered here.',
          ]);
        }
        return page(servedSurface());
      }

      if (request.method === 'POST') {
        if (url.pathname === ACCEPTANCE_ROUTE) return caseAcceptance(request);
        if (url.pathname === PROCEDURE_ACCEPTANCE_ROUTE) return procedureAcceptance(request);
        if (url.pathname === BRIEF_ACCEPTANCE_ROUTE) return briefAcceptance(request);
        if (url.pathname === PROFILE_ACCEPTANCE_ROUTE) return profileAcceptance(request);
        if (url.pathname === CASE_OPENING_ROUTE) return caseOpening(request);
        if (url.pathname === SIGNAL_RECORDING_ROUTE) return signalRecording(request);
        if (url.pathname === RUN_START_ROUTE) return runStart(request);
      }

      return refuse(404, 'There is nothing at that address', [
        `This server has ${STUDIO_ROUTES.length} addresses and no others: the bootstrap link ` +
          `the command printed, the page itself, and the ${SERVED_ACT_COUNT} acts it can perform.`,
        'It serves no files and no directories, and no part of a request is ever read as a path ' +
          'on this machine.',
      ]);
    },
  };
}

/**
 * One read session per request (ADR-0042 D-F), through the one construction
 * both modes share (ADR-0043 D-A): each request composes its own ports and opens
 * its own look at the record, and neither outlives the request.
 */
async function snapshotOf(
  ports: StudioSurfacePorts,
  options: StudioHandlerOptions,
): Promise<StudioSnapshot> {
  return readStudioSnapshot(ports, snapshotOptions(options));
}

function snapshotOptions(options: StudioHandlerOptions): StudioSnapshotOptions {
  return {
    capturePolicy: options.capturePolicy,
    projectRoot: options.projectRoot,
    continuityVersion: options.continuityVersion,
  };
}

export interface RunningStudioServer {
  readonly url: string;
  readonly port: number;
  close(): Promise<void>;
}

export interface StudioServerOptions extends Omit<
  StudioHandlerOptions,
  'authority' | 'bootstrapToken' | 'sessionToken' | 'csrfToken'
> {
  /**
   * High-entropy, minted per process, held in one closure and nowhere else. The
   * default is `node:crypto`; it is injectable so the unit tests can make a
   * one-shot exchange deterministic, and for no other reason.
   */
  readonly mintToken?: () => string;
  /** Applied to the assembled page, so the policy is a function of what is served. */
  readonly sha256Base64?: (input: string) => string;
}

/**
 * Bind the socket, then build the handler around the authority the socket
 * reports. The three secrets are minted here, live in this closure, and are
 * never written to a file, an environment variable, or an argument.
 *
 * **One session, because there is one operator** (§2). A second browser needs a
 * restart, and the refusal says so. The session's lifetime is the process's, and
 * the process's is the terminal's: there is no idle timeout, no expiry and no
 * renewal, because the thing that authorises is the thing you can see.
 */
export async function startStudioServer(
  options: StudioServerOptions,
): Promise<RunningStudioServer> {
  const mintToken = options.mintToken ?? (() => randomBytes(32).toString('hex'));
  const sha256Base64 =
    options.sha256Base64 ??
    ((input: string) => createHash('sha256').update(input, 'utf8').digest('base64'));

  const bootstrapToken = mintToken();
  const sessionToken = mintToken();
  const csrfToken = mintToken();

  let handler: StudioHandler | null = null;
  const server: Server = createServer((incoming, outgoing) => {
    void serve(incoming, outgoing, () => handler, sha256Base64);
  });

  await new Promise<void>((settle, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', () => {
      server.removeListener('error', fail);
      settle();
    });
  });

  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The Studio server bound no address, so nothing is being served.');
  }
  const authority = `127.0.0.1:${address.port}`;
  handler = createStudioHandler({ ...options, authority, bootstrapToken, sessionToken, csrfToken });

  return {
    url: `http://${authority}/?k=${bootstrapToken}`,
    port: address.port,
    close: () =>
      new Promise<void>((settle) => {
        server.closeAllConnections();
        server.close(() => settle());
      }),
  };
}

async function serve(
  incoming: IncomingMessage,
  outgoing: ServerResponse,
  handlerOf: () => StudioHandler | null,
  sha256Base64: (input: string) => string,
): Promise<void> {
  const handler = handlerOf();
  if (!handler) {
    outgoing.writeHead(503).end();
    return;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of incoming) chunks.push(Buffer.from(chunk));
  const answer = await handler.handle({
    method: incoming.method ?? 'GET',
    url: incoming.url ?? '/',
    headers: incoming.headers as Readonly<Record<string, string | undefined>>,
    body: Buffer.concat(chunks).toString('utf8'),
  });
  const policy =
    answer.body.length > 0 && answer.headers['Content-Type']?.startsWith('text/html')
      ? { 'Content-Security-Policy': studioContentSecurityPolicy(answer.body, sha256Base64) }
      : {};
  outgoing.writeHead(answer.status, { ...answer.headers, ...policy });
  outgoing.end(answer.body);
}
