/**
 * The Studio entry point.
 *
 * Until increment 23 this exported the Stage-0 fixture domain model — a
 * hand-authored scenario library that simulated transitions the runtime cannot
 * produce (`pause`, `resume`, Areas, Context Packs, promotion proposals) and
 * that formed, in the refactor catalog's own words, "a second product model".
 * It was imported by nothing but `apps/studio`, and `apps/studio` now renders
 * this project's real records; so the fixture is retired and this entry point
 * carries the one thing a browser bundle needs (ADR-0031 D-I).
 *
 * What it exports is **types only**. They erase at compile time, so the page
 * carries no byte of this package — which is why the browser bundle cannot
 * become a client of anything, and why the wording rules a test asserts over
 * rendered output are not themselves shipped in the thing being asserted.
 */
export type * from './runtime/studio-snapshot.js';
