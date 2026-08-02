/**
 * The credential variables **Continuity itself reads**, in one place (ADR-0041
 * D-D).
 *
 * Four lists named these variables and nothing related them: the reviewed
 * environment refusal in `packages/project`, the git child's strip list in
 * `packages/runtime`, and two more inside the boundary-guard script. They agreed
 * by coincidence rather than by construction, so a fifth credential would have
 * had to be found in four places by whoever added it.
 *
 * **The limit is deliberate: this is not a secret detector.** It names the
 * variables this product reads and nothing else. A consumer's own
 * `AWS_SECRET_ACCESS_KEY` is theirs to reason about, and a refusal that guessed
 * at what looks secret would be a rule nobody could predict.
 *
 * **Every site is this list, or a subset derived from it by a stated rule.** A
 * site that holds a literal copy is the defect; the relation test in
 * `tools/guards/credential-lists.test.ts` refuses one.
 */
export const CONTINUITY_CREDENTIAL_VARIABLES: readonly string[] = [
  // The publish credential (increment 21, ADR-0029 D-G). It is the sharpest of
  // the four: a worker or a child that received it could open a pull request
  // nobody authorized.
  'CONTINUITY_GITHUB_PUBLISH_TOKEN',
  // The tracker credential the poll reads (increment 20, ADR-0028 D-G).
  'CONTINUITY_GITHUB_TOKEN',
  // The ecosystem's own de facto variable, which the poll also accepts.
  'GITHUB_TOKEN',
  // The live inference provider's key (increment 4, ADR-0012).
  'ANTHROPIC_API_KEY',
];

/**
 * Whether leaking this variable into a **git child** could let that child
 * authenticate a git operation.
 *
 * This is the rule that defines the git subset, and it is stated as a rule
 * rather than enumerated so that a fifth provider credential is classified when
 * it is added rather than forgotten. `ANTHROPIC_API_KEY` is false here: no git
 * helper reads it, and it cannot authenticate anything git does.
 */
export function couldAuthenticateGit(variable: string): boolean {
  return variable.includes('GITHUB');
}

/**
 * Whether the variable is **Continuity's own**, rather than one the surrounding
 * ecosystem owns and Continuity merely accepts.
 *
 * `GITHUB_TOKEN` is the ecosystem's: git's credential helpers may read it, CI
 * providers set it, and removing it from a child's environment would break a
 * working setup in order to defend a boundary Continuity does not own.
 */
export function isContinuitysOwn(variable: string): boolean {
  return variable.startsWith('CONTINUITY_');
}
