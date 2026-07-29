/**
 * The Procedure and Check runtime: three typed executors, the bounded TAP-subset
 * parser they rely on, the answer channels an `agent` step is answered through
 * — routed on the catalog's declared `answered_via`, never on a model id — and
 * the product-owned definitions. Executors report facts and effects; they
 * never write lifecycle state around the Case Engine.
 */
export {
  AgentSubmissionSource,
  type AgentSubmissionSourceOptions,
} from './agent-submission-source.js';
export {
  ANTHROPIC_MESSAGES_ENDPOINT,
  AnthropicMessagesSource,
  type AnthropicMessagesSourceOptions,
} from './anthropic-messages-source.js';
export {
  CatalogRoutedAnswerSource,
  type CatalogRoutedAnswerSourceOptions,
} from './catalog-routed-source.js';
export {
  ChangeMatchesDeclaredScopeCheck,
  CHANGE_MATCHES_DECLARED_SCOPE_ID,
} from './change-scope-check.js';
export { OfficialCheckEvaluators } from './check-evaluators.js';
export {
  CitationsAreGroundedCheck,
  CITATIONS_ARE_GROUNDED_ID,
} from './citations-are-grounded-check.js';
export {
  ChildProcessCommandRunner,
  type ChildProcessCommandRunnerOptions,
} from './command-executor.js';
export { GitCloneWorkspace, type GitCloneWorkspaceOptions } from './delegated-workspace.js';
export {
  DeclaredCommandSucceedsCheck,
  DECLARED_COMMAND_SUCCEEDS_ID,
} from './declared-command-check.js';
export { DeclaredTestPassesCheck, DECLARED_TEST_PASSES_ID } from './declared-test-check.js';
export {
  assertModelsAreCatalogued,
  OfficialDefinitionSource,
  type OfficialDefinitionSourceOptions,
} from './definitions.js';
export {
  gitChildEnvironment,
  runGit,
  STRIPPED_CREDENTIAL_VARIABLES,
  type GitOutcome,
  type RunGitOptions,
} from './git.js';
export {
  GITHUB_PUBLIC_API_BASE,
  GitHubIssuesSource,
  type GitHubIssuesSourceOptions,
} from './github-issues-source.js';
export {
  GitHubPublicationSource,
  type GitHubPublicationSourceOptions,
} from './github-publication.js';
export {
  assertProjectBriefNamespace,
  briefIdentityFromFilename,
  ProjectBriefSource,
  PROJECT_BRIEF_NAMESPACE,
  type AcceptedBriefRecord,
  type BriefIdentity,
  type ProjectBriefSourceOptions,
} from './project-briefs.js';
export {
  assertAcceptableProjectProcedure,
  ProjectDefinitionSource,
  PROJECT_PROCEDURE_NAMESPACE,
  type AcceptedProcedureRecord,
  type ProjectDefinitionSourceOptions,
} from './project-definitions.js';
export {
  RecordedAnswerSource,
  RECORDED_ANSWERS_FILE,
  RECORDED_MODEL_ID,
  type RecordedAnswerSourceOptions,
} from './recorded-answers.js';
export {
  isParseableTap,
  parseTap,
  TapTestReport,
  type TapAssertion,
  type TapPlan,
  type TapReport,
} from './tap.js';
export { GitSourceRevisionReader, type GitSourceRevisionReaderOptions } from './source-revision.js';
