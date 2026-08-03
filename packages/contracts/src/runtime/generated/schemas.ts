// GENERATED FILE — do not edit by hand.
// Source of truth: packages/contracts/schemas/*.schema.json
// Regenerate with `pnpm contracts:generate`; `pnpm contracts:check` fails on drift.

/** A canonical Continuity JSON Schema document, Draft 2020-12. */
export type JsonSchemaDocument = Readonly<Record<string, unknown>>;

/**
 * Every canonical schema, keyed by file name and inlined so that validation
 * works identically in the workspace and inside the published single-file
 * bundle. The `schemas/` directory ships with the package as the public
 * contract; this module is what the runtime actually loads.
 */
export const canonicalSchemas: Readonly<Record<string, JsonSchemaDocument>> = {
  'agent-answer.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/agent-answer.schema.json',
    title: 'AgentAnswer',
    description:
      'The closed, prose-free shape an `agent` step may return. There is no summary field, no explanation field, and no free text of any kind: every string here is a selection from the evidence the step was given, and the grounding Check is what verifies that. An empty selection is a valid answer and a blocking one.',
    type: 'object',
    required: ['cited_assertions'],
    properties: {
      cited_assertions: {
        type: 'array',
        minItems: 0,
        maxItems: 5,
        items: { type: 'string', minLength: 1 },
      },
    },
    additionalProperties: false,
  },
  'case-inspection.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/case-inspection.schema.json',
    title: 'CaseInspection',
    description:
      "The document `continuity inspect case --format json` prints and the Studio snapshot composes from (ADR-0055 D-B). Derived at read time from the ledger and persisted nowhere: the Case record with its two current facts, the Runs and Decisions that name it, what the latest acceptance permits, every Procedure its Runs were bound to with where its authority came from, and each recorded agent answer with its provenance labels. Born versioned at 0.1.0; nothing ever re-reads this document, so there is no historical shape to accept and `schema_version` is a const. 0.2.0 adds `intended_procedure` (ADR-0060 D-B, D-I): the Procedure this Case's author meant its first Run to use, as the ledger recorded it at case.opened. The const moves because the document's shape does; there is still no decoder and no range, and this is the field's whole answer to \"is this a control wearing a schema's clothes?\" — a project that never opens Studio can ask this document a question it could not ask before (D-K).",
    type: 'object',
    required: [
      'schema_version',
      'case_id',
      'title',
      'intended_outcome',
      'acceptance',
      'lifecycle',
      'signal_ids',
      'completion_conditions',
      'created_at',
      'created_by',
      'run_ids',
      'decision_ids',
      'completion',
      'attention',
      'publish_grant',
      'procedures',
      'agent_answers',
    ],
    properties: {
      schema_version: {
        const: '0.2.0',
        description:
          'One version, the one this runtime writes. A derived document nothing decodes back needs no version range and no decoder (ADR-0055 D-B).',
      },
      case_id: { $ref: './common.schema.json#/$defs/entity_id' },
      title: { type: 'string', minLength: 1 },
      intended_outcome: { type: 'string', minLength: 1 },
      acceptance: {
        description: 'Whether a human has accepted this Case, as the projection holds it now.',
        enum: ['proposed', 'accepted'],
      },
      lifecycle: {
        description: 'Whether the Case is still open, as the projection holds it now.',
        enum: ['open', 'completed'],
      },
      signal_ids: {
        type: 'array',
        items: { $ref: './common.schema.json#/$defs/entity_id' },
        minItems: 1,
      },
      completion_conditions: {
        type: 'array',
        items: {
          type: 'object',
          required: ['condition_id', 'statement', 'checks'],
          properties: {
            condition_id: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
            statement: { type: 'string', minLength: 1 },
            checks: {
              type: 'array',
              items: {
                type: 'object',
                required: ['check_id', 'version', 'params'],
                properties: {
                  check_id: { $ref: './common.schema.json#/$defs/definition_id' },
                  version: { $ref: './common.schema.json#/$defs/semantic_version' },
                  params: {
                    type: 'object',
                    description: 'Opaque Check parameters, validated against the Check definition.',
                  },
                },
                additionalProperties: false,
              },
              minItems: 1,
            },
          },
          additionalProperties: false,
        },
        minItems: 1,
      },
      created_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      created_by: { $ref: './common.schema.json#/$defs/actor' },
      acceptance_decision_id: { $ref: './common.schema.json#/$defs/entity_id' },
      intended_procedure: {
        description:
          "The Procedure this Case's author meant its first Run to use, as the ledger recorded it at case.opened (ADR-0060 D-B). Absent means the Case names none, which is the ordinary case and every Case opened before increment 37. It is an intention and never a binding: it decides nothing about the Checks that complete this Case, and once any Run has bound a Procedure that Run is what names the one a next attempt uses (D-C). Not digest-pinned, deliberately.",
        type: 'object',
        required: ['procedure_id', 'version'],
        properties: {
          procedure_id: { $ref: './common.schema.json#/$defs/definition_id' },
          version: { $ref: './common.schema.json#/$defs/semantic_version' },
        },
        additionalProperties: false,
      },
      run_ids: { type: 'array', items: { $ref: './common.schema.json#/$defs/entity_id' } },
      decision_ids: { type: 'array', items: { $ref: './common.schema.json#/$defs/entity_id' } },
      completion: {
        description:
          'Set only by `case.completed`; `null` while the Case is open. Attention is derived, never stored.',
        oneOf: [
          {
            type: 'object',
            required: ['at', 'verified_by'],
            properties: {
              at: { $ref: './common.schema.json#/$defs/iso_date_time' },
              verified_by: { type: 'array', items: { type: 'string', minLength: 1 } },
            },
            additionalProperties: false,
          },
          { type: 'null' },
        ],
      },
      attention: {
        description:
          'Derived from the latest Run and deliberately not a third state: it is a reason, and it names the Run it came from so a reader can go and look (ADR-0024 D-C).',
        oneOf: [
          {
            type: 'object',
            required: ['run_id', 'at', 'reason_code', 'summary'],
            properties: {
              run_id: { $ref: './common.schema.json#/$defs/entity_id' },
              at: { $ref: './common.schema.json#/$defs/iso_date_time' },
              reason_code: {
                type: 'string',
                minLength: 1,
                description:
                  'The reason the latest ended Run left this Case needing a person. Recorded reason codes are constrained by the event envelope; this document reports what the projection derived, verbatim.',
              },
              summary: { type: 'string', minLength: 1 },
            },
            additionalProperties: false,
          },
          { type: 'null' },
        ],
      },
      publish_grant: {
        description:
          'What the latest acceptance permits, in the words it was granted with (ADR-0029 D-B), and whether a Run has used it — derived from the ledger, never stored (ADR-0030 D-H). `null` when the latest acceptance carries no grant, which is the ordinary case.',
        oneOf: [
          {
            type: 'object',
            required: [
              'decision_id',
              'provider',
              'container',
              'scope_entry',
              'permits',
              'standing',
              'spent_by_run_id',
            ],
            properties: {
              decision_id: { $ref: './common.schema.json#/$defs/entity_id' },
              provider: { const: 'github' },
              container: { type: 'string', minLength: 1 },
              scope_entry: { type: 'string', minLength: 1 },
              permits: { type: 'string', minLength: 1 },
              standing: { type: 'string', minLength: 1 },
              spent_by_run_id: {
                oneOf: [{ $ref: './common.schema.json#/$defs/entity_id' }, { type: 'null' }],
              },
            },
            additionalProperties: false,
          },
          { type: 'null' },
        ],
      },
      procedures: {
        description:
          'Every Procedure a Run of this Case was bound to, with where its authority came from. A consumer-owned definition names its acceptance, because a project Procedure runs on the authority of a Decision a human recorded on a day.',
        type: 'array',
        items: {
          type: 'object',
          required: [
            'id',
            'version',
            'digest',
            'provenance',
            'provenance_note',
            'accepted_at',
            'acceptance_decision_id',
          ],
          properties: {
            id: { $ref: './common.schema.json#/$defs/definition_id' },
            version: { $ref: './common.schema.json#/$defs/semantic_version' },
            digest: { $ref: './common.schema.json#/$defs/sha256_digest' },
            provenance: { enum: ['project', 'product'] },
            provenance_note: { type: 'string', minLength: 1 },
            accepted_at: {
              oneOf: [{ $ref: './common.schema.json#/$defs/iso_date_time' }, { type: 'null' }],
            },
            acceptance_decision_id: {
              oneOf: [{ $ref: './common.schema.json#/$defs/entity_id' }, { type: 'null' }],
            },
          },
          additionalProperties: false,
        },
      },
      agent_answers: {
        description:
          'Provenance display for every recorded inference answer (ADR-0017): who answered as the current catalog describes it, what the submitting agent reported unverified, what was requested advisorily, and which catalog version resolved it. The labels travel with the data, so no surface can show a reported model as a verified one.',
        type: 'array',
        items: {
          type: 'object',
          required: [
            'run_id',
            'step_id',
            'answered_by',
            'provenance',
            'requested',
            'catalog_version',
          ],
          properties: {
            run_id: { $ref: './common.schema.json#/$defs/entity_id' },
            step_id: { type: 'string', minLength: 1 },
            answered_by: {
              type: 'object',
              required: ['id', 'label'],
              properties: {
                id: { type: 'string', minLength: 1 },
                label: { type: 'string', minLength: 1 },
              },
              additionalProperties: false,
            },
            provenance: {
              oneOf: [
                {
                  type: 'object',
                  required: [
                    'submitted_by',
                    'reported_model_id',
                    'reported_model_note',
                    'submitted_at',
                  ],
                  properties: {
                    submitted_by: { $ref: './common.schema.json#/$defs/actor' },
                    reported_model_id: { type: 'string', minLength: 1 },
                    reported_model_note: { type: 'string', minLength: 1 },
                    submitted_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
                  },
                  additionalProperties: false,
                },
                { type: 'null' },
              ],
            },
            requested: {
              oneOf: [
                {
                  type: 'object',
                  required: ['catalog_id', 'effort', 'note'],
                  properties: {
                    catalog_id: { type: 'string', minLength: 1 },
                    effort: { $ref: './common.schema.json#/$defs/effort' },
                    note: { type: 'string', minLength: 1 },
                  },
                  additionalProperties: false,
                },
                { type: 'null' },
              ],
            },
            catalog_version: {
              oneOf: [
                {
                  type: 'object',
                  required: ['version', 'note'],
                  properties: {
                    version: { $ref: './common.schema.json#/$defs/semantic_version' },
                    note: { type: 'string', minLength: 1 },
                  },
                  additionalProperties: false,
                },
                { type: 'null' },
              ],
            },
          },
          additionalProperties: false,
        },
      },
    },
    additionalProperties: false,
  },
  'case-proposal.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/case-proposal.schema.json',
    title: 'CaseProposal',
    description:
      'A consumer-authored Case document: the intended outcome and the completion conditions that define done, each naming the Checks that decide it. `continuity case open --from` validates it, resolves every named Check and its parameters against the Check definition, and opens a Case from it. Unlike a Procedure definition it is not digest-pinned: it is copied into the ledger once at case.opened, and the ledger record is authoritative from that moment. The lifecycle fields a Case also has — its id, stage, originating Signal, and authorship — are supplied by the command, not by this document.',
    type: 'object',
    required: ['title', 'intended_outcome', 'completion_conditions'],
    properties: {
      title: { type: 'string', minLength: 1 },
      intended_outcome: { type: 'string', minLength: 1 },
      intended_procedure: {
        description:
          "The Procedure this Case's author means its first Run to use (ADR-0060 D-B). Optional, and absent is the ordinary case. It is an intention a person wrote down and a person accepted, in the same register as `intended_outcome` beside it — never a binding: a Case has no Procedure, every Run binds its own, and a Run that has happened is the only thing that ever names one afterwards (D-C). It is deliberately **not** digest-pinned. A digest here would make it a pin, and the pin already exists on the Decision that accepted the Procedure; two pins are two authorities that can disagree. Nothing validates that this resolves at open time — opening is authorship, and a Procedure may be accepted after a Case is opened — so a reference that stops resolving is never repaired and never becomes false, because what it records is an intention (D-H).",
        type: 'object',
        required: ['procedure_id', 'version'],
        properties: {
          procedure_id: { $ref: './common.schema.json#/$defs/definition_id' },
          version: { $ref: './common.schema.json#/$defs/semantic_version' },
        },
        additionalProperties: false,
      },
      completion_conditions: {
        type: 'array',
        items: {
          type: 'object',
          required: ['condition_id', 'statement', 'checks'],
          properties: {
            condition_id: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
            statement: { type: 'string', minLength: 1 },
            checks: {
              type: 'array',
              items: {
                type: 'object',
                required: ['check_id', 'version', 'params'],
                properties: {
                  check_id: { $ref: './common.schema.json#/$defs/definition_id' },
                  version: { $ref: './common.schema.json#/$defs/semantic_version' },
                  params: {
                    type: 'object',
                    description: 'Opaque Check parameters, validated against the Check definition.',
                  },
                },
                additionalProperties: false,
              },
              minItems: 1,
            },
          },
          additionalProperties: false,
        },
        minItems: 1,
      },
    },
    additionalProperties: false,
  },
  'case-through-0-3.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/case-through-0-3.schema.json',
    title: 'CaseThrough03',
    description:
      'The Case as the first epoch recorded it: one fused `stage` enum. Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0.',
    type: 'object',
    required: [
      'case_id',
      'title',
      'intended_outcome',
      'stage',
      'signal_ids',
      'completion_conditions',
      'created_at',
      'created_by',
    ],
    properties: {
      case_id: { $ref: './common.schema.json#/$defs/entity_id' },
      title: { type: 'string', minLength: 1 },
      intended_outcome: { type: 'string', minLength: 1 },
      stage: { enum: ['proposed', 'ready', 'running', 'complete', 'blocked'] },
      signal_ids: {
        type: 'array',
        items: { $ref: './common.schema.json#/$defs/entity_id' },
        minItems: 1,
      },
      completion_conditions: {
        type: 'array',
        items: {
          type: 'object',
          required: ['condition_id', 'statement', 'checks'],
          properties: {
            condition_id: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
            statement: { type: 'string', minLength: 1 },
            checks: {
              type: 'array',
              items: {
                type: 'object',
                required: ['check_id', 'version', 'params'],
                properties: {
                  check_id: { $ref: './common.schema.json#/$defs/definition_id' },
                  version: { $ref: './common.schema.json#/$defs/semantic_version' },
                  params: {
                    type: 'object',
                    description: 'Opaque Check parameters, validated against the Check definition.',
                  },
                },
                additionalProperties: false,
              },
              minItems: 1,
            },
          },
          additionalProperties: false,
        },
        minItems: 1,
      },
      created_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      created_by: { $ref: './common.schema.json#/$defs/actor' },
      acceptance_decision_id: { $ref: './common.schema.json#/$defs/entity_id' },
    },
    additionalProperties: false,
  },
  'case.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/case.schema.json',
    title: 'Case',
    description:
      'The primary unit of reviewable work. Every completion condition names the Checks that verify it: an unverifiable completion condition is a validation error. The Case carries two facts, acceptance and lifecycle, and never a fused status word (ADR-0024 D-C).',
    type: 'object',
    required: [
      'case_id',
      'title',
      'intended_outcome',
      'acceptance',
      'lifecycle',
      'signal_ids',
      'completion_conditions',
      'created_at',
      'created_by',
    ],
    properties: {
      case_id: { $ref: './common.schema.json#/$defs/entity_id' },
      title: { type: 'string', minLength: 1 },
      intended_outcome: { type: 'string', minLength: 1 },
      acceptance: {
        description:
          'Whether a human has accepted this Case. One of the two facts the fused stage mixed (ADR-0024 D-C). `rejected` and `cancelled` are deliberately absent: no shipped transition can produce either, and a value no event can set is dead vocabulary.',
        enum: ['proposed', 'accepted'],
      },
      lifecycle: {
        description:
          'Whether the Case is still open or has completed. A Run whose verification failed leaves the Case `open` by construction — invariant 5 made structural. Attention is derived in projection from the latest Run, never persisted as a stage.',
        enum: ['open', 'completed'],
      },
      signal_ids: {
        type: 'array',
        items: { $ref: './common.schema.json#/$defs/entity_id' },
        minItems: 1,
      },
      completion_conditions: {
        type: 'array',
        items: {
          type: 'object',
          required: ['condition_id', 'statement', 'checks'],
          properties: {
            condition_id: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
            statement: { type: 'string', minLength: 1 },
            checks: {
              type: 'array',
              items: {
                type: 'object',
                required: ['check_id', 'version', 'params'],
                properties: {
                  check_id: { $ref: './common.schema.json#/$defs/definition_id' },
                  version: { $ref: './common.schema.json#/$defs/semantic_version' },
                  params: {
                    type: 'object',
                    description: 'Opaque Check parameters, validated against the Check definition.',
                  },
                },
                additionalProperties: false,
              },
              minItems: 1,
            },
          },
          additionalProperties: false,
        },
        minItems: 1,
      },
      created_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      created_by: { $ref: './common.schema.json#/$defs/actor' },
      acceptance_decision_id: { $ref: './common.schema.json#/$defs/entity_id' },
      intended_procedure: {
        description:
          "The Procedure this Case's author meant its first Run to use, copied verbatim from the committed proposal at case.opened (ADR-0060 D-B). Optional, and absent on every Case opened before increment 37 and on every Case opened from the single-condition flag form. It is an intention, in the same register as `intended_outcome`, and never a binding: the Case has no Procedure, and once any Run of this Case has bound one, that Run is what names the Procedure a next attempt uses (D-C). Not digest-pinned, deliberately — the pin lives on the Decision that accepted the Procedure, and a second pin would be a second authority.",
        type: 'object',
        required: ['procedure_id', 'version'],
        properties: {
          procedure_id: { $ref: './common.schema.json#/$defs/definition_id' },
          version: { $ref: './common.schema.json#/$defs/semantic_version' },
        },
        additionalProperties: false,
      },
    },
    additionalProperties: false,
  },
  'check-definition.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/check-definition.schema.json',
    title: 'CheckDefinition',
    description: 'A versioned verification rule, immutable by id and version.',
    type: 'object',
    required: [
      'schema_version',
      'check_id',
      'version',
      'title',
      'provenance',
      'evidence_source',
      'params_schema',
    ],
    properties: {
      schema_version: { enum: ['0.1.0', '0.2.0', '0.3.0'] },
      check_id: { $ref: './common.schema.json#/$defs/definition_id' },
      version: { $ref: './common.schema.json#/$defs/semantic_version' },
      title: { type: 'string', minLength: 1 },
      provenance: { enum: ['product', 'project'] },
      evidence_source: {
        description:
          'What the Check reads. `preceding-command-stdout` is a bounded report a declared command printed; `preceding-agent-answer` is a validated answer an inference step recorded; `preceding-delegation-diff` is the change list the nearest preceding delegation step recorded, computed by the runner with bounded read-only git commands after the worker exited — never anything the worker said about its own work. 0.3.0 adds the third value and nothing else (ADR-0035 D-D).',
        enum: ['preceding-command-stdout', 'preceding-agent-answer', 'preceding-delegation-diff'],
      },
      params_schema: { type: 'object' },
      description: {
        type: 'string',
        minLength: 1,
        description:
          'What the Check reads and what it does not — the honest limit, carried by the definition itself so every surface that shows the Check can quote it.',
      },
    },
    additionalProperties: false,
  },
  'check-result.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/check-result.schema.json',
    title: 'CheckResult',
    description:
      'The evaluated result of one Check, with its Proof references and bounded reason code.',
    type: 'object',
    required: [
      'result_id',
      'check_id',
      'version',
      'digest',
      'name',
      'status',
      'completion_condition_ids',
      'params',
      'proof',
      'duration_ms',
      'reason_code',
      'detail',
    ],
    properties: {
      result_id: { $ref: './common.schema.json#/$defs/entity_id' },
      check_id: { $ref: './common.schema.json#/$defs/definition_id' },
      version: { $ref: './common.schema.json#/$defs/semantic_version' },
      digest: { $ref: './common.schema.json#/$defs/sha256_digest' },
      name: { type: 'string', minLength: 1 },
      status: { enum: ['passed', 'failed'] },
      completion_condition_ids: { type: 'array', items: { type: 'string' }, minItems: 1 },
      params: { type: 'object' },
      proof: { type: 'array', items: { $ref: './evidence-reference.schema.json' }, minItems: 1 },
      duration_ms: { type: 'integer', minimum: 0 },
      reason_code: { $ref: './common.schema.json#/$defs/reason_code' },
      detail: { type: 'string', minLength: 1 },
    },
    additionalProperties: false,
  },
  'command-spec.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/command-spec.schema.json',
    title: 'CommandSpec',
    description:
      'A declared consumer command, executed as an argv array and never as a shell string.',
    type: 'object',
    required: ['argv', 'timeout_ms', 'max_output_bytes', 'env_allowlist'],
    properties: {
      argv: { type: 'array', items: { type: 'string', minLength: 1 }, minItems: 1 },
      timeout_ms: { type: 'integer', minimum: 1000, maximum: 3600000 },
      max_output_bytes: { type: 'integer', minimum: 1024, maximum: 67108864 },
      env_allowlist: { type: 'array', items: { type: 'string', pattern: '^[A-Z][A-Z0-9_]*$' } },
      worker_model: {
        description:
          "The model tier and effort a human reviewed for this binding when it is used as a delegated worker, and the reason they wrote for choosing it (ADR-0058 D-A). OPTIONAL, and absence is the ordinary case: a binding that declares none has nothing supplied to it, and its environment is exactly what it always was.\n\nIt is a BINDING and not a fact. A fact says what the project's declaration held when a person read it, and no Run consults one; this is resolved against the accepted Profile at the moment a Run starts, so accepting it changes what every accepted Procedure naming this binding will execute at the next Run, and no Procedure is re-accepted (wording rule 18, which needed nothing new to say it).\n\nWHAT IT IS NOT. It is not enforcement: Continuity spawns the consumer's declared command and is never the caller of the model, and enforcing a per-step model and billing to the answering agent's own subscription are mutually exclusive (ADR-0012). It is not a report: nothing the worker prints is ever read back, so unlike an externally answered inference step there is not even a self-reported model id to label. THE RECORD SAYS WHAT WAS ASKED FOR, AND NOTHING AT ALL SAYS WHAT RAN.\n\nHow it reaches the worker: through two named environment variables and nothing else. Continuity composes no argv, learns no vendor's flag spelling, and never branches on a catalog id — the mapping from a supplied value to a command line is the consumer's own script, forever, which is what keeps the product from becoming dependent on one vendor's CLI.\n\nThe role-named `test` binding may never carry one, for ADR-0025 refusal 2's reason: it is the TAP-checked binding, reviewed for running a suite. Neither may a binding any accepted Procedure names as a `command_ref`.",
        type: 'object',
        required: ['selection', 'justification'],
        properties: {
          selection: {
            $ref: './common.schema.json#/$defs/model_selection',
            description:
              "The catalog tier and the effort, in the shape an agent step's selection already uses — reused unchanged, so the two cannot drift into two shapes. The `catalog_id` names a TIER and not a generation (ADR-0017 D1); the entry it resolves to is read for exactly two things, its identity and its `answered_via.wire_model_id`, and never for its channel: a channel says how an inference step is answered, and a delegated worker answers none. An entry that declares no `wire_model_id` resolves to no concrete model and is refused by name.",
          },
          justification: {
            description:
              "One line: why this is the cheapest tier adequate to the work (ADR-0007). It is REQUIRED whenever a selection is present, because a selection with no named reason is exactly what that rule refuses. Unlike an agent step's justification, which the product authors and versions with a Procedure, this one is written by the person who binds the command and is reviewed with it. It stays in the Profile and never enters a Run record: it is a reason for a binding rather than an observation of a Run, and a second copy could disagree with the accepted one.",
            type: 'string',
            minLength: 1,
          },
        },
        additionalProperties: false,
      },
    },
    additionalProperties: false,
  },
  'common.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/common.schema.json',
    title: 'ContinuityCommon',
    description: 'Shared primitive definitions referenced by the canonical Continuity schemas.',
    $defs: {
      iso_date_time: { type: 'string', format: 'date-time' },
      entity_id: { type: 'string', pattern: '^[a-z][a-z0-9-]*-[0-9a-f]{12}$' },
      sha256_digest: { type: 'string', pattern: '^sha256:[0-9a-f]{64}$' },
      semantic_version: { type: 'string', pattern: '^\\d+\\.\\d+\\.\\d+$' },
      effort: { enum: ['low', 'medium', 'high', 'xhigh', 'max'] },
      trace_id: { type: 'string', pattern: '^[0-9a-f]{32}$' },
      actor: { type: 'string', minLength: 1 },
      correlation_id: { type: 'string', minLength: 1 },
      definition_id: { type: 'string', pattern: '^[a-z][a-z0-9-]*\\.[a-z][a-z0-9-]*$' },
      reason_code: {
        enum: [
          'reviewed-and-accepted',
          'matches-observed-facts',
          'outcome-agreed',
          'scope-confirmed',
          'check-passed',
          'test-failed',
          'test-skipped',
          'test-missing',
          'report-unparseable',
          'output-truncated',
          'checks-passed',
          'check-failed',
          'command-failed',
          'step-timeout',
          'process-exit-detected',
          'mode-forbids-mutation',
          'duplicate-fingerprint',
          'citations-empty',
          'citation-ungrounded',
          'agent-unavailable',
          'agent-answer-invalid',
          'model-mismatch',
          'workspace-boundary-crossed',
          'change-missing',
          'change-out-of-scope',
          'candidate-artifact-not-stored',
          'candidate-artifact-missing',
          'candidate-artifact-altered',
          'candidate-artifact-unverifiable',
          'candidate-base-revision-missing',
          'publication-unsettled',
          'other',
        ],
      },
      answer_provenance: {
        description:
          "Who supplied an externally answered step's answer. The reported model id is the submitter's own claim: Continuity cannot verify what model an external agent ran, and every surface that shows it says 'reported, not verified'. Trust in the answer comes from the grounding Check, not from this block.",
        type: 'object',
        required: ['submitted_by', 'reported_model_id', 'submitted_at'],
        properties: {
          submitted_by: { $ref: '#/$defs/actor' },
          reported_model_id: { type: 'string', minLength: 1 },
          submitted_at: { $ref: '#/$defs/iso_date_time' },
        },
        additionalProperties: false,
      },
      model_selection: {
        description:
          "A catalog model id and an effort, as one declaration. Used both for the binding selection a Procedure's agent step declares and for the advisory request an externally answered step may carry.",
        type: 'object',
        required: ['catalog_id', 'effort'],
        properties: {
          catalog_id: { $ref: '#/$defs/definition_id' },
          effort: { $ref: '#/$defs/effort' },
        },
        additionalProperties: false,
      },
      external_ref: {
        description:
          "Where an observed Signal came from, in a provider's own terms (ADR-0028 D-D). It is an origin and nothing else: it confers no authority, names no Case, and is never accepted scope. Two of its fields are immutable and two are not, and the difference is the whole point — `item_id` is the provider's own immutable object identity and is what a fingerprint is built from, while `container` and `display_key` are mutable display values a rename or a renumber may change. Every field is required and the object is closed, so what the catalog defers (a connection identity, a tenant, a role vocabulary, a provider revision token) has nowhere to land.",
        type: 'object',
        required: [
          'provider',
          'container',
          'item_id',
          'display_key',
          'url',
          'observed_content_digest',
        ],
        properties: {
          provider: {
            description:
              'One value. A second provider is an explicit later decision, never an accident.',
            enum: ['github'],
          },
          container: {
            description:
              'The repository the human named, as `<owner>/<repo>`. Display, and mutable: a rename changes it and changes nothing else.',
            type: 'string',
            minLength: 1,
          },
          item_id: {
            description:
              "The provider's immutable node id. This is the identity: the fingerprint is built from it alone, so an edit, a rename, or a renumber is still the same ask.",
            type: 'string',
            minLength: 1,
          },
          display_key: {
            description:
              'The issue number as a string. Mutable and labelled as such on every surface that shows it.',
            type: 'string',
            minLength: 1,
          },
          url: {
            description:
              'Display and navigation only. Nothing resolves it, and nothing reads it back.',
            type: 'string',
            minLength: 1,
          },
          observed_content_digest: {
            description:
              'A digest over the material fields the provider reported (title and body), canonically joined. It makes a content change detectable without the content ever being stored: the body never leaves the adapter, and the tracker owns the current text.',
            $ref: '#/$defs/sha256_digest',
          },
        },
        additionalProperties: false,
      },
      capture_policy: { enum: ['minimal', 'standard', 'diagnostic'] },
      project_mode: { enum: ['observe', 'guide', 'execute'] },
    },
  },
  'composed-context.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/composed-context.schema.json',
    title: 'ComposedContext',
    description:
      'The immutable record of exactly what one `agent` step was given: the slices by label and byte count, the exclusions with their reasons, and a declared token estimate. It records what was composed, never the bytes themselves.',
    type: 'object',
    required: [
      'objective',
      'scope_area_ids',
      'packs',
      'included',
      'excluded',
      'est_tokens',
      'rationale',
    ],
    properties: {
      objective: { type: 'string', minLength: 1 },
      scope_area_ids: {
        description: 'Areas are deferred, so this is always empty in this version.',
        type: 'array',
        items: { type: 'string', minLength: 1 },
      },
      packs: {
        description: 'Context Packs are deferred, so this is always empty in this version.',
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'layer'],
          properties: {
            id: { type: 'string', minLength: 1 },
            layer: { enum: ['core', 'extension', 'project'] },
          },
          additionalProperties: false,
        },
      },
      included: {
        type: 'array',
        items: {
          type: 'object',
          required: ['type', 'label', 'bytes'],
          properties: {
            type: { type: 'string', minLength: 1 },
            label: { type: 'string', minLength: 1 },
            bytes: { type: 'integer', minimum: 0 },
          },
          additionalProperties: false,
        },
      },
      excluded: {
        type: 'array',
        items: {
          type: 'object',
          required: ['label', 'reason'],
          properties: {
            label: { type: 'string', minLength: 1 },
            reason: { type: 'string', minLength: 1 },
          },
          additionalProperties: false,
        },
      },
      est_tokens: {
        description:
          'A declared estimate derived from the included byte count. It is labelled an estimate wherever it is shown and is never multiplied by anything. It covers the composed slices only: a provider counts the whole message it receives and reports a higher input-token count.',
        type: 'integer',
        minimum: 0,
      },
      rationale: { type: 'string', minLength: 1 },
    },
    additionalProperties: false,
  },
  'decision.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/decision.schema.json',
    title: 'Decision',
    description:
      'A durable statement of human authority. Only approved Decisions are recorded in this version; rejection is deferred.',
    type: 'object',
    required: [
      'decision_id',
      'kind',
      'status',
      'target',
      'basis',
      'scope',
      'requested_by',
      'requested_at',
      'actor',
      'decided_at',
      'summary',
      'reason_code',
    ],
    properties: {
      decision_id: { $ref: './common.schema.json#/$defs/entity_id' },
      kind: {
        enum: ['profile-change', 'case-acceptance', 'procedure-acceptance', 'brief-acceptance'],
      },
      status: { enum: ['approved'] },
      target: {
        type: 'object',
        required: ['type', 'id'],
        properties: {
          type: { enum: ['project-profile', 'case', 'procedure-definition', 'brief'] },
          id: { type: 'string', minLength: 1 },
        },
        additionalProperties: false,
      },
      basis: {
        type: 'object',
        required: ['id', 'version'],
        properties: {
          id: { enum: ['human-review'] },
          version: { $ref: './common.schema.json#/$defs/semantic_version' },
        },
        additionalProperties: false,
      },
      scope: { type: 'array', items: { type: 'string', minLength: 1 }, minItems: 1 },
      requested_by: { $ref: './common.schema.json#/$defs/actor' },
      requested_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      actor: { $ref: './common.schema.json#/$defs/actor' },
      decided_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      summary: { type: 'string', minLength: 1 },
      reason_code: { $ref: './common.schema.json#/$defs/reason_code' },
    },
    additionalProperties: false,
  },
  'event-brief-accepted.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-brief-accepted.schema.json',
    title: 'BriefAcceptedData',
    description:
      'A consumer-owned Brief — the Markdown a delegated worker is given — reviewed and accepted by a human. The digest pins the exact bytes that were reviewed: the Brief loads afterwards only while the file still hashes to it, and an edit refuses by name. Continuity never writes a Brief; acceptance writes this record and nothing else. The Brief is the only free text that reaches a worker, and it is system-input: nothing a worker prints ever becomes an instruction, a parameter, or a change to what Continuity does next.',
    type: 'object',
    required: [
      'brief_id',
      'version',
      'provenance',
      'brief_digest',
      'bytes',
      'decision_id',
      'accepted_at',
    ],
    properties: {
      brief_id: { $ref: './common.schema.json#/$defs/definition_id' },
      version: { $ref: './common.schema.json#/$defs/semantic_version' },
      provenance: {
        description:
          "Only `project` exists: a Brief is always the consumer's, committed in the consumer's own tree. The product ships none.",
        enum: ['project'],
      },
      brief_digest: { $ref: './common.schema.json#/$defs/sha256_digest' },
      bytes: {
        description:
          "The size of the reviewed bytes. The Brief's text is deliberately not carried here: unlike the Profile (ADR-0024 D-F), which is small and whose reconstruction the acceptance-completion rule needs, a Brief is free text a consumer commits in git and can carry kilobytes per acceptance. The digest is what binds it.",
        type: 'integer',
        minimum: 1,
      },
      decision_id: { $ref: './common.schema.json#/$defs/entity_id' },
      accepted_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
    },
    additionalProperties: false,
  },
  'event-case-accepted.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-case-accepted.schema.json',
    title: 'CaseAcceptedData',
    type: 'object',
    required: ['case_id', 'decision_id', 'accepted_at'],
    properties: {
      case_id: { $ref: './common.schema.json#/$defs/entity_id' },
      decision_id: { $ref: './common.schema.json#/$defs/entity_id' },
      accepted_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
    },
    additionalProperties: false,
  },
  'event-case-blocked.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-case-blocked.schema.json',
    title: 'CaseBlockedData',
    type: 'object',
    required: ['case_id', 'run_id', 'blocked_at', 'reason_code', 'summary'],
    properties: {
      case_id: { $ref: './common.schema.json#/$defs/entity_id' },
      run_id: { $ref: './common.schema.json#/$defs/entity_id' },
      blocked_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      reason_code: { $ref: './common.schema.json#/$defs/reason_code' },
      summary: { type: 'string', minLength: 1 },
    },
    additionalProperties: false,
    description:
      'A Case was blocked, under the vocabulary the first epoch used. Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0. The engine no longer emits it: a Run whose verification failed leaves its Case open, and attention is derived in projection (ADR-0024 D-C).',
  },
  'event-case-completed.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-case-completed.schema.json',
    title: 'CaseCompletedData',
    type: 'object',
    required: ['case_id', 'run_id', 'completed_at', 'verified_by'],
    properties: {
      case_id: { $ref: './common.schema.json#/$defs/entity_id' },
      run_id: { $ref: './common.schema.json#/$defs/entity_id' },
      completed_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      verified_by: {
        type: 'array',
        items: { $ref: './common.schema.json#/$defs/entity_id' },
        minItems: 1,
      },
    },
    additionalProperties: false,
  },
  'event-case-opened-through-0-3.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-case-opened-through-0-3.schema.json',
    title: 'CaseOpenedDataThrough03',
    description:
      'Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0.',
    type: 'object',
    required: ['case'],
    properties: { case: { $ref: './case-through-0-3.schema.json' } },
    additionalProperties: false,
  },
  'event-case-opened.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-case-opened.schema.json',
    title: 'CaseOpenedData',
    type: 'object',
    required: ['case'],
    properties: { case: { $ref: './case.schema.json' } },
    additionalProperties: false,
  },
  'event-check-evaluated.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-check-evaluated.schema.json',
    title: 'CheckEvaluatedData',
    type: 'object',
    required: ['run_id', 'case_id', 'step_id', 'result'],
    properties: {
      run_id: { $ref: './common.schema.json#/$defs/entity_id' },
      case_id: { $ref: './common.schema.json#/$defs/entity_id' },
      step_id: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
      result: { $ref: './check-result.schema.json' },
    },
    additionalProperties: false,
  },
  'event-decision-recorded.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-decision-recorded.schema.json',
    title: 'DecisionRecordedData',
    type: 'object',
    required: ['decision'],
    properties: { decision: { $ref: './decision.schema.json' } },
    additionalProperties: false,
  },
  'event-envelope.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-envelope.schema.json',
    title: 'EventEnvelope',
    description:
      "One accepted domain event. The ledger persists one transition per line — the complete list of envelopes one append accepted — and `seq` is assigned by the ledger and is monotonic across transitions (ADR-0024 D-B). The vocabulary is scoped by version: an event validates against the shape its own epoch wrote, so historical events stay valid forever without the current vocabulary having to admit retired names. The rule that decides whether a shape is frozen or widened (ADR-0025): a change that retires or alters an existing field freezes the old shape as its own `-through-<version>` schema; a purely additive change widens the current shape's version range instead, because nothing becomes unreadable and nothing retired becomes writable. 0.5.0 is additive throughout — `brief.accepted`, the `delegation` executor, and the fields a delegated run records. 0.6.0 is additive too, and is one field: the optional `external_ref` a polled Signal carries (ADR-0028 D-D). By the rule above it moves the version because `envelope_signal_captured` is version-ranged and reaches it; because nothing is retired or altered, no shape freezes and every writable range simply widens. 0.7.0 is additive again and is the minimal external effect (ADR-0029 D-F): a `publish` executor value, the optional `publication_result` carrying an effect's three facts, and one further `effects[].type` value, all reachable from `envelope_run_step_completed`, whose `schema_version` is version-ranged. The same rule fires, the same way: nothing is retired or altered, so no shape freezes and every writable range widens once more. 0.8.0 is additive again and is durable Run resumption (ADR-0034 D-O): the optional `resumes_run_id` a Run record may carry, reachable from `envelope_run_started`, and the optional `replayed_from` a replayed step carries, reachable from `envelope_run_step_completed` — both of those branches are version-ranged, so the rule says the version moves, and it moved. Purely additive once more: no shape freezes, every 0.4.0–0.7.0 event stays valid and stays exactly what it was, no ledger is converted, and the one existing seam stays one. 0.9.0 is additive again and is one optional object (ADR-0036 D-D): `publication_result.observed.base_branch`, what the provider reported at the base branch at the moment of publishing and what this repository could say about the relationship between that revision and the one the candidate was built on. It is reachable from `envelope_run_step_completed`, whose `schema_version` is version-ranged, so the rule fires exactly as it did at 0.7.0 and for the same branch. Purely additive once more: no shape freezes, every 0.4.0–0.8.0 event stays valid and stays exactly what it was, no ledger is converted, and the one existing seam stays one. 0.10.0 is additive again and is one optional object (ADR-0039 D-F and D-G, implemented by ADR-0046): `delegation_result.candidate`, the identity of the candidate a delegation produced and of the durable artifact it survives in. It is reachable from `envelope_run_step_completed`, whose `schema_version` is version-ranged, so the rule fires exactly as it did at 0.7.0, 0.8.0 and 0.9.0 and for the same branch. Purely additive once more: no shape freezes, every 0.4.0–0.9.0 event stays valid and stays exactly what it was, no ledger is converted, and the one existing seam stays one. 0.11.0 is additive again and is publication reconciliation (ADR-0047 D-D and D-J): the optional `publication_result.observed.already_held`, what the provider already held for this candidate identity before the act began, and one relaxation — `act.push` now requires only `attempted`, because an act that finds its branch already there pushes nothing and therefore has no host, refspec, claim or duration to report. Both are reachable from `envelope_run_step_completed`, whose `schema_version` is version-ranged, so the rule fires exactly as it did at 0.7.0, 0.8.0, 0.9.0 and 0.10.0 and for the same branch. Purely additive once more — a relaxed `required` list admits new records without invalidating one old one: no shape freezes, every 0.4.0–0.10.0 event stays valid and stays exactly what it was, no ledger is converted, and the one existing seam stays one. 0.12.0 is additive again and is the worker declaration entering the record (ADR-0058 D-A, D-F): the optional `delegation_result.worker_model`, the tier and effort a human reviewed for the binding together with the concrete model id the runner put in the worker's environment, and the Project Profile's own move to 0.2.0, which the acceptance event embeds. **Two** version-ranged branches reach the change this time rather than one — `envelope_run_step_completed` and `envelope_profile_accepted` — so the rule fires exactly as it did at 0.7.0 through 0.11.0, for two branches at once. Purely additive once more: no shape freezes, every 0.4.0–0.11.0 event stays valid and stays exactly what it was, no ledger is converted, and the one existing seam stays one. What the new object records is what was **asked for**: the runner supplied a value to a process it does not call the model for, and nothing in this record, or anywhere else, says the worker ran on it. 0.13.0 is additive again and is one optional object (ADR-0060 D-B, D-I): `intended_procedure` on the Case record — the Procedure a Case's author means its first Run to use, named by id and version and never pinned by digest. It is reachable from `envelope_case_opened`, whose `schema_version` is version-ranged, so the rule fires exactly as it did at 0.7.0 through 0.12.0, for one branch this time. Purely additive once more: no shape freezes, `case-through-0-3` is untouched, every 0.4.0–0.12.0 event stays valid and stays exactly what it was, no ledger is converted, and the one existing seam stays one. What the new object records is an **intention** rather than a binding: no Run is bound by it, and every Run that has happened keeps naming its own Procedure.",
    type: 'object',
    required: [
      'schema_version',
      'seq',
      'event_id',
      'at',
      'type',
      'actor',
      'correlation_id',
      'causation_id',
      'trace_id',
      'data',
    ],
    properties: {
      schema_version: {
        enum: [
          '0.1.0',
          '0.2.0',
          '0.3.0',
          '0.4.0',
          '0.5.0',
          '0.6.0',
          '0.7.0',
          '0.8.0',
          '0.9.0',
          '0.10.0',
          '0.11.0',
          '0.12.0',
          '0.13.0',
        ],
      },
      seq: { type: 'integer', minimum: 1 },
      event_id: { $ref: './common.schema.json#/$defs/entity_id' },
      at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      type: {
        enum: [
          'decision.recorded',
          'profile.accepted',
          'procedure.accepted',
          'brief.accepted',
          'signal.accepted',
          'signal.captured',
          'signal.deduplicated',
          'case.opened',
          'case.accepted',
          'run.started',
          'run.step.completed',
          'check.evaluated',
          'run.completed',
          'run.failed',
          'run.interrupted',
          'case.completed',
          'case.blocked',
        ],
      },
      actor: { $ref: './common.schema.json#/$defs/actor' },
      correlation_id: { $ref: './common.schema.json#/$defs/correlation_id' },
      causation_id: { $ref: './common.schema.json#/$defs/correlation_id' },
      trace_id: { $ref: './common.schema.json#/$defs/trace_id' },
      data: { type: 'object' },
    },
    additionalProperties: false,
    oneOf: [
      { $ref: '#/$defs/envelope_decision_recorded' },
      { $ref: '#/$defs/envelope_profile_accepted_through_0_3' },
      { $ref: '#/$defs/envelope_profile_accepted' },
      { $ref: '#/$defs/envelope_procedure_accepted' },
      { $ref: '#/$defs/envelope_brief_accepted' },
      { $ref: '#/$defs/envelope_signal_accepted_through_0_3' },
      { $ref: '#/$defs/envelope_signal_captured' },
      { $ref: '#/$defs/envelope_signal_deduplicated' },
      { $ref: '#/$defs/envelope_case_opened_through_0_3' },
      { $ref: '#/$defs/envelope_case_opened' },
      { $ref: '#/$defs/envelope_case_accepted' },
      { $ref: '#/$defs/envelope_run_started_through_0_3' },
      { $ref: '#/$defs/envelope_run_started' },
      { $ref: '#/$defs/envelope_run_step_completed_through_0_3' },
      { $ref: '#/$defs/envelope_run_step_completed' },
      { $ref: '#/$defs/envelope_check_evaluated' },
      { $ref: '#/$defs/envelope_run_completed_through_0_3' },
      { $ref: '#/$defs/envelope_run_completed' },
      { $ref: '#/$defs/envelope_run_failed' },
      { $ref: '#/$defs/envelope_run_interrupted' },
      { $ref: '#/$defs/envelope_case_completed' },
      { $ref: '#/$defs/envelope_case_blocked_through_0_3' },
    ],
    $defs: {
      envelope_decision_recorded: {
        type: 'object',
        properties: {
          type: { const: 'decision.recorded' },
          data: { $ref: './event-decision-recorded.schema.json' },
        },
        required: ['type', 'data'],
      },
      envelope_profile_accepted_through_0_3: {
        type: 'object',
        properties: {
          schema_version: { enum: ['0.1.0', '0.2.0', '0.3.0'] },
          type: { const: 'profile.accepted' },
          data: { $ref: './event-profile-accepted-through-0-3.schema.json' },
        },
        required: ['schema_version', 'type', 'data'],
      },
      envelope_profile_accepted: {
        type: 'object',
        properties: {
          schema_version: {
            enum: [
              '0.4.0',
              '0.5.0',
              '0.6.0',
              '0.7.0',
              '0.8.0',
              '0.9.0',
              '0.10.0',
              '0.11.0',
              '0.12.0',
              '0.13.0',
            ],
          },
          type: { const: 'profile.accepted' },
          data: { $ref: './event-profile-accepted.schema.json' },
        },
        required: ['schema_version', 'type', 'data'],
      },
      envelope_procedure_accepted: {
        type: 'object',
        properties: {
          type: { const: 'procedure.accepted' },
          data: { $ref: './event-procedure-accepted.schema.json' },
        },
        required: ['type', 'data'],
      },
      envelope_brief_accepted: {
        type: 'object',
        properties: {
          type: { const: 'brief.accepted' },
          data: { $ref: './event-brief-accepted.schema.json' },
        },
        required: ['type', 'data'],
      },
      envelope_signal_accepted_through_0_3: {
        type: 'object',
        properties: {
          schema_version: { enum: ['0.1.0', '0.2.0', '0.3.0'] },
          type: { const: 'signal.accepted' },
          data: { $ref: './event-signal-accepted.schema.json' },
        },
        required: ['schema_version', 'type', 'data'],
      },
      envelope_signal_captured: {
        type: 'object',
        properties: {
          schema_version: {
            enum: [
              '0.4.0',
              '0.5.0',
              '0.6.0',
              '0.7.0',
              '0.8.0',
              '0.9.0',
              '0.10.0',
              '0.11.0',
              '0.12.0',
              '0.13.0',
            ],
          },
          type: { const: 'signal.captured' },
          data: { $ref: './event-signal-captured.schema.json' },
        },
        required: ['schema_version', 'type', 'data'],
      },
      envelope_signal_deduplicated: {
        type: 'object',
        properties: {
          type: { const: 'signal.deduplicated' },
          data: { $ref: './event-signal-deduplicated.schema.json' },
        },
        required: ['type', 'data'],
      },
      envelope_case_opened_through_0_3: {
        type: 'object',
        properties: {
          schema_version: { enum: ['0.1.0', '0.2.0', '0.3.0'] },
          type: { const: 'case.opened' },
          data: { $ref: './event-case-opened-through-0-3.schema.json' },
        },
        required: ['schema_version', 'type', 'data'],
      },
      envelope_case_opened: {
        type: 'object',
        properties: {
          schema_version: {
            enum: [
              '0.4.0',
              '0.5.0',
              '0.6.0',
              '0.7.0',
              '0.8.0',
              '0.9.0',
              '0.10.0',
              '0.11.0',
              '0.12.0',
              '0.13.0',
            ],
          },
          type: { const: 'case.opened' },
          data: { $ref: './event-case-opened.schema.json' },
        },
        required: ['schema_version', 'type', 'data'],
      },
      envelope_case_accepted: {
        type: 'object',
        properties: {
          type: { const: 'case.accepted' },
          data: { $ref: './event-case-accepted.schema.json' },
        },
        required: ['type', 'data'],
      },
      envelope_run_started_through_0_3: {
        type: 'object',
        properties: {
          schema_version: { enum: ['0.1.0', '0.2.0', '0.3.0'] },
          type: { const: 'run.started' },
          data: { $ref: './event-run-started-through-0-3.schema.json' },
        },
        required: ['schema_version', 'type', 'data'],
      },
      envelope_run_started: {
        type: 'object',
        properties: {
          schema_version: {
            enum: [
              '0.4.0',
              '0.5.0',
              '0.6.0',
              '0.7.0',
              '0.8.0',
              '0.9.0',
              '0.10.0',
              '0.11.0',
              '0.12.0',
              '0.13.0',
            ],
          },
          type: { const: 'run.started' },
          data: { $ref: './event-run-started.schema.json' },
        },
        required: ['schema_version', 'type', 'data'],
      },
      envelope_run_step_completed_through_0_3: {
        type: 'object',
        properties: {
          schema_version: { enum: ['0.1.0', '0.2.0', '0.3.0'] },
          type: { const: 'run.step.completed' },
          data: { $ref: './event-run-step-completed-through-0-3.schema.json' },
        },
        required: ['schema_version', 'type', 'data'],
      },
      envelope_run_step_completed: {
        type: 'object',
        properties: {
          schema_version: {
            enum: [
              '0.4.0',
              '0.5.0',
              '0.6.0',
              '0.7.0',
              '0.8.0',
              '0.9.0',
              '0.10.0',
              '0.11.0',
              '0.12.0',
              '0.13.0',
            ],
          },
          type: { const: 'run.step.completed' },
          data: { $ref: './event-run-step-completed.schema.json' },
        },
        required: ['schema_version', 'type', 'data'],
      },
      envelope_check_evaluated: {
        type: 'object',
        properties: {
          type: { const: 'check.evaluated' },
          data: { $ref: './event-check-evaluated.schema.json' },
        },
        required: ['type', 'data'],
      },
      envelope_run_completed_through_0_3: {
        type: 'object',
        properties: {
          schema_version: { enum: ['0.1.0', '0.2.0', '0.3.0'] },
          type: { const: 'run.completed' },
          data: { $ref: './event-run-completed-through-0-3.schema.json' },
        },
        required: ['schema_version', 'type', 'data'],
      },
      envelope_run_completed: {
        type: 'object',
        properties: {
          schema_version: {
            enum: [
              '0.4.0',
              '0.5.0',
              '0.6.0',
              '0.7.0',
              '0.8.0',
              '0.9.0',
              '0.10.0',
              '0.11.0',
              '0.12.0',
              '0.13.0',
            ],
          },
          type: { const: 'run.completed' },
          data: { $ref: './event-run-completed.schema.json' },
        },
        required: ['schema_version', 'type', 'data'],
      },
      envelope_run_failed: {
        type: 'object',
        properties: {
          type: { const: 'run.failed' },
          data: { $ref: './event-run-failed.schema.json' },
        },
        required: ['type', 'data'],
      },
      envelope_run_interrupted: {
        type: 'object',
        properties: {
          type: { const: 'run.interrupted' },
          data: { $ref: './event-run-interrupted.schema.json' },
        },
        required: ['type', 'data'],
      },
      envelope_case_completed: {
        type: 'object',
        properties: {
          type: { const: 'case.completed' },
          data: { $ref: './event-case-completed.schema.json' },
        },
        required: ['type', 'data'],
      },
      envelope_case_blocked_through_0_3: {
        type: 'object',
        properties: {
          schema_version: { enum: ['0.1.0', '0.2.0', '0.3.0'] },
          type: { const: 'case.blocked' },
          data: { $ref: './event-case-blocked.schema.json' },
        },
        required: ['schema_version', 'type', 'data'],
      },
    },
  },
  'event-procedure-accepted.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-procedure-accepted.schema.json',
    title: 'ProcedureAcceptedData',
    description:
      'A consumer-owned Procedure definition reviewed and accepted by a human. The digest pins the exact bytes that were reviewed: the definition loads afterwards only while the file still hashes to it. Continuity never writes the definition file — acceptance writes this record and nothing else.',
    type: 'object',
    required: [
      'procedure_id',
      'version',
      'provenance',
      'procedure_digest',
      'decision_id',
      'accepted_at',
    ],
    properties: {
      procedure_id: { $ref: './common.schema.json#/$defs/definition_id' },
      version: { $ref: './common.schema.json#/$defs/semantic_version' },
      provenance: {
        description:
          'Only `project` is accepted through this path: product definitions ship with the build and are not accepted by a consumer.',
        enum: ['project'],
      },
      procedure_digest: { $ref: './common.schema.json#/$defs/sha256_digest' },
      decision_id: { $ref: './common.schema.json#/$defs/entity_id' },
      accepted_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
    },
    additionalProperties: false,
  },
  'event-profile-accepted-through-0-3.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-profile-accepted-through-0-3.schema.json',
    title: 'ProfileAcceptedDataThrough03',
    type: 'object',
    required: [
      'profile_id',
      'project_name',
      'decision_id',
      'mode',
      'profile_digest',
      'accepted_at',
    ],
    properties: {
      profile_id: { $ref: './common.schema.json#/$defs/entity_id' },
      project_name: { type: 'string', minLength: 1 },
      decision_id: { $ref: './common.schema.json#/$defs/entity_id' },
      mode: { $ref: './common.schema.json#/$defs/project_mode' },
      profile_digest: { $ref: './common.schema.json#/$defs/sha256_digest' },
      accepted_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      supersedes_profile_id: {
        $ref: './common.schema.json#/$defs/entity_id',
        description:
          'The profile this acceptance replaces — present on every rescan acceptance and absent on a first acceptance, so neither can masquerade as the other. The engine requires it to name the currently accepted profile.',
      },
    },
    additionalProperties: false,
    description:
      'The acceptance as the first epoch recorded it: the accepted Profile’s digest and never the Profile, so what was accepted was detectable but not reconstructible. Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0.',
  },
  'event-profile-accepted.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-profile-accepted.schema.json',
    title: 'ProfileAcceptedData',
    type: 'object',
    required: [
      'profile_id',
      'project_name',
      'decision_id',
      'mode',
      'profile_digest',
      'accepted_at',
      'profile',
    ],
    properties: {
      profile_id: { $ref: './common.schema.json#/$defs/entity_id' },
      project_name: { type: 'string', minLength: 1 },
      decision_id: { $ref: './common.schema.json#/$defs/entity_id' },
      mode: { $ref: './common.schema.json#/$defs/project_mode' },
      profile_digest: { $ref: './common.schema.json#/$defs/sha256_digest' },
      profile: {
        $ref: './project-profile.schema.json',
        description:
          'The accepted Profile, whose canonical JSON hashes to `profile_digest` beside it — asserted at append. A Profile is small, and recording it is what makes the accepted artifact reconstructible rather than merely detectable.',
      },
      accepted_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      supersedes_profile_id: {
        $ref: './common.schema.json#/$defs/entity_id',
        description:
          'The profile this acceptance replaces — present on every rescan acceptance and absent on a first acceptance, so neither can masquerade as the other. The engine requires it to name the currently accepted profile.',
      },
    },
    additionalProperties: false,
    description:
      'A reviewed Project Profile was accepted. From envelope 0.4.0 the event carries the accepted Profile itself alongside its digest (ADR-0024 D-F), so the acceptance is self-contained in product truth: what was accepted is *in* the record, not merely detectable against it. That is what lets an interrupted acceptance be finished from the record that authorized it.',
  },
  'event-run-completed-through-0-3.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-run-completed-through-0-3.schema.json',
    title: 'RunCompletedDataThrough03',
    type: 'object',
    required: ['run_id', 'case_id', 'completed_at', 'duration_ms', 'checks_passed'],
    properties: {
      run_id: { $ref: './common.schema.json#/$defs/entity_id' },
      case_id: { $ref: './common.schema.json#/$defs/entity_id' },
      completed_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      duration_ms: { type: 'integer', minimum: 0 },
      checks_passed: { type: 'boolean' },
    },
    additionalProperties: false,
    description:
      'The completion event as the first epoch recorded it: a fused `checks_passed` boolean. Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0.',
  },
  'event-run-completed.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-run-completed.schema.json',
    title: 'RunCompletedData',
    type: 'object',
    required: ['run_id', 'case_id', 'completed_at', 'duration_ms', 'verification'],
    properties: {
      run_id: { $ref: './common.schema.json#/$defs/entity_id' },
      case_id: { $ref: './common.schema.json#/$defs/entity_id' },
      completed_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      duration_ms: { type: 'integer', minimum: 0 },
      verification: {
        description:
          'The verification outcome the completing transition recorded: `passed` only when every declared Check passed with Proof, `failed` when one did not, `pending` when none ran. It replaces the first epoch’s `checks_passed` boolean, which could not say `pending` (ADR-0024 D-C).',
        enum: ['passed', 'failed', 'pending'],
      },
    },
    additionalProperties: false,
  },
  'event-run-failed.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-run-failed.schema.json',
    title: 'RunFailedData',
    type: 'object',
    required: ['run_id', 'case_id', 'failed_at', 'reason_code', 'message'],
    properties: {
      run_id: { $ref: './common.schema.json#/$defs/entity_id' },
      case_id: { $ref: './common.schema.json#/$defs/entity_id' },
      failed_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      reason_code: { $ref: './common.schema.json#/$defs/reason_code' },
      message: { type: 'string', minLength: 1 },
      step_id: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
    },
    additionalProperties: false,
  },
  'event-run-interrupted.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-run-interrupted.schema.json',
    title: 'RunInterruptedData',
    type: 'object',
    required: ['run_id', 'case_id', 'detected_at', 'reason_code'],
    properties: {
      run_id: { $ref: './common.schema.json#/$defs/entity_id' },
      case_id: { $ref: './common.schema.json#/$defs/entity_id' },
      detected_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      reason_code: { enum: ['process-exit-detected'] },
    },
    additionalProperties: false,
  },
  'event-run-started-through-0-3.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-run-started-through-0-3.schema.json',
    title: 'RunStartedDataThrough03',
    description:
      'Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0.',
    type: 'object',
    required: ['run'],
    properties: { run: { $ref: './run-through-0-3.schema.json' } },
    additionalProperties: false,
  },
  'event-run-started.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-run-started.schema.json',
    title: 'RunStartedData',
    type: 'object',
    required: ['run'],
    properties: { run: { $ref: './run.schema.json' } },
    additionalProperties: false,
    description:
      'A Run began. Every Run started at envelope 0.4.0 names the source revision it ran against (ADR-0024 D-D); the field is optional on the record only because the in-memory Run spans both epochs and the first epoch recorded none, and the Case Engine refuses to start a Run without it.',
  },
  'event-run-step-completed-through-0-3.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-run-step-completed-through-0-3.schema.json',
    title: 'RunStepCompletedDataThrough03',
    type: 'object',
    required: [
      'run_id',
      'case_id',
      'step_id',
      'step_index',
      'title',
      'executor',
      'status',
      'action',
      'started_at',
      'duration_ms',
      'effects',
    ],
    properties: {
      run_id: { $ref: './common.schema.json#/$defs/entity_id' },
      case_id: { $ref: './common.schema.json#/$defs/entity_id' },
      step_id: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
      step_index: { type: 'integer', minimum: 1 },
      title: { type: 'string', minLength: 1 },
      executor: { enum: ['command', 'check', 'agent'] },
      status: { enum: ['passed', 'failed'] },
      action: { type: 'string', minLength: 1 },
      started_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      duration_ms: { type: 'integer', minimum: 0 },
      command_result: {
        type: 'object',
        required: ['exit_code', 'signal', 'timed_out', 'stdout', 'stderr'],
        properties: {
          exit_code: { type: ['integer', 'null'] },
          signal: { type: ['string', 'null'] },
          timed_out: { type: 'boolean' },
          stdout: { $ref: './evidence-reference.schema.json' },
          stderr: { $ref: './evidence-reference.schema.json' },
        },
        additionalProperties: false,
      },
      check_result_id: { $ref: './common.schema.json#/$defs/entity_id' },
      execution: { $ref: './step-execution.schema.json' },
      agent_result: {
        description:
          'What an `agent` step returned: the closed answer shape it was asked for, the answer itself, and a content-addressed reference to the stored answer. There is deliberately no prompt, no raw response, and no reasoning channel.',
        type: 'object',
        required: ['answer_ref', 'answer', 'answer_evidence'],
        properties: {
          answer_ref: { const: 'cited-assertions' },
          answer: { $ref: './agent-answer.schema.json' },
          answer_evidence: { $ref: './evidence-reference.schema.json' },
        },
        additionalProperties: false,
      },
      effects: {
        type: 'array',
        items: {
          type: 'object',
          required: ['effect_id', 'type', 'summary', 'reversible'],
          properties: {
            effect_id: { $ref: './common.schema.json#/$defs/entity_id' },
            type: { enum: ['none'] },
            summary: { type: 'string', minLength: 1 },
            reversible: { type: 'boolean' },
          },
          additionalProperties: false,
        },
      },
    },
    additionalProperties: false,
    description:
      'The step event as the first epoch recorded it, naming the retired `agent` executor. Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0.',
  },
  'event-run-step-completed.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-run-step-completed.schema.json',
    title: 'RunStepCompletedData',
    type: 'object',
    required: [
      'run_id',
      'case_id',
      'step_id',
      'step_index',
      'title',
      'executor',
      'status',
      'action',
      'started_at',
      'duration_ms',
      'effects',
    ],
    properties: {
      run_id: { $ref: './common.schema.json#/$defs/entity_id' },
      case_id: { $ref: './common.schema.json#/$defs/entity_id' },
      step_id: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
      step_index: { type: 'integer', minimum: 1 },
      title: { type: 'string', minLength: 1 },
      executor: {
        description:
          'The typed executor that ran. `inference` is the canonical name of the one bounded model-answered executor; the first epoch recorded it as `agent`, a name that described what it was not yet (ADR-0024 D-E). `delegation` is the coding-worker executor the delegated-run loop added at 0.5.0 (ADR-0025) — a different risk profile, and deliberately a different name. `publish` is the minimal external effect added at 0.7.0 (ADR-0029): the runner, never the agent, pushing a candidate branch and opening a pull request under a Decision that named the effect in words before the Run started.',
        enum: ['command', 'check', 'inference', 'delegation', 'publish'],
      },
      workspace: {
        description:
          'Where a `command` step executed. `consumer-root` is the default and was the only possibility before delegation existed. `delegated-workspace` means it ran in the standalone clone a delegation step earlier in the same Run created — which is what makes “the declared Checks judged the agent’s work” true rather than a claim about the wrong tree (ADR-0025 D-C). Absent on a step for which the question does not arise.',
        enum: ['consumer-root', 'delegated-workspace'],
      },
      status: { enum: ['passed', 'failed'] },
      action: { type: 'string', minLength: 1 },
      started_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      duration_ms: { type: 'integer', minimum: 0 },
      replayed_from: {
        description:
          "This step was NOT performed here: it was carried from a named Run's record (ADR-0034 D-H). Present only on a carried step, and absent on every step that actually ran — so \"what ran twice\" is every step without this field in a Run that has a predecessor, readable from the ledger alone and with no query. Two executors can carry it, and the rule that decides which is one sentence: a step is resumable exactly when everything a later step needs from it is on the record. An `inference` step carries its **answer**, whole and schema-validated. A `delegation` step carries its **observation** and its **candidate**, and the workspace a later step runs in is rebuilt from the durable artifact that candidate names (ADR-0046, wired by ADR-0048 D-I) — until 2026-07-31 this field's description said a delegated clone could not be rebuilt from any record, which was true when it was written and stopped being true when the artifact existed. A `command`'s report stays git-ignored local evidence and a `check` result is a verification, so neither is ever carried; a `publish` step is re-entered rather than carried, and records no `replayed_from`. `step_id` is deliberately not repeated — the carried step keeps the same one.",
        type: 'object',
        required: ['run_id', 'step_index'],
        properties: {
          run_id: {
            $ref: './common.schema.json#/$defs/entity_id',
            description:
              "The Run this step's answer came from — the immediate predecessor, never a chain.",
          },
          step_index: {
            type: 'integer',
            minimum: 1,
            description: "The position that step held in the predecessor's own recorded sequence.",
          },
        },
        additionalProperties: false,
      },
      command_result: {
        type: 'object',
        required: ['exit_code', 'signal', 'timed_out', 'stdout', 'stderr'],
        properties: {
          exit_code: { type: ['integer', 'null'] },
          signal: { type: ['string', 'null'] },
          timed_out: { type: 'boolean' },
          stdout: { $ref: './evidence-reference.schema.json' },
          stderr: { $ref: './evidence-reference.schema.json' },
        },
        additionalProperties: false,
      },
      check_result_id: { $ref: './common.schema.json#/$defs/entity_id' },
      execution: { $ref: './step-execution.schema.json' },
      agent_result: {
        description:
          'What an `agent` step returned: the closed answer shape it was asked for, the answer itself, and a content-addressed reference to the stored answer. There is deliberately no prompt, no raw response, and no reasoning channel.',
        type: 'object',
        required: ['answer_ref', 'answer', 'answer_evidence'],
        properties: {
          answer_ref: { const: 'cited-assertions' },
          answer: { $ref: './agent-answer.schema.json' },
          answer_evidence: { $ref: './evidence-reference.schema.json' },
        },
        additionalProperties: false,
      },
      delegation_result: {
        description:
          'What a delegated run observed. Every field here is an OBSERVATION and none of it is a verdict: the worker’s exit code, signal and output are recorded and change nothing, exactly as a command’s do, and the declared Checks are the only thing that decides (invariant 6). Nothing the worker printed is ever read as an instruction, a parameter, or a claim about what it changed — the diff is Continuity’s own, computed with bounded read-only git commands in the clone.',
        type: 'object',
        required: [
          'worker_ref',
          'brief',
          'workspace',
          'exit_code',
          'signal',
          'timed_out',
          'duration_ms',
          'stdout',
          'stderr',
          'diff',
          'boundary',
        ],
        properties: {
          worker_ref: {
            type: 'string',
            pattern: '^[a-z][a-z0-9:._-]*$',
            description:
              'The reviewed bound command the consumer declared as its worker. Continuity chooses no agent, no vendor and no model; the reviewed binding may declare a model tier that a human accepted and the runner supplied, and nothing verifies what ran. (Until 2026-08-03 this sentence read "Continuity named no agent, vendor, or model", which was true of every delegation recorded before then and stopped being the whole truth when a binding could carry a declaration — ADR-0058 D-F.)',
          },
          brief: {
            description:
              'The accepted Brief the worker was given on stdin, pinned by the digest its acceptance recorded.',
            type: 'object',
            required: ['brief_id', 'version', 'digest'],
            properties: {
              brief_id: { $ref: './common.schema.json#/$defs/definition_id' },
              version: { $ref: './common.schema.json#/$defs/semantic_version' },
              digest: { $ref: './common.schema.json#/$defs/sha256_digest' },
            },
            additionalProperties: false,
          },
          workspace: {
            description:
              'The disposable clone the worker ran in: a directory Continuity created in temporary space and destroyed at the end of the Run. `isolation` is a label, not a boundary — the agent ran under the owner’s OS user and could read whatever that user can read.',
            type: 'object',
            required: ['kind', 'isolation', 'base_revision'],
            properties: {
              kind: { const: 'standalone-clone' },
              isolation: { const: 'workspace-isolation-not-a-security-boundary' },
              base_revision: {
                type: 'string',
                pattern: '^[0-9a-f]{40,64}$',
                description:
                  'The commit the clone started from — the Run’s own source revision, which is what the diff below is taken against.',
              },
            },
            additionalProperties: false,
          },
          exit_code: { type: ['integer', 'null'] },
          signal: { type: ['string', 'null'] },
          timed_out: { type: 'boolean' },
          duration_ms: { type: 'integer', minimum: 0 },
          stdout: { $ref: './evidence-reference.schema.json' },
          stderr: { $ref: './evidence-reference.schema.json' },
          diff: {
            description:
              'Continuity’s own observation of what changed in the clone, computed after the worker exited with bounded read-only git commands. The worker was never asked what it changed and its account of its own work is never parsed.',
            type: 'object',
            required: [
              'producer',
              'changed_paths',
              'paths_truncated',
              'files_changed',
              'insertions',
              'deletions',
              'patch',
            ],
            properties: {
              producer: { const: 'runner' },
              changed_paths: { type: 'array', items: { type: 'string', minLength: 1 } },
              paths_truncated: { type: 'boolean' },
              files_changed: { type: 'integer', minimum: 0 },
              insertions: { type: 'integer', minimum: 0 },
              deletions: { type: 'integer', minimum: 0 },
              patch: { $ref: './evidence-reference.schema.json' },
            },
            additionalProperties: false,
          },
          boundary: {
            description:
              'The consumer repository’s own HEAD and working-tree status, read immediately before and immediately after the worker ran (ADR-0025 D-F). A diff of the clone cannot see outside the clone, so this is the only thing that can make deferral entry 5’s trigger — “an agent run mutates something outside its workspace” — fire on evidence rather than on worry. Its failure fails the Run.',
            type: 'object',
            required: ['producer', 'excludes', 'before', 'after', 'unchanged'],
            properties: {
              producer: { const: 'runner' },
              excludes: {
                const: '.continuity/',
                description:
                  'The one directory whose change is not the worker’s: the Run is writing its own record there. Everything else in the consumer’s tree is compared.',
              },
              before: { $ref: '#/$defs/source_observation' },
              after: { $ref: '#/$defs/source_observation' },
              unchanged: { type: 'boolean' },
            },
            additionalProperties: false,
          },
          worker_model: {
            description:
              "The model tier and effort the reviewed binding declared, and the concrete model id the runner put in this worker's environment (ADR-0058 D-F). Added at envelope 0.12.0 and OPTIONAL: absent means this binding declared no model — which is the ordinary case and the only case before this version existed. Absence travels, and is the honest answer rather than a gap a decoder fills.\n\nIT IS WHAT WAS ASKED FOR, AND NOTHING HERE SAYS WHAT RAN. Continuity spawned the consumer's own declared command and is not the caller of any model; the process called its own model on its own account. The consumer's script decides whether to read the supplied value at all, and a script that ignores it is not a defect Continuity can see. This is weaker than the inference path and the difference is worth naming: an externally answered inference step at least carries a self-reported model id, labelled \"reported, not verified\"; a delegated worker reports nothing, because nothing it prints is ever read back (ADR-0025 D-B).\n\nThe reason the person wrote for the binding is deliberately NOT here. It is a reviewed reason for a binding rather than an observation of a Run, it lives in the Profile where it was accepted, and a second copy in the ledger could disagree with the accepted one. Nor is there a `StepExecution`, a `selected_by`, a usage figure, a catalog snapshot or a cost: a delegation step executes no model, so Continuity selected nothing and invoked nothing, and every one of those absences is a decision rather than an omission.\n\nA continuation carries this object VERBATIM from the Run it continues, never re-derived from whatever the Profile says now: the restore invokes no worker, so re-deriving would be a claim about a moment that has passed.",
            type: 'object',
            required: ['catalog_id', 'effort', 'wire_model_id'],
            properties: {
              catalog_id: {
                $ref: './common.schema.json#/$defs/definition_id',
                description:
                  'The catalog TIER a human reviewed and accepted on the binding — a tier, never a generation (ADR-0017 D1).',
              },
              effort: {
                $ref: './common.schema.json#/$defs/effort',
                description: 'The effort that binding declared, supplied beside the model id.',
              },
              wire_model_id: {
                type: 'string',
                minLength: 1,
                description:
                  "The concrete model id the runner put in `CONTINUITY_WORKER_MODEL`, read from the tier's `answered_via.wire_model_id` at the moment of the invocation. It is RECORDED rather than re-derived so that reading this record never depends on which catalog a later build ships.",
              },
            },
            additionalProperties: false,
          },
          candidate: {
            description:
              "The candidate this delegation produced, and the durable artifact it survives in (ADR-0039 D-F, D-G; ADR-0046). Added at envelope 0.10.0 and OPTIONAL: absent means this delegation made no candidate — because the Procedure declares no publish step, or the worker changed nothing — or that it ran before this field existed. Both are facts about the record rather than about the work.\n\nIt is the identity `C08` reserves against and `C09` inherits, recorded HERE, on the delegation step, at the moment the commit is made — not on the publish step, where the sha used to first appear. A Run interrupted between the two used to leave no trace of the candidate at all.\n\nThe artifact GRANTS NOTHING. This object is the only thing that says an artifact belongs to a Run: a file no `candidate` names is an ORPHAN — collectable, never authorized, never restored from. And no Run outcome depends on the artifact's presence: a missing or corrupt one refuses a continuation by name and the delegated work is redone, which is exactly what happens today, every time.\n\nThe bytes never enter the record, no surface prints them, and the artifact is never uploaded, exported or placed in an explanation, a log, a prompt or an agent's environment.",
            type: 'object',
            required: ['producer', 'origin_run_id', 'commit', 'ref', 'artifact'],
            properties: {
              producer: {
                const: 'runner',
                description:
                  'Continuity committed the observed tree and built the artifact. The worker was not asked to, and could not have been believed if it had been.',
              },
              origin_run_id: {
                $ref: './common.schema.json#/$defs/entity_id',
                description:
                  "The FIRST Run of this attempt's continuation chain, found by following `resumes_run_id` back (ADR-0039 D-G). A Run that began from nothing is its own origin; a Run that continues another inherits that other's origin, and with it the candidate ref, which is a pure function of it. That anchoring is what makes one human grant one branch across an interruption: a continuation cannot compute a SECOND ref and push a second branch (ADR-0048 D-G). Until 2026-07-31 this description said every Run was its own origin because a delegated Procedure refused continuation by name — true when it was written, and false from the moment the allowlist moved.",
              },
              commit: {
                type: 'string',
                pattern: '^[0-9a-f]{40,64}$',
                description:
                  "The candidate commit: the observed tree, with `workspace.base_revision` as its ONLY parent, authored by the clone's own `.invalid` identity. Restoring from the artifact reproduces this exact sha — a bundle carries the object, it does not re-derive it.",
              },
              ref: {
                type: 'string',
                pattern: '^refs/heads/continuity/candidate/[a-z][a-z0-9-]*-[0-9a-f]{12}$',
                description:
                  'The reserved ref this candidate is published under, a pure function of `origin_run_id`. It is also the one ref INSIDE the artifact, so `git bundle list-heads` prints both halves of the identity without the ledger.',
              },
              artifact: {
                description:
                  "Where the candidate durably lives. A single-commit git bundle at `.continuity/candidates/<sha256-hex>.bundle`, mode 0600, git-ignored, with the base revision as its only prerequisite — so it carries exactly the one commit the base does not have. It is NOT the observed patch (evidence is optional and disposable by design and this is not), NOT the clone (temporary space the OS may reap), and NOT an object in the consumer's own repository (nothing enters their git history). ADR-0035 D-B refused those three; this is the fourth source.",
                type: 'object',
                required: ['kind', 'digest', 'bytes'],
                properties: {
                  kind: { const: 'git-bundle' },
                  digest: {
                    $ref: './common.schema.json#/$defs/sha256_digest',
                    description:
                      "SHA-256 of the artifact's bytes, which is also its file name. Verified before every use: this is the integrity answer, and `git bundle verify` is not — that command reads the header and asks whether a repository holds the prerequisites, and a truncated bundle passes it (ADR-0046 D-F).",
                  },
                  bytes: {
                    type: 'integer',
                    minimum: 1,
                    description:
                      "The artifact's size. Bounded by a product constant — 64 MiB per artifact, 256 MiB per directory — and exceeding either fails the delegation step closed rather than producing a Run that cannot be continued.",
                  },
                },
                additionalProperties: false,
              },
            },
            additionalProperties: false,
          },
        },
        additionalProperties: false,
      },
      publication_result: {
        description:
          "An effect's three facts — intent, act, observed result — recorded on the one step that has an effect (ADR-0029 D-F). It is present only when something was actually attempted at the provider; a publish step that published nothing (the Case's completion conditions were not satisfied, or the worker changed nothing) says so in its `action` and carries no result here.\n\nWhy three facts and not three events. An outbox exists to make the intent durable before the act. Here it already is, before the Run started and without one line of machinery: the reviewed Procedure declares the step, the Decision records the grant, `run.started` records the Run id — and the ref name is a pure function of the Run id. So a crash between the push and the record leaves the ledger already saying what this Run was authorized to do and under what name. The marker a recovery would search for is the branch name, and the ledger already contains it. There is no outbox and no dispatch state.\n\nThat argument stands, and since 2026-07-31 its own premise is stronger than when it was written (ADR-0047 D-B): the ledger contains the branch name AND the candidate's commit, because `delegation_result.candidate` is appended one step before any provider write. A recovery that knows only a name can ask whether a branch is there. One that knows the commit too can tell its OWN branch from somebody else's — which is what makes a conflict decidable rather than merely detectable.\n\nSo the last clause of the original argument no longer holds, and the reason is not that the argument was wrong: THERE IS NOW RECONCILIATION, and it needed no outbox to build. The publish arm observes what the provider already holds before it acts, both writes are conditional on that observation, and `observed.already_held` records it. The crash window is closed rather than named.",
        type: 'object',
        required: ['intent', 'act', 'observed'],
        properties: {
          intent: {
            description:
              'What was authorized and resolved, before anything was attempted. Every value here is computed or read: none of it comes from the Procedure, a flag, or a Profile field.',
            type: 'object',
            required: [
              'decision_id',
              'grant',
              'provider',
              'container',
              'host',
              'ref',
              'base_branch',
              'diff_digest',
              'commit',
            ],
            properties: {
              decision_id: {
                $ref: './common.schema.json#/$defs/entity_id',
                description:
                  'The per-run Case Decision this effect acts under — the same one that authorized the Run.',
              },
              grant: {
                type: 'string',
                minLength: 1,
                description:
                  "The `publish:` entry in that Decision's `scope`, verbatim. The array is what binds; this is the record citing exactly what it read.",
              },
              provider: { const: 'github' },
              container: { type: 'string', minLength: 1 },
              host: {
                type: 'string',
                minLength: 1,
                description:
                  'The host the push reached. Named here so no publication is ambiguous about where it went.',
              },
              ref: {
                type: 'string',
                pattern: '^refs/heads/continuity/candidate/[A-Za-z0-9._-]+$',
                description:
                  'Computed, in one reserved namespace, unique per Run by construction — so the default branch, a protected branch and an existing branch are unreachable rather than defended against.',
              },
              base_branch: {
                type: 'string',
                minLength: 1,
                description:
                  "The branch the consumer repository's HEAD was on. Not configurable: opening a candidate against anything else would silently retarget the change.",
              },
              diff_digest: {
                $ref: './common.schema.json#/$defs/sha256_digest',
                description:
                  'The digest of the diff the declared Checks ran against — the same evidence reference the delegation step recorded. It is what lets a reader ask “was what you pushed what your Checks read?” and get an answer from the record alone.',
              },
              commit: {
                type: 'string',
                pattern: '^[0-9a-f]{40,64}$',
                description:
                  "The candidate commit, created in Continuity's own disposable clone at the moment the diff was observed, under the clone's own `.invalid` identity. Continuity never authors a commit under the operator's name.",
              },
            },
            additionalProperties: false,
          },
          act: {
            description:
              'What was attempted, and how each half ended. Bounded and sanitized; no credential appears anywhere, at any depth.',
            type: 'object',
            required: ['push', 'pull_request'],
            properties: {
              push: {
                type: 'object',
                required: ['attempted'],
                properties: {
                  attempted: {
                    type: 'boolean',
                    description:
                      'False when the provider ALREADY HELD this candidate at this ref — the arm observes before it acts, so a branch that is already there is not pushed a second time (ADR-0047 D-D). The remaining fields describe an attempt, so an unattempted push carries none of them, exactly as `pull_request` has always done. Every publication recorded before 0.11.0 attempted its push and carries them all.',
                  },
                  host: { type: 'string', minLength: 1 },
                  refspec: {
                    type: 'string',
                    minLength: 1,
                    description:
                      'One explicit refspec, one ref. Never forced, never `--all`, never `--tags`.',
                  },
                  reported_success: {
                    type: 'boolean',
                    description:
                      "What git's exit code claimed. It is a claim; `observed.remote_ref_sha` is the observation.",
                  },
                  duration_ms: { type: 'integer', minimum: 0 },
                  detail: {
                    type: 'string',
                    description: "The provider's or git's own message, sanitized and bounded.",
                  },
                },
                additionalProperties: false,
              },
              pull_request: {
                type: 'object',
                required: ['attempted'],
                properties: {
                  attempted: {
                    type: 'boolean',
                    description:
                      'False when the push did not succeed, or when the provider ALREADY HELD a matching pull request for this head: one attempt at each half, in order, and nothing is retried (ADR-0047 D-D).',
                  },
                  method: { const: 'POST' },
                  host: { type: 'string', minLength: 1 },
                  status: { type: 'integer' },
                  duration_ms: { type: 'integer', minimum: 0 },
                  detail: { type: 'string' },
                },
                additionalProperties: false,
              },
            },
            additionalProperties: false,
          },
          observed: {
            description:
              "What the provider ANSWERED, read back rather than inferred. `git push` exiting 0 is a claim; `ls-remote` is the observation — invariant 3, execution success is not verification, applied to this product's first external write.",
            type: 'object',
            required: ['remote_ref_sha', 'pull_request'],
            properties: {
              already_held: {
                description:
                  'What the provider already held for this candidate identity BEFORE this act began, read once per half (ADR-0047 D-D). Added at 0.11.0 and OPTIONAL: absent means this publication ran before the arm observed before acting.\n\nThis is the whole of the reconciliation, made readable. The publish arm looks first and acts only on what is missing, so a crash between the push and the record leaves a state a later attempt can finish rather than repeat: `absent` is acted on, `matching` is left alone, and `conflicting` is refused without any provider write at all. Together with `act.push.attempted` and `act.pull_request.attempted` it says exactly which of the two operations this act performed and why, in a closed set of values rather than in a sentence a later surface has to parse.\n\nIt is DERIVED, never stored: nothing reserves anything locally, and every value here was answered by the provider at the moment of acting. That is why a failed final append loses nothing — the next attempt asks again.',
                type: 'object',
                required: ['branch', 'pull_request'],
                properties: {
                  branch: {
                    description:
                      "`absent` — the provider reports no such ref, so this act pushes. `matching` — the ref is there AND carries this candidate's own commit, so a previous attempt of this identity already pushed it and this act does not push again. `conflicting` — the ref is there carrying a DIFFERENT commit: this product's reserved name holding bytes it did not put there. Nothing is forced, nothing is replaced, and the step fails closed.\n\nTelling `matching` from `conflicting` needs the candidate's commit on the record before the push, which is exactly what `delegation_result.candidate` made true at 0.10.0. A recovery that knew only the branch name could not have decided this row.",
                    enum: ['absent', 'matching', 'conflicting'],
                  },
                  pull_request: {
                    description:
                      "`absent` — no pull request for this head, so this act opens one. `matching` — one is already open for this head against this base, so this act opens nothing and records what it saw. `conflicting` — one exists for this head against a DIFFERENT base; retargeting it would silently move somebody's review, so the step fails closed instead. `unobserved` — the branch is not on the provider, so there was nothing to ask about.",
                    enum: ['absent', 'matching', 'conflicting', 'unobserved'],
                  },
                },
                additionalProperties: false,
              },
              remote_ref_sha: {
                description:
                  "The sha the remote reports at the candidate ref, read after the push. `null` means the remote did not report one, whatever git's exit code claimed.",
                type: ['string', 'null'],
                pattern: '^[0-9a-f]{40,64}$',
              },
              base_branch: {
                description:
                  "What the provider reported at the base branch AT THE MOMENT OF PUBLISHING, and what this repository could say about it (ADR-0036 D-D). Added at 0.9.0 and optional: every publication recorded before it carries none, and absence is a fact about the record rather than a zero.\n\nIt exists because the scope Check and a pull request measure different things. The Check bounds what the delegated worker changed inside Continuity's own clone, against the revision that clone was made from; a pull request is a diff against whatever the provider's base branch holds. They are the same object only when the base branch already contains that revision — and using Continuity is what makes them differ, because every Signal recorded and every artefact accepted is a commit in the consumer's own tree, and pushing the base branch is the one thing this product refuses to do for the operator.\n\nThe three facts are kept in their own registers and nothing derived is stored: the sha is OBSERVED from the provider, the relationship is DERIVED by one bounded read-only git question asked in the consumer's own repository, and the sentence every surface prints is derived again from these. Nothing here is a claim about what a provider will display: a pull request pins its own comparison point and renders on its own rules.",
                type: 'object',
                required: ['sha', 'contains_base_revision', 'commits_not_on_base_branch'],
                properties: {
                  sha: {
                    description:
                      'The sha the provider reported at the base branch when the candidate was pushed. `null` means the provider reported no such ref.',
                    type: ['string', 'null'],
                    pattern: '^[0-9a-f]{40,64}$',
                  },
                  contains_base_revision: {
                    description:
                      "Whether that revision contains the one the candidate was built on, answered by a bounded read-only git question in the consumer's own repository. `null` when it could not be determined — because the provider reported no ref, or because this repository does not hold the revision the provider named. Unknown is a recorded value and never a `false`.",
                    type: ['boolean', 'null'],
                  },
                  commits_not_on_base_branch: {
                    description:
                      "How many commits already in the consumer's repository travel with the candidate because the base branch does not hold them — `git rev-list --count <base branch sha>..<base revision>`. `0` when the base branch contains the base revision, and `null` when it could not be determined. No Check ever judged any of them; counting them is not verifying them.",
                    type: ['integer', 'null'],
                    minimum: 0,
                  },
                },
                additionalProperties: false,
              },
              pull_request: {
                description:
                  "The pull request as the provider's own response body reported it, structurally discarded to these three fields. `null` means none was opened — the push may still have succeeded, and the record says both facts.",
                type: ['object', 'null'],
                required: ['number', 'url', 'state'],
                properties: {
                  number: { type: 'integer', minimum: 1 },
                  url: { type: 'string', minLength: 1 },
                  state: { type: 'string', minLength: 1 },
                },
                additionalProperties: false,
              },
            },
            additionalProperties: false,
          },
        },
        additionalProperties: false,
      },
      effects: {
        type: 'array',
        items: {
          type: 'object',
          required: ['effect_id', 'type', 'summary', 'reversible'],
          properties: {
            effect_id: { $ref: './common.schema.json#/$defs/entity_id' },
            type: {
              description:
                "`none` is what every step of every Run recorded for twenty increments. `external-publication` is the one value added at 0.7.0 (ADR-0029 D-F), so the one step that has an effect stops saying it has none. It is never reversible: Continuity does not delete a branch it published, and cleanup is the human's.",
              enum: ['none', 'external-publication'],
            },
            summary: { type: 'string', minLength: 1 },
            reversible: { type: 'boolean' },
          },
          additionalProperties: false,
        },
      },
    },
    additionalProperties: false,
    $defs: {
      source_observation: {
        title: 'SourceObservation',
        description:
          'One bounded, read-only reading of the consumer repository: its HEAD and the paths its working tree reports as changed, with `.continuity/` excluded.',
        type: 'object',
        required: ['head', 'changed_paths', 'paths_truncated'],
        properties: {
          head: { type: 'string', pattern: '^[0-9a-f]{40,64}$' },
          changed_paths: { type: 'array', items: { type: 'string', minLength: 1 } },
          paths_truncated: { type: 'boolean' },
        },
        additionalProperties: false,
      },
    },
  },
  'event-signal-accepted.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-signal-accepted.schema.json',
    title: 'SignalAcceptedData',
    type: 'object',
    required: ['signal'],
    properties: { signal: { $ref: './signal-record.schema.json' } },
    additionalProperties: false,
    description:
      'A Signal was captured, under the name the first epoch used. Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0. New captures are recorded as `signal.captured`.',
  },
  'event-signal-captured.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-signal-captured.schema.json',
    title: 'SignalCapturedData',
    type: 'object',
    required: ['signal'],
    properties: { signal: { $ref: './signal-record.schema.json' } },
    additionalProperties: false,
    description:
      'A Signal was captured. Capture is what actually happens: observation, never permission (invariant 2). It replaces `signal.accepted`, whose name contradicted the vocabulary it belonged to — nothing about a Signal is accepted (ADR-0024 D-E). The payload is unchanged.',
  },
  'event-signal-deduplicated.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/event-signal-deduplicated.schema.json',
    title: 'SignalDeduplicatedData',
    type: 'object',
    required: [
      'fingerprint',
      'duplicate_of_signal_id',
      'envelope_id',
      'envelope_digest',
      'received_at',
    ],
    properties: {
      fingerprint: { type: 'string', minLength: 1 },
      duplicate_of_signal_id: { $ref: './common.schema.json#/$defs/entity_id' },
      envelope_id: { type: 'string', minLength: 1 },
      envelope_digest: { $ref: './common.schema.json#/$defs/sha256_digest' },
      received_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
    },
    additionalProperties: false,
  },
  'evidence-reference.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/evidence-reference.schema.json',
    title: 'EvidenceReference',
    description:
      'A bounded, content-addressed reference to Proof. The payload is never embedded in a portable record.',
    type: 'object',
    required: [
      'evidence_id',
      'digest',
      'kind',
      'bytes',
      'truncated',
      'sanitized',
      'availability',
      'retention_reason',
    ],
    properties: {
      evidence_id: { $ref: './common.schema.json#/$defs/entity_id' },
      digest: { $ref: './common.schema.json#/$defs/sha256_digest' },
      kind: {
        enum: [
          'command-stdout',
          'command-stderr',
          'agent-answer',
          'worker-stdout',
          'worker-stderr',
          'workspace-diff',
        ],
      },
      producer: {
        description:
          "Who produced this observation: the `runner` — Continuity's own evaluator, which computed or captured it — or the `worker`, a delegated coding agent whose output is recorded and never believed (ADR-0025 D-E). Absent means `runner`, which is what it always meant: until delegation arrived there was no second possible producer, so no field was needed. It is stated explicitly on every observation a delegated run records, which is what makes an unenforced boundary observable.",
        enum: ['runner', 'worker'],
      },
      bytes: { type: 'integer', minimum: 0 },
      truncated: { type: 'boolean' },
      sanitized: { type: 'boolean' },
      availability: { enum: ['retained', 'not-retained'] },
      retention_reason: { type: 'string', minLength: 1 },
    },
    additionalProperties: false,
  },
  'model-catalog.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/model-catalog.schema.json',
    title: 'ModelCatalog',
    description:
      "The product-shipped, versioned catalog an `agent` step's model reference resolves against. Each entry declares how it is answered; who answers a step is routed on that declaration alone, never inferred from the entry id, from key presence, or from answer absence, and nothing falls back from one channel to another. Environment resolution and catalog-version snapshots are deferred.",
    type: 'object',
    required: ['schema_version', 'catalog_id', 'version', 'models'],
    properties: {
      schema_version: { enum: ['0.1.0', '0.2.0', '0.3.0'] },
      catalog_id: { $ref: './common.schema.json#/$defs/definition_id' },
      version: { $ref: './common.schema.json#/$defs/semantic_version' },
      models: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          required: ['id', 'label', 'cost_relative', 'supported_efforts'],
          properties: {
            id: { $ref: './common.schema.json#/$defs/definition_id' },
            label: { type: 'string', minLength: 1 },
            cost_relative: {
              description:
                'A catalog price tag, never a charge. Nothing derives, displays, or persists a cost in this version.',
              type: 'number',
              minimum: 0,
            },
            supported_efforts: {
              type: 'array',
              minItems: 1,
              items: { $ref: './common.schema.json#/$defs/effort' },
            },
            capabilities: { type: 'array', items: { type: 'string', minLength: 1 } },
            offered: {
              description:
                'Presentation-only: whether a future listing/wizard surface should suggest this entry by default. Absent means true, which is what every entry meant before this field existed. Gates no Procedure authoring or Run execution — a human may still explicitly bind a non-offered id.',
              type: 'boolean',
            },
            answered_via: {
              description:
                'How this entry is answered. `replay` reads the objective-keyed answers a human wrote into the recorded-answers file; `agent-submission` reads a Case-bound submission an external coding agent made through the Continuity CLI, and requires its provenance; `anthropic-messages` makes one live call to the Anthropic Messages API with the stated wire model id. Absent means `replay`, which is what every 0.1.0 catalog meant.',
              oneOf: [
                {
                  type: 'object',
                  required: ['channel'],
                  properties: { channel: { enum: ['replay', 'agent-submission'] } },
                  additionalProperties: false,
                },
                {
                  type: 'object',
                  required: ['channel', 'wire_model_id'],
                  properties: {
                    channel: { const: 'anthropic-messages' },
                    wire_model_id: { type: 'string', minLength: 1 },
                  },
                  additionalProperties: false,
                },
              ],
            },
          },
          additionalProperties: false,
        },
      },
    },
    additionalProperties: false,
  },
  'procedure-definition.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/procedure-definition.schema.json',
    title: 'ProcedureDefinition',
    description:
      'A reusable, versioned way to perform work through a small set of typed executors. Immutable by id and version.',
    type: 'object',
    required: [
      'schema_version',
      'procedure_id',
      'version',
      'title',
      'provenance',
      'mutating',
      'steps',
    ],
    properties: {
      schema_version: { enum: ['0.1.0', '0.2.0', '0.3.0', '0.4.0'] },
      procedure_id: { $ref: './common.schema.json#/$defs/definition_id' },
      version: { $ref: './common.schema.json#/$defs/semantic_version' },
      title: { type: 'string', minLength: 1 },
      provenance: { enum: ['product', 'project'] },
      mutating: { type: 'boolean' },
      steps: {
        type: 'array',
        items: {
          oneOf: [
            { $ref: '#/$defs/command_step' },
            { $ref: '#/$defs/check_step' },
            { $ref: '#/$defs/agent_step' },
            { $ref: '#/$defs/delegation_step' },
            { $ref: '#/$defs/publish_step' },
          ],
        },
        minItems: 1,
      },
    },
    additionalProperties: false,
    $defs: {
      publish_step: {
        title: 'ProcedurePublishStep',
        description:
          "The minimal external effect, §6 step 3 (ADR-0029). After verification the RUNNER — never the agent — pushes the candidate branch and opens the pull request, under the same per-run Decision that authorized the Run and named the effect in words before it started. It MAY NOT MERGE, and cannot: the publication port declares exactly two operations that change anything at the provider, and a boundary guard refuses a third in any tracked source.\n\nThe step carries `step_id`, `title`, `executor` and NOTHING ELSE, and that is the decision rather than an omission: every input the effect needs is computed from the Run, the Case, the Decision and the repository. There is no remote, no ref, no branch, no base, no title, no body, no force and no draft, here or anywhere else, so the effect is not configurable by the recipe, by a flag, or by a Profile field.\n\nThree rules, enforced at `procedure accept` and again at Run time: a publish step requires a DELEGATION step earlier in the same Procedure (there is nothing else a candidate could be made of); it must be the LAST step (a step after it would run with an effect already applied); and there is AT MOST ONE (two would be two effects under one grant). A Procedure declares `mutating: true` if and only if it has one.\n\nTwo independent human acts are required and neither is sufficient: a human accepted a Procedure that publishes, and a human granted this Case's Decision the permission with `continuity case accept --may-publish`.",
        type: 'object',
        required: ['step_id', 'title', 'executor'],
        properties: {
          step_id: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
          title: { type: 'string', minLength: 1 },
          executor: { const: 'publish' },
        },
        additionalProperties: false,
      },
      command_step: {
        title: 'ProcedureCommandStep',
        type: 'object',
        required: ['step_id', 'title', 'executor', 'command_ref'],
        properties: {
          step_id: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
          title: { type: 'string', minLength: 1 },
          executor: { const: 'command' },
          command_ref: {
            type: 'string',
            pattern: '^[a-z][a-z0-9:._-]*$',
            description:
              'The name of a reviewed bound command in the Project Profile, verbatim. Resolution against the profile happens at `procedure accept` and again at Run time; a name the current profile does not bind refuses by name.',
          },
        },
        additionalProperties: false,
      },
      check_step: {
        title: 'ProcedureCheckStep',
        type: 'object',
        required: ['step_id', 'title', 'executor', 'check_id', 'check_version'],
        properties: {
          step_id: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
          title: { type: 'string', minLength: 1 },
          executor: { const: 'check' },
          check_id: { $ref: './common.schema.json#/$defs/definition_id' },
          check_version: { $ref: './common.schema.json#/$defs/semantic_version' },
        },
        additionalProperties: false,
      },
      delegation_step: {
        title: 'ProcedureDelegationStep',
        description:
          "A step performed by a coding agent the CONSUMER declared — the delegated-run loop, §6 step 1 (ADR-0025). It names two things and nothing else: a `worker_ref`, the name of a reviewed bound command in the accepted Project Profile, exactly as a `command` step names a `command_ref`; and a `brief_ref`, an accepted Brief pinned by digest. There is no worker catalog, no worker profile, no model selection, and no per-run choice of agent: Continuity never names a coding agent, a vendor, or a model for delegated work. The worker runs in a standalone clone Continuity makes and destroys, reads the Brief on stdin, and writes only there — that is **workspace isolation, not a security boundary**: the agent runs under the owner's OS user, and the product claims no containment it does not enforce. Its exit code is an observation and decides nothing; the declared Checks decide.",
        type: 'object',
        required: ['step_id', 'title', 'executor', 'worker_ref', 'brief_ref'],
        properties: {
          step_id: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
          title: { type: 'string', minLength: 1 },
          executor: { const: 'delegation' },
          worker_ref: {
            type: 'string',
            pattern: '^[a-z][a-z0-9:._-]*$',
            description:
              'The name of a reviewed bound command in the Project Profile, verbatim. Resolution happens at `procedure accept` and again at Run time; a name the current profile does not bind refuses by name. It may never be the role-named `test` binding, and a `command` step may never reference a name a delegation step uses as its worker — the two executors keep their own reviewed bounds.',
          },
          brief_ref: {
            description:
              'The accepted Brief the worker is given, by id and version. At Run time it loads only while its bytes still hash to the digest its acceptance recorded; an edit refuses by name, exactly as a drifted Procedure does.',
            type: 'object',
            required: ['brief_id', 'version'],
            properties: {
              brief_id: { $ref: './common.schema.json#/$defs/definition_id' },
              version: { $ref: './common.schema.json#/$defs/semantic_version' },
            },
            additionalProperties: false,
          },
        },
        additionalProperties: false,
      },
      agent_step: {
        title: 'ProcedureAgentStep',
        description:
          'A step answered from outside the product. Everything it may be given and everything it may return is declared here and nowhere else: the objective is system-authored and versioned with the Procedure, the model and effort come from this definition rather than from any per-run flag, and the answer shape is closed. The executor is named `inference`: one bounded, structured model answer. `agent` is a frozen deprecated alias for exactly the same executor, dispatched identically, and it exists for one reason only — so a Procedure whose digest a committed ledger already pins keeps loading byte-identical (ADR-0024 D-E). No newly authored definition uses it. `delegation` is now defined — the delegated-run loop arrived in increment 17 — and the two executors can never be silently conflated, which is what the rename was for.',
        type: 'object',
        required: [
          'step_id',
          'title',
          'executor',
          'objective',
          'model',
          'justification',
          'answer_ref',
          'evidence_ref',
        ],
        properties: {
          step_id: { type: 'string', pattern: '^[a-z][a-z0-9-]*$' },
          title: { type: 'string', minLength: 1 },
          executor: { enum: ['inference', 'agent'] },
          objective: {
            description:
              'One system-authored sentence. It is the only free text the step contributes to any record.',
            type: 'string',
            minLength: 1,
          },
          model: {
            description:
              'Who answers this step: a catalog entry id and an effort. When the entry names an answer channel rather than a model, the effort is nominal and the optional `requested` field may carry the advisory request.',
            type: 'object',
            required: ['catalog_id', 'effort'],
            properties: {
              catalog_id: { $ref: './common.schema.json#/$defs/definition_id' },
              effort: { $ref: './common.schema.json#/$defs/effort' },
            },
            additionalProperties: false,
          },
          requested: {
            description:
              "An advisory model request for an externally answered step: a catalog model id and effort the answering agent sees and may honor. It is recorded and shown, never enforced — enforcing a per-step model and billing to the answering agent's own subscription are mutually exclusive — and it is labeled advisory on every surface.",
            $ref: './common.schema.json#/$defs/model_selection',
          },
          justification: {
            description: "One system-authored line satisfying ADR-0007's cheapest-adequate rule.",
            type: 'string',
            minLength: 1,
          },
          answer_ref: { const: 'cited-assertions' },
          evidence_ref: {
            description:
              "What the step reads, mirroring the Check's `evidence_source` so that the step declares its own input.",
            const: 'preceding-command-stdout',
          },
        },
        additionalProperties: false,
      },
    },
  },
  'profile-diff.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/profile-diff.schema.json',
    title: 'ProfileDiff',
    description:
      "What a rescan proposes against the accepted Project Profile. Computed and rendered, never persisted: the Decision summary and the ledger carry the audit trail, and the old profile's bytes live on in git history, provable by digest. Only proposal content is compared; acceptance bookkeeping is never part of the diff.",
    type: 'object',
    required: ['schema_version', 'changed', 'facts', 'commands'],
    properties: {
      schema_version: {
        description:
          "A `const` rather than an enum, for the reason this document's own title says: a diff is computed and rendered and never persisted, so there is no historical shape to accept. It moves to 0.2.0 with the Project Profile, because the specs it pairs carry the worker declaration and a moved declaration is reported the way a moved timeout is (ADR-0058 D-A, D-K).",
        const: '0.2.0',
      },
      changed: { type: 'boolean' },
      project_name: {
        type: 'object',
        required: ['accepted', 'proposed'],
        properties: {
          accepted: { type: 'string', minLength: 1 },
          proposed: { type: 'string', minLength: 1 },
        },
        additionalProperties: false,
      },
      mode: {
        type: 'object',
        required: ['accepted', 'proposed'],
        properties: {
          accepted: { $ref: './common.schema.json#/$defs/project_mode' },
          proposed: { $ref: './common.schema.json#/$defs/project_mode' },
        },
        additionalProperties: false,
      },
      facts: {
        type: 'object',
        required: ['added', 'removed'],
        properties: {
          added: { type: 'array', items: { $ref: './project-fact.schema.json' } },
          removed: { type: 'array', items: { $ref: './project-fact.schema.json' } },
        },
        additionalProperties: false,
        description:
          'Facts pair by content: an entry only in the accepted profile is a removal, one only in the fresh proposal is an addition. A render may present a same-kind removal plus addition as a change.',
      },
      commands: {
        type: 'array',
        items: {
          type: 'object',
          required: ['name', 'change'],
          properties: {
            name: { type: 'string', minLength: 1 },
            change: { enum: ['added', 'removed', 'changed'] },
            accepted: { $ref: './command-spec.schema.json' },
            proposed: { $ref: './command-spec.schema.json' },
          },
          additionalProperties: false,
        },
        description: 'Bound commands pair by name; specs are compared field by field.',
      },
      scan_refusal: {
        type: 'string',
        minLength: 1,
        description:
          'Present when the declaration has drifted so far that the deterministic scanner refused to produce a proposal at all — for example, the accepted bound script no longer exists. The refusal is quoted as the diff the human must resolve; a rescan never throws where the declaration has drifted away from the profile.',
      },
    },
    additionalProperties: false,
  },
  'profile-proposal.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/profile-proposal.schema.json',
    title: 'ProjectProfileProposal',
    description:
      'The proposed binding printed by `continuity init`. It is never persisted: only an accepted proposal becomes a reviewed Project Profile.',
    type: 'object',
    required: ['schema_version', 'project_name', 'mode', 'facts', 'commands'],
    properties: {
      schema_version: {
        description:
          'A `const` rather than an enum, because a proposal is never persisted and never decoded back: it is derived fresh on every scan, exactly as the two inspection documents are. It moves to 0.2.0 with the Project Profile it proposes, because it carries the same `CommandSpec` and that is where the worker declaration lives (ADR-0058 D-K).',
        const: '0.2.0',
      },
      project_name: { type: 'string', minLength: 1 },
      mode: { $ref: './common.schema.json#/$defs/project_mode' },
      facts: { type: 'array', items: { $ref: './project-fact.schema.json' }, minItems: 1 },
      commands: {
        type: 'object',
        required: ['test'],
        properties: { test: { $ref: './command-spec.schema.json' } },
        additionalProperties: { $ref: './command-spec.schema.json' },
        propertyNames: { pattern: '^[a-z][a-z0-9:._-]*$' },
        description:
          'The reviewed bound commands, keyed by the script name verbatim. `test` is the one role-named key and remains the TAP-checked binding; every other entry is a human-selected binding to a script the project already declares — the scanner still proposes exactly one bound command and never invents a second.',
      },
    },
    additionalProperties: false,
  },
  'project-fact.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/project-fact.schema.json',
    title: 'ProjectFact',
    description:
      'A sourced, confidence-rated onboarding observation. Facts are proposed, never applied.',
    type: 'object',
    required: ['fact_id', 'kind', 'value', 'source', 'confidence', 'method'],
    properties: {
      fact_id: { $ref: './common.schema.json#/$defs/entity_id' },
      kind: {
        enum: [
          'project-name',
          'package-manager',
          'test-command',
          'module-system',
          'language',
          'node-version',
          'version-control',
          'bound-command',
        ],
      },
      value: { type: 'string', minLength: 1 },
      source: {
        type: 'string',
        minLength: 1,
        description: 'Where the value was observed, as a project-relative locator.',
      },
      confidence: { type: 'number', minimum: 0, maximum: 1 },
      method: {
        enum: ['deterministic'],
        description:
          'Only deterministic discovery exists in this version. Semantic suggestions are deferred and would carry their own labelled method.',
      },
    },
    additionalProperties: false,
  },
  'project-profile.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/project-profile.schema.json',
    title: 'ProjectProfile',
    description: 'The reviewed binding between Continuity and one consumer project.',
    type: 'object',
    required: [
      'schema_version',
      'profile_id',
      'project_name',
      'mode',
      'facts',
      'commands',
      'accepted_at',
      'accepted_by',
      'decision_id',
    ],
    properties: {
      schema_version: {
        description:
          'What this schema ACCEPTS; `CURRENT_PROJECT_PROFILE_VERSION` states what this runtime WRITES — the same separation `event-envelope.schema.json` has always had. 0.2.0 is purely additive and is one optional object on a bound command: the model tier and effort a human reviewed for a binding used as a delegated worker (ADR-0058 D-A). It is an enum rather than a `const` because a Profile is DECODED BACK: every `profile.accepted` event carries the Profile it accepted (ADR-0024 D-F), so a shape that stopped accepting 0.1.0 would take the ledger with it. Nothing froze, no Profile was converted, and an accepted 0.1.0 file still loads at the digest its acceptance pinned.',
        enum: ['0.1.0', '0.2.0'],
      },
      profile_id: { $ref: './common.schema.json#/$defs/entity_id' },
      project_name: { type: 'string', minLength: 1 },
      mode: { $ref: './common.schema.json#/$defs/project_mode' },
      facts: { type: 'array', items: { $ref: './project-fact.schema.json' }, minItems: 1 },
      commands: {
        type: 'object',
        required: ['test'],
        properties: { test: { $ref: './command-spec.schema.json' } },
        additionalProperties: { $ref: './command-spec.schema.json' },
        propertyNames: { pattern: '^[a-z][a-z0-9:._-]*$' },
        description:
          'The reviewed bound commands, keyed by the script name verbatim. `test` is the one role-named key and remains the TAP-checked binding; every other entry is a human-selected binding to a script the project already declares — the scanner still proposes exactly one bound command and never invents a second.',
      },
      accepted_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      accepted_by: { $ref: './common.schema.json#/$defs/actor' },
      decision_id: { $ref: './common.schema.json#/$defs/entity_id' },
    },
    additionalProperties: false,
  },
  'recorded-answers.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/recorded-answers.schema.json',
    title: 'RecordedAnswers',
    description:
      "A consumer-owned file of answers for `agent` steps. `answers` is keyed by the step's declared objective, written by hand by a human, and replayed by the recorded channel — which is why the catalog entry that replays it is named `recorded.no-model-invoked`. `submissions` is written by `continuity agent submit`, the one Continuity-owned command that writes this file, on behalf of an external coding agent: Case-bound, carrying provenance, and never overwritten silently. A submission is consumer input, not product truth — it emits no ledger event; the Run that consumes it records what was used.",
    type: 'object',
    required: ['schema_version', 'answers'],
    properties: {
      schema_version: { enum: ['0.1.0', '0.2.0'] },
      answers: { type: 'object', additionalProperties: { $ref: './agent-answer.schema.json' } },
      submissions: {
        description:
          "Answers submitted by an external coding agent, keyed by the Case id they are bound to and then by the step's declared objective. A Run consumes a submission only for the Case it was bound to: two Cases running the same Procedure share one objective string, and an answer selected for one must never silently serve the other.",
        type: 'object',
        propertyNames: { $ref: './common.schema.json#/$defs/entity_id' },
        additionalProperties: {
          type: 'object',
          additionalProperties: {
            type: 'object',
            required: ['answer', 'provenance'],
            properties: {
              answer: { $ref: './agent-answer.schema.json' },
              provenance: { $ref: './common.schema.json#/$defs/answer_provenance' },
            },
            additionalProperties: false,
          },
        },
      },
    },
    additionalProperties: false,
  },
  'run-explanation-through-0-2.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/run-explanation-through-0-2.schema.json',
    title: 'RunExplanationThrough02',
    description:
      'The retired explanation shape, DECODED AND NEVER WRITTEN — the same standing `case-through-0-3.schema.json` and `run-through-0-3.schema.json` have (ADR-0024 D-C). It carries one fused `status` where every version from 0.3.0 carries two facts, `execution` and `verification`, because "how the attempt ended" and "what the declared Checks said" are different questions and one word could not answer both.\n\nIt is the bytes as they shipped, taken from this repository\'s own history rather than re-derived: 0.1.0 required a `feedback_safety` report from a runtime that implemented no FeedbackGuard, and 0.2.0 made it optional (ADR-0009). `prior_run_id` is declared here because it was declared then; nothing ever emitted it, which is why the current schema could drop it without making a single real document unreadable (ADR-0034 D-O).\n\nWHY THIS FILE EXISTS AT ALL. An explanation is derived at read time and persisted nowhere, so unlike an event there are no old bytes of it on this machine. There may be old bytes on somebody else\'s: this is the contract Studio, the CLI and read-only inspection share, and a third party may still hold a document it wrote. Making that document unreadable is what `consolidation-program.md` §7 forbids, and this is the file that stops it.',
    type: 'object',
    required: [
      'schema_version',
      'signal_id',
      'case_id',
      'run_id',
      'status',
      'attempt',
      'decision',
      'procedure',
      'trace_id',
      'correlation_id',
      'causation_id',
      'capture_policy',
      'completion_conditions',
      'timeline',
      'steps',
      'checks',
      'effects',
      'failures',
      'reason_codes',
      'diagnostics',
    ],
    properties: {
      schema_version: { enum: ['0.1.0', '0.2.0'] },
      signal_id: { type: 'string', minLength: 1 },
      case_id: { type: 'string', minLength: 1 },
      run_id: { type: 'string', minLength: 1 },
      status: {
        description:
          'The fused Run status of the first epoch: `running`, `complete`, `failed` or `interrupted`. Decoded into `execution` and `verification` by the same mapping `projection.ts` applies to a first-epoch Run record — `complete` meant the attempt succeeded AND the declared Checks passed, and it is read as both.',
        type: 'string',
        minLength: 1,
      },
      attempt: { type: 'integer', minimum: 1 },
      prior_run_id: { type: 'string', minLength: 1 },
      decision: {
        type: 'object',
        required: [
          'id',
          'kind',
          'status',
          'target',
          'basis',
          'scope',
          'requested_by',
          'requested_at',
          'summary',
          'reason_code',
        ],
        properties: {
          id: { type: 'string' },
          kind: { type: 'string' },
          status: { type: 'string' },
          target: {
            type: 'object',
            required: ['type', 'id'],
            properties: { type: { type: 'string' }, id: { type: 'string' } },
            additionalProperties: false,
          },
          basis: {
            type: 'object',
            required: ['id', 'version'],
            properties: { id: { type: 'string' }, version: { type: 'string' } },
            additionalProperties: false,
          },
          scope: { type: 'array', minItems: 1, items: { type: 'string' } },
          requested_by: { type: 'string' },
          requested_at: { type: 'string' },
          actor: { type: 'string' },
          decided_at: { type: 'string' },
          summary: { type: 'string' },
          reason_code: { type: 'string' },
        },
        additionalProperties: false,
      },
      procedure: {
        type: 'object',
        required: ['id', 'version'],
        properties: { id: { type: 'string' }, version: { type: 'string' } },
        additionalProperties: false,
      },
      trace_id: { type: 'string', pattern: '^[0-9a-f]{32}$' },
      correlation_id: { type: 'string', minLength: 1 },
      causation_id: { type: 'string', minLength: 1 },
      capture_policy: { enum: ['minimal', 'standard', 'diagnostic'] },
      completion_conditions: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'statement', 'check_ids'],
          properties: {
            id: { type: 'string' },
            statement: { type: 'string' },
            check_ids: { type: 'array', items: { type: 'string' } },
          },
          additionalProperties: false,
        },
      },
      timeline: {
        type: 'array',
        items: {
          type: 'object',
          required: [
            'event_id',
            'at',
            'kind',
            'title',
            'detail',
            'signal_id',
            'case_id',
            'run_id',
            'procedure_id',
            'procedure_version',
            'decision_id',
            'trace_id',
            'correlation_id',
            'causation_id',
          ],
          properties: {
            event_id: { type: 'string' },
            at: { type: 'string' },
            kind: { type: 'string' },
            title: { type: 'string' },
            detail: { type: 'string' },
            signal_id: { type: 'string' },
            case_id: { type: 'string' },
            run_id: { type: 'string' },
            procedure_id: { type: 'string' },
            procedure_version: { type: 'string' },
            decision_id: { type: 'string' },
            step_id: { type: 'string' },
            check_id: { type: 'string' },
            trace_id: { type: 'string' },
            correlation_id: { type: 'string' },
            causation_id: { type: 'string' },
            reason_code: { type: 'string' },
          },
          additionalProperties: false,
        },
      },
      steps: {
        type: 'array',
        items: {
          type: 'object',
          required: ['step_id', 'title', 'executor', 'status', 'action', 'effect_ids'],
          properties: {
            step_id: { type: 'string' },
            title: { type: 'string' },
            executor: { type: 'string' },
            status: { type: 'string' },
            action: { type: 'string' },
            duration_ms: { type: 'integer', minimum: 0 },
            retry: { type: 'integer', minimum: 0 },
            check_id: { type: 'string' },
            bounded_output: { type: 'string' },
            effect_ids: { type: 'array', items: { type: 'string' } },
            execution: {
              type: 'object',
              required: ['model', 'effort', 'justification', 'redaction'],
              properties: {
                model: {
                  type: 'object',
                  required: ['id', 'label', 'cost_relative'],
                  properties: {
                    id: { type: 'string' },
                    label: { type: 'string' },
                    cost_relative: { type: 'number', minimum: 0 },
                  },
                  additionalProperties: false,
                },
                effort: { enum: ['low', 'medium', 'high', 'xhigh', 'max'] },
                selected_by: { enum: ['human', 'policy', 'agent-proposed'] },
                catalog_version: {
                  description:
                    "The Model Catalog version that resolved this execution's channel. Absent on every execution recorded before this field existed; absence is not an error.",
                  $ref: './common.schema.json#/$defs/semantic_version',
                },
                escalated: { type: 'boolean' },
                justification: { type: 'string' },
                composed_context: {
                  type: 'object',
                  required: [
                    'objective',
                    'scope_area_ids',
                    'packs',
                    'included',
                    'excluded',
                    'est_tokens',
                    'rationale',
                  ],
                  properties: {
                    recipe_of: { type: 'string' },
                    objective: { type: 'string' },
                    scope_area_ids: { type: 'array', items: { type: 'string' } },
                    packs: {
                      type: 'array',
                      items: {
                        type: 'object',
                        required: ['id', 'layer'],
                        properties: {
                          id: { type: 'string' },
                          layer: { enum: ['core', 'extension', 'project'] },
                          summary: { type: 'string' },
                        },
                        additionalProperties: false,
                      },
                    },
                    included: {
                      type: 'array',
                      items: {
                        type: 'object',
                        required: ['type', 'label', 'bytes'],
                        properties: {
                          type: { type: 'string' },
                          label: { type: 'string' },
                          bytes: { type: 'integer', minimum: 0 },
                          area_id: { type: 'string' },
                        },
                        additionalProperties: false,
                      },
                    },
                    excluded: {
                      type: 'array',
                      items: {
                        type: 'object',
                        required: ['label', 'reason'],
                        properties: { label: { type: 'string' }, reason: { type: 'string' } },
                        additionalProperties: false,
                      },
                    },
                    est_tokens: { type: 'integer', minimum: 0 },
                    rationale: { type: 'string' },
                  },
                  additionalProperties: false,
                },
                redaction: {
                  type: 'object',
                  required: ['sanitized', 'contains_model_reasoning', 'authored_text'],
                  properties: {
                    sanitized: { const: true },
                    contains_model_reasoning: { const: false },
                    authored_text: {
                      type: 'array',
                      items: {
                        type: 'object',
                        required: ['field', 'authored_by'],
                        properties: {
                          field: { type: 'string' },
                          authored_by: { enum: ['human', 'system'] },
                        },
                        additionalProperties: false,
                      },
                    },
                  },
                  additionalProperties: false,
                },
              },
              additionalProperties: false,
            },
          },
          additionalProperties: false,
        },
      },
      checks: {
        type: 'array',
        items: {
          type: 'object',
          required: [
            'result_id',
            'check_id',
            'version',
            'name',
            'status',
            'completion_condition_ids',
            'proof',
            'duration_ms',
            'reason_code',
          ],
          properties: {
            result_id: { type: 'string' },
            check_id: { type: 'string' },
            version: { type: 'string' },
            name: { type: 'string' },
            status: { type: 'string' },
            completion_condition_ids: { type: 'array', items: { type: 'string' } },
            proof: {
              type: 'array',
              items: {
                type: 'object',
                required: ['id', 'digest', 'availability', 'sanitized', 'truncated'],
                properties: {
                  id: { type: 'string' },
                  digest: { type: 'string', pattern: '^sha256:[0-9a-f]{64}$' },
                  availability: { type: 'string' },
                  sanitized: { type: 'boolean' },
                  truncated: { type: 'boolean' },
                },
                additionalProperties: false,
              },
            },
            duration_ms: { type: 'integer', minimum: 0 },
            reason_code: { type: 'string' },
            feedback_signal_id: { type: 'string' },
          },
          additionalProperties: false,
        },
      },
      effects: {
        type: 'array',
        items: {
          type: 'object',
          required: ['effect_id', 'type', 'summary', 'reversible'],
          properties: {
            effect_id: { type: 'string' },
            type: { type: 'string' },
            summary: { type: 'string' },
            reversible: { type: 'boolean' },
            files: { type: 'array', items: { type: 'string' } },
          },
          additionalProperties: false,
        },
      },
      failures: {
        type: 'array',
        items: {
          type: 'object',
          required: ['code', 'category', 'message', 'retryable', 'step_id'],
          properties: {
            code: { type: 'string' },
            category: { type: 'string' },
            message: { type: 'string' },
            retryable: { type: 'boolean' },
            step_id: { type: 'string' },
          },
          additionalProperties: false,
        },
      },
      reason_codes: { type: 'array', items: { type: 'string' } },
      feedback_safety: {
        description:
          'Optional since 0.2.0. A surface that implements no FeedbackGuard omits this object entirely rather than reporting limits nothing enforces (ADR-0009).',
        type: 'object',
        required: [
          'origin_run_id',
          'feedback_depth',
          'maximum_depth',
          'deduplication_window',
          'rate_limit',
          'circuit_breaker',
          'mutation_authority',
        ],
        properties: {
          origin_run_id: { type: 'string' },
          feedback_depth: { type: 'integer', minimum: 0 },
          maximum_depth: { type: 'integer', minimum: 1 },
          deduplication_window: { type: 'string' },
          rate_limit: { type: 'string' },
          circuit_breaker: { enum: ['closed', 'open'] },
          mutation_authority: { const: false },
        },
        additionalProperties: false,
      },
      diagnostics: {
        type: 'object',
        required: [
          'bundle_available',
          'required_truth_record_count',
          'optional_telemetry_record_count',
          'expires_at',
          'redaction_count',
          'truncated_record_count',
          'payload_limit_bytes',
          'verbosity_changes_truth',
        ],
        properties: {
          bundle_available: { type: 'boolean' },
          required_truth_record_count: { type: 'integer', minimum: 0 },
          optional_telemetry_record_count: { type: 'integer', minimum: 0 },
          expires_at: { type: ['string', 'null'] },
          redaction_count: { type: 'integer', minimum: 0 },
          truncated_record_count: { type: 'integer', minimum: 0 },
          payload_limit_bytes: { type: 'integer', minimum: 1 },
          verbosity_changes_truth: { const: false },
        },
        additionalProperties: false,
      },
    },
    additionalProperties: false,
  },
  'run-explanation.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/run-explanation.schema.json',
    title: 'RunExplanation',
    description:
      "Review-draft shared structured explanation for Studio, CLI, and read-only MCP inspection. 0.4.0 carries durable Run resumption (ADR-0034 D-O): `resumes_run_id` names the interrupted Run this attempt continues, and a step may carry `replayed_from` saying it was not performed here. Both are optional and purely additive; the never-emitted, undescribed Stage-0 `prior_run_id` is replaced by the first of them. 0.5.0 adds one optional string to a step, `publication_note` (ADR-0036 D-F): how much of what a person is being asked to review was verified, derived from the record for every surface that renders a published candidate. It is a note beside the three rows and never a fourth row — a publish step renders three facts, and it still renders three. 0.6.0 adds one optional object to a step, `details` (ADR-0050): the step's own facts, discriminated on `kind`, one variant per executor kind. Until it existed those facts travelled as sentences and one surface read them back out by their labels; a fact now travels as a fact, and prose is what a renderer makes of it. It is purely additive, so every 0.3.0, 0.4.0 and 0.5.0 document is still exactly what it was and still validates here.\n\nWHY `schema_version` IS AN ENUM. From 0.6.0 this schema states what it ACCEPTS, and `CURRENT_RUN_EXPLANATION_VERSION` states what this runtime WRITES — the same separation `event-envelope.schema.json` has always had. Those two sentences were one until 2026-07-31, expressed as a `const`, which meant every version this product had ever emitted became unreadable the moment the next one shipped. The retired shape — one fused `status`, before ADR-0024 D-C split it into two facts — is `run-explanation-through-0-2.schema.json`: decoded, never written.\n\n0.7.0 adds one optional object to a delegation step's details, `candidate` (ADR-0057 D-D): the identity of the candidate the delegation recorded, which the envelope has carried since 0.10.0 and no surface had said. 0.8.0 adds one more, `worker_model` (ADR-0058 D-I): the tier and the effort the reviewed binding declared and the runner supplied. It is stated in the recorded register and under wording rule 19 — a surface names what was **requested**, never what ran, and never prints the catalog entry's own label, which describes an answer channel that is not in play. Both are purely additive, and absence travels: a document written before either existed carries neither, which is the honest answer rather than a gap a decoder fills.",
    type: 'object',
    required: [
      'schema_version',
      'signal_id',
      'case_id',
      'run_id',
      'execution',
      'verification',
      'attempt',
      'decision',
      'procedure',
      'trace_id',
      'correlation_id',
      'causation_id',
      'capture_policy',
      'completion_conditions',
      'timeline',
      'steps',
      'checks',
      'effects',
      'failures',
      'reason_codes',
      'diagnostics',
    ],
    properties: {
      schema_version: { enum: ['0.3.0', '0.4.0', '0.5.0', '0.6.0', '0.7.0', '0.8.0'] },
      signal_id: { type: 'string', minLength: 1 },
      case_id: { type: 'string', minLength: 1 },
      run_id: { type: 'string', minLength: 1 },
      execution: {
        description:
          'How the attempt ended. Two facts are reported as two: nothing here re-fuses them into a single status word (ADR-0024 D-C).',
        enum: ['pending', 'succeeded', 'failed', 'interrupted'],
      },
      verification: {
        description: 'What the declared Checks said, `pending` when they never ran.',
        enum: ['pending', 'passed', 'failed'],
      },
      source_revision: {
        description:
          'What the Run ran against, when the record names it (ADR-0024 D-D). Absent on Runs the first epoch recorded, which named none. It states what was true then; no surface compares it with a tree as it is now.',
        $ref: '#/$defs/source_revision',
      },
      attempt: { type: 'integer', minimum: 1 },
      resumes_run_id: {
        description:
          'The interrupted Run this attempt continues (ADR-0034 D-C, D-O). It replaces the Stage-0 `prior_run_id`, which nothing had ever emitted and which carried no description at all — leaving two fields that almost mean the same thing is precisely what this contract refuses. Absent means this Run began from nothing.',
        type: 'string',
        minLength: 1,
      },
      decision: {
        type: 'object',
        required: [
          'id',
          'kind',
          'status',
          'target',
          'basis',
          'scope',
          'requested_by',
          'requested_at',
          'summary',
          'reason_code',
        ],
        properties: {
          id: { type: 'string' },
          kind: { type: 'string' },
          status: { type: 'string' },
          target: {
            type: 'object',
            required: ['type', 'id'],
            properties: { type: { type: 'string' }, id: { type: 'string' } },
            additionalProperties: false,
          },
          basis: {
            type: 'object',
            required: ['id', 'version'],
            properties: { id: { type: 'string' }, version: { type: 'string' } },
            additionalProperties: false,
          },
          scope: { type: 'array', minItems: 1, items: { type: 'string' } },
          requested_by: { type: 'string' },
          requested_at: { type: 'string' },
          actor: { type: 'string' },
          decided_at: { type: 'string' },
          summary: { type: 'string' },
          reason_code: { type: 'string' },
        },
        additionalProperties: false,
      },
      procedure: {
        type: 'object',
        required: ['id', 'version'],
        properties: { id: { type: 'string' }, version: { type: 'string' } },
        additionalProperties: false,
      },
      trace_id: { type: 'string', pattern: '^[0-9a-f]{32}$' },
      correlation_id: { type: 'string', minLength: 1 },
      causation_id: { type: 'string', minLength: 1 },
      capture_policy: { enum: ['minimal', 'standard', 'diagnostic'] },
      completion_conditions: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'statement', 'check_ids'],
          properties: {
            id: { type: 'string' },
            statement: { type: 'string' },
            check_ids: { type: 'array', items: { type: 'string' } },
          },
          additionalProperties: false,
        },
      },
      timeline: {
        type: 'array',
        items: {
          type: 'object',
          required: [
            'event_id',
            'at',
            'kind',
            'title',
            'detail',
            'signal_id',
            'case_id',
            'run_id',
            'procedure_id',
            'procedure_version',
            'decision_id',
            'trace_id',
            'correlation_id',
            'causation_id',
          ],
          properties: {
            event_id: { type: 'string' },
            at: { type: 'string' },
            kind: { type: 'string' },
            title: { type: 'string' },
            detail: { type: 'string' },
            signal_id: { type: 'string' },
            case_id: { type: 'string' },
            run_id: { type: 'string' },
            procedure_id: { type: 'string' },
            procedure_version: { type: 'string' },
            decision_id: { type: 'string' },
            step_id: { type: 'string' },
            check_id: { type: 'string' },
            trace_id: { type: 'string' },
            correlation_id: { type: 'string' },
            causation_id: { type: 'string' },
            reason_code: { type: 'string' },
          },
          additionalProperties: false,
        },
      },
      steps: {
        type: 'array',
        items: {
          type: 'object',
          required: ['step_id', 'title', 'executor', 'status', 'action', 'effect_ids'],
          properties: {
            step_id: { type: 'string' },
            title: { type: 'string' },
            executor: { type: 'string' },
            status: { type: 'string' },
            action: { type: 'string' },
            duration_ms: { type: 'integer', minimum: 0 },
            retry: { type: 'integer', minimum: 0 },
            replayed_from: {
              description:
                "This step was not performed by this Run: its answer was replayed from the named Run's record, at the position it held there (ADR-0034 D-H). Absent on every step this Run actually ran. A carried answer is never a carried verification — every Check is re-evaluated by the Run that reports it.",
              type: 'object',
              required: ['run_id', 'step_index'],
              properties: {
                run_id: { type: 'string', minLength: 1 },
                step_index: { type: 'integer', minimum: 1 },
              },
              additionalProperties: false,
            },
            check_id: { type: 'string' },
            bounded_output: { type: 'string' },
            publication_note: {
              description:
                "How much of what a person is being asked to review was actually verified (ADR-0036 D-F). Present only on a publish step whose effect was recorded; derived from `publication_result.observed`, stored nowhere, and identical in wording to the paragraph the pull-request body carries. It answers one question — is the diff a reader is shown the change that was verified? — and never states what a provider's page will list, because a pull request pins its own comparison point and renders on its own rules.",
              type: 'string',
            },
            details: {
              description:
                "This step's own facts, discriminated on `kind` (ADR-0050). Added at 0.6.0 and OPTIONAL: absent means the document was written before typed details existed, which is a fact about the document and never a gap to fill by parsing its prose.\n\n`kind` is the discriminant, and `executor` beside it is not: `executor` is a free string this contract has never constrained, and a surface that switched on it was inferring behaviour from a name. The five variants are the five kinds the compiled plan has (ADR-0045); the frozen `agent` alias reads as `inference` here for the same reason the projection upcasts it — the read model speaks one spelling.\n\nEverything here is derived from the record and is bounded by construction: no field carries a payload, an unbounded list, a raw prompt, a credential, or a byte a worker or a model wrote. The bounded EXTERNAL bytes a step produced stay where they have always been, in `bounded_output`, which is an evidence payload and nothing else.",
              $ref: '#/$defs/step_details',
            },
            effect_ids: { type: 'array', items: { type: 'string' } },
            execution: {
              type: 'object',
              required: ['model', 'effort', 'justification', 'redaction'],
              properties: {
                model: {
                  type: 'object',
                  required: ['id', 'label', 'cost_relative'],
                  properties: {
                    id: { type: 'string' },
                    label: { type: 'string' },
                    cost_relative: { type: 'number', minimum: 0 },
                  },
                  additionalProperties: false,
                },
                effort: { enum: ['low', 'medium', 'high', 'xhigh', 'max'] },
                selected_by: { enum: ['human', 'policy', 'agent-proposed'] },
                catalog_version: {
                  description:
                    "The Model Catalog version that resolved this execution's channel. Absent on every execution recorded before this field existed; absence is not an error.",
                  $ref: './common.schema.json#/$defs/semantic_version',
                },
                escalated: { type: 'boolean' },
                justification: { type: 'string' },
                composed_context: {
                  type: 'object',
                  required: [
                    'objective',
                    'scope_area_ids',
                    'packs',
                    'included',
                    'excluded',
                    'est_tokens',
                    'rationale',
                  ],
                  properties: {
                    recipe_of: { type: 'string' },
                    objective: { type: 'string' },
                    scope_area_ids: { type: 'array', items: { type: 'string' } },
                    packs: {
                      type: 'array',
                      items: {
                        type: 'object',
                        required: ['id', 'layer'],
                        properties: {
                          id: { type: 'string' },
                          layer: { enum: ['core', 'extension', 'project'] },
                          summary: { type: 'string' },
                        },
                        additionalProperties: false,
                      },
                    },
                    included: {
                      type: 'array',
                      items: {
                        type: 'object',
                        required: ['type', 'label', 'bytes'],
                        properties: {
                          type: { type: 'string' },
                          label: { type: 'string' },
                          bytes: { type: 'integer', minimum: 0 },
                          area_id: { type: 'string' },
                        },
                        additionalProperties: false,
                      },
                    },
                    excluded: {
                      type: 'array',
                      items: {
                        type: 'object',
                        required: ['label', 'reason'],
                        properties: { label: { type: 'string' }, reason: { type: 'string' } },
                        additionalProperties: false,
                      },
                    },
                    est_tokens: { type: 'integer', minimum: 0 },
                    rationale: { type: 'string' },
                  },
                  additionalProperties: false,
                },
                redaction: {
                  type: 'object',
                  required: ['sanitized', 'contains_model_reasoning', 'authored_text'],
                  properties: {
                    sanitized: { const: true },
                    contains_model_reasoning: { const: false },
                    authored_text: {
                      type: 'array',
                      items: {
                        type: 'object',
                        required: ['field', 'authored_by'],
                        properties: {
                          field: { type: 'string' },
                          authored_by: { enum: ['human', 'system'] },
                        },
                        additionalProperties: false,
                      },
                    },
                  },
                  additionalProperties: false,
                },
              },
              additionalProperties: false,
            },
          },
          additionalProperties: false,
        },
      },
      checks: {
        type: 'array',
        items: {
          type: 'object',
          required: [
            'result_id',
            'check_id',
            'version',
            'name',
            'status',
            'completion_condition_ids',
            'proof',
            'duration_ms',
            'reason_code',
          ],
          properties: {
            result_id: { type: 'string' },
            check_id: { type: 'string' },
            version: { type: 'string' },
            name: { type: 'string' },
            status: { type: 'string' },
            completion_condition_ids: { type: 'array', items: { type: 'string' } },
            proof: {
              type: 'array',
              items: {
                type: 'object',
                required: ['id', 'digest', 'availability', 'sanitized', 'truncated'],
                properties: {
                  id: { type: 'string' },
                  digest: { type: 'string', pattern: '^sha256:[0-9a-f]{64}$' },
                  availability: { type: 'string' },
                  sanitized: { type: 'boolean' },
                  truncated: { type: 'boolean' },
                },
                additionalProperties: false,
              },
            },
            duration_ms: { type: 'integer', minimum: 0 },
            reason_code: { type: 'string' },
            feedback_signal_id: { type: 'string' },
          },
          additionalProperties: false,
        },
      },
      effects: {
        type: 'array',
        items: {
          type: 'object',
          required: ['effect_id', 'type', 'summary', 'reversible'],
          properties: {
            effect_id: { type: 'string' },
            type: { type: 'string' },
            summary: { type: 'string' },
            reversible: { type: 'boolean' },
            files: { type: 'array', items: { type: 'string' } },
          },
          additionalProperties: false,
        },
      },
      failures: {
        type: 'array',
        items: {
          type: 'object',
          required: ['code', 'category', 'message', 'retryable', 'step_id'],
          properties: {
            code: { type: 'string' },
            category: { type: 'string' },
            message: { type: 'string' },
            retryable: { type: 'boolean' },
            step_id: { type: 'string' },
          },
          additionalProperties: false,
        },
      },
      reason_codes: { type: 'array', items: { type: 'string' } },
      feedback_safety: {
        description:
          'Optional since 0.2.0. A surface that implements no FeedbackGuard omits this object entirely rather than reporting limits nothing enforces (ADR-0009).',
        type: 'object',
        required: [
          'origin_run_id',
          'feedback_depth',
          'maximum_depth',
          'deduplication_window',
          'rate_limit',
          'circuit_breaker',
          'mutation_authority',
        ],
        properties: {
          origin_run_id: { type: 'string' },
          feedback_depth: { type: 'integer', minimum: 0 },
          maximum_depth: { type: 'integer', minimum: 1 },
          deduplication_window: { type: 'string' },
          rate_limit: { type: 'string' },
          circuit_breaker: { enum: ['closed', 'open'] },
          mutation_authority: { const: false },
        },
        additionalProperties: false,
      },
      diagnostics: {
        type: 'object',
        required: [
          'bundle_available',
          'required_truth_record_count',
          'optional_telemetry_record_count',
          'expires_at',
          'redaction_count',
          'truncated_record_count',
          'payload_limit_bytes',
          'verbosity_changes_truth',
        ],
        properties: {
          bundle_available: { type: 'boolean' },
          required_truth_record_count: { type: 'integer', minimum: 0 },
          optional_telemetry_record_count: { type: 'integer', minimum: 0 },
          expires_at: { type: ['string', 'null'] },
          redaction_count: { type: 'integer', minimum: 0 },
          truncated_record_count: { type: 'integer', minimum: 0 },
          payload_limit_bytes: { type: 'integer', minimum: 1 },
          verbosity_changes_truth: { const: false },
        },
        additionalProperties: false,
      },
    },
    additionalProperties: false,
    $defs: {
      step_details: {
        title: 'RunExplanationStepDetails',
        description:
          'The closed set of step details. A sixth member is a product decision — a sixth executor kind — and not an extension point, exactly as `CompiledStep` is closed on the execution side (ADR-0045).',
        oneOf: [
          { $ref: '#/$defs/command_details' },
          { $ref: '#/$defs/delegation_details' },
          { $ref: '#/$defs/inference_details' },
          { $ref: '#/$defs/check_details' },
          { $ref: '#/$defs/publish_details' },
        ],
      },
      command_details: {
        title: 'RunExplanationCommandDetails',
        description:
          'What the reviewed bound command did. `status` beside it says whether the step passed; these say why, and until 0.6.0 the exit code reached a reader only inside a sentence in `failures[]`.',
        type: 'object',
        required: ['kind', 'timed_out', 'output_retained'],
        properties: {
          kind: { const: 'command' },
          exit_code: {
            description:
              'What the process exited with. `null` when it was killed by a signal or never produced one — an absence stated rather than a zero invented.',
            type: ['integer', 'null'],
          },
          timed_out: {
            description:
              'Whether the reviewed timeout for this binding was exceeded. Reviewed bounds are a Profile fact; this is what happened against them.',
            type: 'boolean',
          },
          output_retained: {
            description:
              "Whether the evidence store still holds this step's output. Computed from the store as it is now, never rewritten into history: in a fresh clone the payload is absent, and `bounded_output` is then absent too while the recorded Check result stands unchanged.",
            type: 'boolean',
          },
          workspace: {
            description:
              "Which tree it ran in. Absent means the consumer's own, which is the ordinary case; `delegated-workspace` means the clone a delegation step left behind.",
            enum: ['delegated-workspace'],
          },
        },
        additionalProperties: false,
      },
      delegation_details: {
        title: 'RunExplanationDelegationDetails',
        description:
          "What the runner OBSERVED of a delegated worker, and none of it is what the worker said about itself. The Brief is system-input and never system-output (ADR-0025 D-B); the worker's own stdout is Proof and is read by nothing. Until 0.6.0 every field here was a sentence in `bounded_output` above the patch, which is exactly the shape that invites a later surface to read it back.",
        type: 'object',
        required: [
          'kind',
          'worker_ref',
          'brief',
          'timed_out',
          'patch_retained',
          'workspace',
          'diff',
          'boundary',
        ],
        properties: {
          kind: { const: 'delegation' },
          worker_ref: {
            description:
              'The reviewed bound command the worker ran as. A human accepted the binding and its bounds; nothing here is a path or a command line.',
            type: 'string',
            minLength: 1,
          },
          brief: {
            description:
              'The Brief the worker was given, by identity and by the digest the acceptance pinned. Its text is not here: what was accepted is bytes a person read, and the digest is what binds them.',
            type: 'object',
            required: ['brief_id', 'version', 'digest'],
            properties: {
              brief_id: { type: 'string' },
              version: { type: 'string' },
              digest: { $ref: './common.schema.json#/$defs/sha256_digest' },
            },
            additionalProperties: false,
          },
          exit_code: {
            description:
              'What the worker exited with. An observation, which decided nothing: a Check decides.',
            type: ['integer', 'null'],
          },
          timed_out: { type: 'boolean' },
          patch_retained: {
            description:
              'Whether the evidence store still holds the observed diff. Computed from the store as it is now, never rewritten into history: in a fresh clone the payload is absent, `bounded_output` is absent with it, and this is what says so. Until 0.6.0 the absence was a sentence inside the rendering, which is exactly the kind of fact that falls out of a readout when the rendering changes.',
            type: 'boolean',
          },
          workspace: {
            description:
              'The standalone clone the worker ran in, and the one thing this product refuses to overstate about it.',
            type: 'object',
            required: ['base_revision', 'isolation'],
            properties: {
              base_revision: {
                description:
                  "The revision the clone was made from, and the candidate commit's only parent.",
                type: 'string',
                pattern: '^[0-9a-f]{40,64}$',
              },
              isolation: {
                description:
                  "Workspace isolation, and not a security boundary: the worker ran under the operator's own OS user and nothing confined it. A closed value rather than a sentence, so a renderer states the whole qualification and cannot compress it into a chip.",
                const: 'workspace-not-security',
              },
            },
            additionalProperties: false,
          },
          diff: {
            description:
              'The shape of the change, as the RUNNER measured it against the revision the clone was made from. The worker was never asked what it changed. The patch itself is the evidence payload in `bounded_output`.',
            type: 'object',
            required: ['files_changed', 'insertions', 'deletions', 'paths_truncated'],
            properties: {
              files_changed: { type: 'integer', minimum: 0 },
              insertions: { type: 'integer', minimum: 0 },
              deletions: { type: 'integer', minimum: 0 },
              paths_truncated: {
                description:
                  'Whether the changed-path list the record carries hit its bound. Stated, so a reader never mistakes a bounded list for a complete one.',
                type: 'boolean',
              },
            },
            additionalProperties: false,
          },
          boundary: {
            description:
              "Whether the consumer's own repository was unchanged while the worker ran, and how many paths the observation excluded. Runner-observed, and the Run is failed on it when it is false.",
            type: 'object',
            required: ['unchanged', 'excludes'],
            properties: {
              unchanged: { type: 'boolean' },
              excludes: { type: 'integer', minimum: 0 },
            },
            additionalProperties: false,
          },
          worker_model: {
            description:
              'What the reviewed binding ASKED FOR, and what the runner supplied (ADR-0058 D-I). It mirrors `delegation_result.worker_model`, on the envelope since 0.12.0 and the authoritative copy; this is the explanation\'s reading of it, added at 0.8.0 and derived from nothing else. OPTIONAL, and the absence travels: a binding that declared no model carries none, and a document written before 0.8.0 carries none.\n\nWording rule 19 governs every surface that renders it. It says the tier and the effort were **requested**; it never says the worker used them, ran on them, or was that model, and it never labels them "reported" — nothing reported anything. It never prints the catalog entry\'s own `label`, which describes an answer channel — a live call billed to an API account — that is not in play: a delegated worker is billed to its own subscription and makes no such call, so printing the label would make the product lie.\n\nThe reason the person wrote for the binding is not here, for the same reason it is not in the record: it belongs to the Profile, where it was reviewed.',
            type: 'object',
            required: ['catalog_id', 'effort', 'wire_model_id'],
            properties: {
              catalog_id: {
                $ref: './common.schema.json#/$defs/definition_id',
                description:
                  'The tier a human accepted on the binding — a tier, never a generation.',
              },
              effort: { $ref: './common.schema.json#/$defs/effort' },
              wire_model_id: {
                type: 'string',
                minLength: 1,
                description:
                  "The concrete model id the runner put in the worker's environment, read from the record rather than re-derived from whichever catalog this build ships.",
              },
            },
            additionalProperties: false,
          },
          candidate: {
            description:
              "The candidate identity this delegation recorded, when it made one (ADR-0057 D-D). It mirrors `delegation_result.candidate`, on the envelope since 0.10.0 and the authoritative copy; this is the explanation's reading of it, added at 0.7.0 and derived from nothing else. OPTIONAL, and the absence travels: a delegation that made no candidate carries none, and a document written before 0.7.0 carries none — absence is the honest answer, never a gap a decoder fills. The identity is shown as a FACT in the recorded register; it is never a second place a surface derives a continuation offer from, because resumability is decided by one module (ADR-0050 D-H). The artifact's bytes never appear anywhere; the digest is what names them.",
            type: 'object',
            required: ['origin_run_id', 'commit', 'ref', 'artifact_digest'],
            properties: {
              origin_run_id: {
                $ref: './common.schema.json#/$defs/entity_id',
                description:
                  "The first Run of this attempt's continuation chain, whose identity the candidate ref is a pure function of (ADR-0039 D-G).",
              },
              commit: {
                type: 'string',
                pattern: '^[0-9a-f]{40,64}$',
                description:
                  "The candidate commit: the observed tree, with the clone's base revision as its only parent.",
              },
              ref: {
                type: 'string',
                pattern: '^refs/heads/continuity/candidate/[a-z][a-z0-9-]*-[0-9a-f]{12}$',
                description:
                  'The reserved ref this candidate is published under, a pure function of `origin_run_id`.',
              },
              artifact_digest: {
                $ref: './common.schema.json#/$defs/sha256_digest',
                description:
                  "SHA-256 of the durable artifact's bytes, which is also its file name under `.continuity/candidates/`.",
              },
            },
            additionalProperties: false,
          },
        },
        additionalProperties: false,
      },
      inference_details: {
        title: 'RunExplanationInferenceDetails',
        description:
          'What shape the answer was asked for, and whether the answer itself is still retained. The answer is the evidence payload in `bounded_output`; no prompt, no reasoning channel and no model text reaches this object, because none is ever requested or stored.',
        type: 'object',
        required: ['kind', 'answer_ref', 'answer_retained'],
        properties: {
          kind: { const: 'inference' },
          answer_ref: {
            description:
              'The declared answer shape this step was bound to. A recorded answer that no longer matches it is what refuses a continuation by name, and until 0.6.0 no surface said what the shape was.',
            type: 'string',
            minLength: 1,
          },
          answer_retained: { type: 'boolean' },
        },
        additionalProperties: false,
      },
      check_details: {
        title: 'RunExplanationCheckDetails',
        description:
          "The recorded Check result this step produced. The step's `check_id` names WHICH Check; this names WHICH RESULT, and the result is the entry in `checks[]` that carries the Proof.",
        type: 'object',
        required: ['kind', 'result_id'],
        properties: { kind: { const: 'check' }, result_id: { type: 'string', minLength: 1 } },
        additionalProperties: false,
      },
      publish_details: {
        title: 'RunExplanationPublishDetails',
        description:
          "An effect's three facts, kept as three and kept structural (ADR-0029 D-F): what was authorized, what was attempted, and what the provider ANSWERED. It mirrors `event-run-step-completed.schema.json`'s `publication_result`, which is the authoritative copy; this is the explanation's reading of it and is derived from nothing else.\n\nTwo differences from the record, both deliberate. The per-half DURATIONS are not here: a timing is operational telemetry and this plane is explanation, and the step's own `duration_ms` is the one timing an explanation carries. And a publish step carries no `bounded_output` at all — there was never an evidence payload under it, which is precisely why the version before this one used that field to transport these facts as three labelled lines.",
        type: 'object',
        required: ['kind', 'intent', 'act', 'observed'],
        properties: {
          kind: { const: 'publish' },
          intent: {
            description: 'What was authorized and resolved, before anything was attempted.',
            type: 'object',
            required: [
              'decision_id',
              'grant',
              'provider',
              'container',
              'host',
              'ref',
              'base_branch',
              'diff_digest',
              'commit',
            ],
            properties: {
              decision_id: { type: 'string' },
              grant: { type: 'string' },
              provider: { type: 'string' },
              container: { type: 'string' },
              host: { type: 'string' },
              ref: { type: 'string' },
              base_branch: { type: 'string' },
              diff_digest: { type: 'string' },
              commit: { type: 'string' },
            },
            additionalProperties: false,
          },
          act: {
            description:
              'What was attempted, and how each half ended. An unattempted half carries none of the fields that describe an attempt.',
            type: 'object',
            required: ['push', 'pull_request'],
            properties: {
              push: {
                type: 'object',
                required: ['attempted'],
                properties: {
                  attempted: { type: 'boolean' },
                  refspec: { type: 'string' },
                  reported_success: {
                    description:
                      "What git's exit code claimed. It is a claim; `observed.remote_ref_sha` is the observation.",
                    type: 'boolean',
                  },
                  detail: { type: 'string' },
                },
                additionalProperties: false,
              },
              pull_request: {
                type: 'object',
                required: ['attempted'],
                properties: {
                  attempted: { type: 'boolean' },
                  status: { type: 'integer' },
                  detail: { type: 'string' },
                },
                additionalProperties: false,
              },
            },
            additionalProperties: false,
          },
          observed: {
            description: 'What the provider ANSWERED, read back rather than inferred.',
            type: 'object',
            required: ['remote_ref_sha', 'pull_request'],
            properties: {
              already_held: {
                description:
                  'What the provider already held for this candidate identity BEFORE the act began (ADR-0047 D-D). Absent on a publication recorded before the arm observed before acting.',
                type: 'object',
                required: ['branch', 'pull_request'],
                properties: {
                  branch: { enum: ['absent', 'matching', 'conflicting'] },
                  pull_request: { enum: ['absent', 'matching', 'conflicting', 'unobserved'] },
                },
                additionalProperties: false,
              },
              remote_ref_sha: { type: ['string', 'null'] },
              pull_request: {
                type: ['object', 'null'],
                required: ['number', 'state', 'url'],
                properties: {
                  number: { type: 'integer' },
                  state: { type: 'string' },
                  url: { type: 'string' },
                },
                additionalProperties: false,
              },
              base_branch: {
                description:
                  'What the base branch held when the candidate was pushed. Absent on a record written before the observation existed, and an absence is never a zero.',
                type: 'object',
                required: ['sha', 'contains_base_revision', 'commits_not_on_base_branch'],
                properties: {
                  sha: { type: ['string', 'null'] },
                  contains_base_revision: { type: ['boolean', 'null'] },
                  commits_not_on_base_branch: { type: ['integer', 'null'] },
                },
                additionalProperties: false,
              },
            },
            additionalProperties: false,
          },
        },
        additionalProperties: false,
      },
      source_revision: {
        title: 'SourceRevision',
        description:
          'What the Run ran against, stated rather than left absent: a git workspace names its HEAD and whether the tree was dirty; a workspace that is not a git repository says so explicitly. A copy names the copy’s own HEAD — the record claims no more than that, and so does a nested workspace, whose revision is the one of the repository it belongs to.',
        oneOf: [
          {
            type: 'object',
            required: ['head', 'dirty'],
            properties: {
              head: {
                description:
                  'A git object id, in either hash the repository was created with: 40 hex characters under the default sha1 object format, 64 under --object-format=sha256 (ADR-0026 D-C, F1).',
                type: 'string',
                pattern: '^(?:[0-9a-f]{40}|[0-9a-f]{64})$',
              },
              dirty: {
                type: 'boolean',
                description: 'Whether the working tree differed from HEAD when the Run started.',
              },
            },
            additionalProperties: false,
          },
          {
            type: 'object',
            required: ['untracked'],
            properties: {
              untracked: {
                const: true,
                description:
                  'The workspace is not a git repository. Stated explicitly, never a silent absence.',
              },
            },
            additionalProperties: false,
          },
        ],
      },
    },
  },
  'run-through-0-3.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/run-through-0-3.schema.json',
    title: 'RunThrough03',
    description:
      'The Run as the first epoch recorded it: one fused `status` enum, and no record of the tree it ran against. Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0.',
    type: 'object',
    required: [
      'run_id',
      'case_id',
      'attempt',
      'procedure_id',
      'procedure_version',
      'procedure_digest',
      'resolved_checks',
      'status',
      'started_at',
      'started_by',
      'decision_id',
      'signal_id',
      'trace_id',
      'correlation_id',
      'causation_id',
    ],
    properties: {
      run_id: { $ref: './common.schema.json#/$defs/entity_id' },
      case_id: { $ref: './common.schema.json#/$defs/entity_id' },
      attempt: { type: 'integer', minimum: 1 },
      procedure_id: { $ref: './common.schema.json#/$defs/definition_id' },
      procedure_version: { $ref: './common.schema.json#/$defs/semantic_version' },
      procedure_digest: { $ref: './common.schema.json#/$defs/sha256_digest' },
      resolved_checks: {
        type: 'array',
        items: {
          type: 'object',
          required: ['check_id', 'version', 'digest'],
          properties: {
            check_id: { $ref: './common.schema.json#/$defs/definition_id' },
            version: { $ref: './common.schema.json#/$defs/semantic_version' },
            digest: { $ref: './common.schema.json#/$defs/sha256_digest' },
          },
          additionalProperties: false,
        },
        minItems: 1,
      },
      status: { enum: ['running', 'complete', 'failed', 'interrupted'] },
      started_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      started_by: { $ref: './common.schema.json#/$defs/actor' },
      decision_id: { $ref: './common.schema.json#/$defs/entity_id' },
      signal_id: { $ref: './common.schema.json#/$defs/entity_id' },
      trace_id: { $ref: './common.schema.json#/$defs/trace_id' },
      correlation_id: { $ref: './common.schema.json#/$defs/correlation_id' },
      causation_id: { $ref: './common.schema.json#/$defs/correlation_id' },
    },
    additionalProperties: false,
  },
  'run.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/run.schema.json',
    title: 'Run',
    description:
      'One durable execution attempt bound to exact Procedure and Check definition digests, carrying its execution outcome and its verification outcome as two facts. Presentation verbosity and capture policy are deliberately absent: neither may enter product truth. From envelope 0.8.0 a Run may name the interrupted Run it continues (`resumes_run_id`, ADR-0034 D-C); it stays one attempt either way, because a continuation is a new Run rather than a reopening of an old one.',
    type: 'object',
    required: [
      'run_id',
      'case_id',
      'attempt',
      'procedure_id',
      'procedure_version',
      'procedure_digest',
      'resolved_checks',
      'execution',
      'verification',
      'started_at',
      'started_by',
      'decision_id',
      'signal_id',
      'trace_id',
      'correlation_id',
      'causation_id',
    ],
    properties: {
      run_id: { $ref: './common.schema.json#/$defs/entity_id' },
      case_id: { $ref: './common.schema.json#/$defs/entity_id' },
      attempt: { type: 'integer', minimum: 1 },
      procedure_id: { $ref: './common.schema.json#/$defs/definition_id' },
      procedure_version: { $ref: './common.schema.json#/$defs/semantic_version' },
      procedure_digest: { $ref: './common.schema.json#/$defs/sha256_digest' },
      resolved_checks: {
        type: 'array',
        items: {
          type: 'object',
          required: ['check_id', 'version', 'digest'],
          properties: {
            check_id: { $ref: './common.schema.json#/$defs/definition_id' },
            version: { $ref: './common.schema.json#/$defs/semantic_version' },
            digest: { $ref: './common.schema.json#/$defs/sha256_digest' },
          },
          additionalProperties: false,
        },
        minItems: 1,
      },
      execution: {
        description:
          'How this execution attempt ended: `pending` while it runs. One of the two facts the fused status mixed (ADR-0024 D-C). The `unknown`/`inconclusive`/reconciliation vocabulary stays deleted.',
        enum: ['pending', 'succeeded', 'failed', 'interrupted'],
      },
      verification: {
        description:
          'What this Run’s declared Checks said: `pending` until they run, and honestly `pending` forever when they never ran. A Run whose command failed ends execution `failed` and verification `pending` — verification did not happen, rather than having failed.',
        enum: ['pending', 'passed', 'failed'],
      },
      source_revision: {
        $ref: '#/$defs/source_revision',
        description:
          'The state of the tree this Run targeted (ADR-0024 D-D). Optional on the record only because the in-memory Run spans both epochs and the first epoch recorded none; the envelope requires it on every Run started at 0.4.0, so a new Run can never omit it silently.',
      },
      resumes_run_id: {
        $ref: './common.schema.json#/$defs/entity_id',
        description:
          'The interrupted Run this attempt continues (ADR-0034 D-C). A resumed attempt is a NEW Run with its own id, its own attempt number, its own `started_at`, `started_by`, `source_revision`, `trace_id`, `correlation_id` and `decision_id` — this one field is what makes it a continuation rather than a fresh attempt, and it is written at `run.started`, before anything executes. Absent means this Run began from nothing, which is what every Run written before this field existed means. It names the IMMEDIATE predecessor and never a chain: a reader walks backwards hop by hop, and each record is locally true.',
      },
      started_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      started_by: { $ref: './common.schema.json#/$defs/actor' },
      decision_id: { $ref: './common.schema.json#/$defs/entity_id' },
      signal_id: { $ref: './common.schema.json#/$defs/entity_id' },
      trace_id: { $ref: './common.schema.json#/$defs/trace_id' },
      correlation_id: { $ref: './common.schema.json#/$defs/correlation_id' },
      causation_id: { $ref: './common.schema.json#/$defs/correlation_id' },
    },
    additionalProperties: false,
    $defs: {
      source_revision: {
        title: 'SourceRevision',
        description:
          'What the Run ran against, stated rather than left absent: a git workspace names its HEAD and whether the tree was dirty; a workspace that is not a git repository says so explicitly. A copy names the copy’s own HEAD — the record claims no more than that, and so does a nested workspace, whose revision is the one of the repository it belongs to.',
        oneOf: [
          {
            type: 'object',
            required: ['head', 'dirty'],
            properties: {
              head: {
                description:
                  'A git object id, in either hash the repository was created with: 40 hex characters under the default sha1 object format, 64 under --object-format=sha256. Gating on 40 alone reported a plainly existing sha256 repository as untracked (ADR-0026 D-C, F1).',
                type: 'string',
                pattern: '^(?:[0-9a-f]{40}|[0-9a-f]{64})$',
              },
              dirty: {
                type: 'boolean',
                description: 'Whether the working tree differed from HEAD when the Run started.',
              },
            },
            additionalProperties: false,
          },
          {
            type: 'object',
            required: ['untracked'],
            properties: {
              untracked: {
                const: true,
                description:
                  'The workspace is not a git repository. Stated explicitly, never a silent absence.',
              },
            },
            additionalProperties: false,
          },
        ],
      },
    },
  },
  'signal-inspection.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/signal-inspection.schema.json',
    title: 'SignalInspection',
    description:
      "The document `continuity inspect signal --format json` prints and the Studio snapshot composes from (ADR-0055 D-B). Derived at read time from the accepted Signal record and persisted nowhere: it is the record's fields plus the labels every surface owes an external reference (ADR-0028 D-J). Born versioned at 0.1.0; nothing ever re-reads this document, so there is no historical shape to accept and `schema_version` is a const.",
    type: 'object',
    required: [
      'schema_version',
      'signal_id',
      'envelope_id',
      'envelope_digest',
      'type',
      'source',
      'subject',
      'summary',
      'fingerprint',
      'mutation_authority',
      'received_at',
      'correlation_id',
      'causation_id',
      'trace_id',
      'evidence_refs',
    ],
    properties: {
      schema_version: {
        const: '0.1.0',
        description:
          'One version, the one this runtime writes. A derived document nothing decodes back needs no version range and no decoder (ADR-0055 D-B).',
      },
      signal_id: { $ref: './common.schema.json#/$defs/entity_id' },
      envelope_id: {
        type: 'string',
        minLength: 1,
        description: 'The id carried by the submitted envelope, kept as provenance.',
      },
      envelope_digest: { $ref: './common.schema.json#/$defs/sha256_digest' },
      type: { type: 'string', minLength: 1 },
      source: { type: 'string', minLength: 1 },
      subject: { type: 'string' },
      summary: { type: 'string', minLength: 1 },
      fingerprint: { type: 'string', minLength: 1 },
      mutation_authority: { const: false },
      received_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      correlation_id: { $ref: './common.schema.json#/$defs/correlation_id' },
      causation_id: { $ref: './common.schema.json#/$defs/correlation_id' },
      trace_id: { $ref: './common.schema.json#/$defs/trace_id' },
      evidence_refs: { type: 'array', items: { type: 'string' } },
      external_ref: { $ref: './common.schema.json#/$defs/external_ref' },
      external_ref_note: {
        type: 'object',
        description:
          "The labels every surface owes an external reference (ADR-0028 D-J): which field is the identity, which are mutable display values, and that a title is observed rather than accepted scope. Present exactly when `external_ref` is; the labels travel with the data so no reader can mistake a tracker's current words for what a person agreed to.",
        required: ['item_id', 'container', 'display_key', 'summary', 'authority'],
        properties: {
          item_id: { type: 'string', minLength: 1 },
          container: { type: 'string', minLength: 1 },
          display_key: { type: 'string', minLength: 1 },
          summary: { type: 'string', minLength: 1 },
          authority: { type: 'string', minLength: 1 },
        },
        additionalProperties: false,
      },
    },
    dependentRequired: { external_ref: ['external_ref_note'], external_ref_note: ['external_ref'] },
    additionalProperties: false,
  },
  'signal-record.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/signal-record.schema.json',
    title: 'SignalRecord',
    description:
      'An accepted Signal. It carries bounded facts and a digest of its envelope; it never carries mutation authority. Since 0.6.0 it may also carry the immutable external reference a poll observed (ADR-0028 D-D) — optional, because a Signal a human typed has no origin outside this machine, and because every Signal written before polling existed is exactly this shape without it.',
    type: 'object',
    required: [
      'signal_id',
      'envelope_id',
      'envelope_digest',
      'type',
      'source',
      'subject',
      'summary',
      'fingerprint',
      'mutation_authority',
      'received_at',
      'correlation_id',
      'causation_id',
      'trace_id',
      'evidence_refs',
    ],
    properties: {
      signal_id: { $ref: './common.schema.json#/$defs/entity_id' },
      envelope_id: {
        type: 'string',
        minLength: 1,
        description: 'The id carried by the submitted envelope, kept as provenance.',
      },
      envelope_digest: { $ref: './common.schema.json#/$defs/sha256_digest' },
      type: { type: 'string', minLength: 1 },
      source: { type: 'string', minLength: 1 },
      subject: { type: 'string' },
      summary: { type: 'string', minLength: 1 },
      fingerprint: { type: 'string', minLength: 1 },
      mutation_authority: { const: false },
      received_at: { $ref: './common.schema.json#/$defs/iso_date_time' },
      correlation_id: { $ref: './common.schema.json#/$defs/correlation_id' },
      causation_id: { $ref: './common.schema.json#/$defs/correlation_id' },
      trace_id: { $ref: './common.schema.json#/$defs/trace_id' },
      evidence_refs: { type: 'array', items: { type: 'string' } },
      external_ref: { $ref: './common.schema.json#/$defs/external_ref' },
    },
    additionalProperties: false,
  },
  'signal.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/signal.schema.json',
    title: 'Continuity Signal',
    description:
      'Review-draft CloudEvents 1.0-compatible Signal envelope for Stage 0. This is the only ingress: `continuity poll` submits exactly this shape through exactly the same gateway `continuity signal submit` uses, so a polled Signal is an envelope a human could have typed, and a poll has no privileged path (ADR-0028 D-E).',
    type: 'object',
    required: [
      'specversion',
      'id',
      'source',
      'type',
      'time',
      'subject',
      'datacontenttype',
      'correlationid',
      'causationid',
      'traceparent',
      'data',
    ],
    properties: {
      specversion: { const: '1.0' },
      id: { type: 'string', minLength: 1 },
      source: { type: 'string', format: 'uri-reference' },
      type: { type: 'string', pattern: '^[a-z0-9]+(?:[.-][a-z0-9]+)+$' },
      time: { type: 'string', format: 'date-time' },
      subject: { type: 'string' },
      datacontenttype: { const: 'application/json' },
      correlationid: { type: 'string', minLength: 1 },
      causationid: { type: 'string', minLength: 1 },
      traceparent: {
        type: 'string',
        pattern: '^[0-9a-f]{2}-[0-9a-f]{32}-[0-9a-f]{16}-[0-9a-f]{2}$',
      },
      data: {
        type: 'object',
        required: ['summary', 'fingerprint', 'mutation_authority', 'evidence_refs'],
        properties: {
          summary: { type: 'string', minLength: 1 },
          fingerprint: { type: 'string', minLength: 1 },
          mutation_authority: { const: false },
          evidence_refs: { type: 'array', items: { type: 'string' } },
          external_ref: { $ref: './common.schema.json#/$defs/external_ref' },
        },
        additionalProperties: true,
      },
    },
    additionalProperties: true,
  },
  'step-execution.schema.json': {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: 'https://continuity.local/schemas/step-execution.schema.json',
    title: 'StepExecution',
    description:
      'What one `agent` step was executed with. The model id is opaque: the domain never branches on it. No escalation, no prior Run, no retry, and no cost of any kind is recorded; actual token usage is operational telemetry and never appears here.',
    type: 'object',
    required: ['model_id', 'effort', 'selected_by', 'justification', 'composed_context'],
    properties: {
      model_id: { $ref: './common.schema.json#/$defs/definition_id' },
      effort: { $ref: './common.schema.json#/$defs/effort' },
      selected_by: { enum: ['human', 'policy', 'agent-proposed'] },
      justification: { type: 'string', minLength: 1 },
      composed_context: { $ref: './composed-context.schema.json' },
      provenance: {
        description:
          "Present when the answer was supplied by an external agent through the submission surface. The reported model id inside is the submitter's claim, shown as 'reported, not verified' on every surface; trust in the answer comes from the grounding Check.",
        $ref: './common.schema.json#/$defs/answer_provenance',
      },
      requested: {
        description:
          "The Procedure's advisory model request for an externally answered step: recorded and shown, never enforced.",
        $ref: './common.schema.json#/$defs/model_selection',
      },
      catalog_version: {
        description:
          "The Model Catalog version that resolved this execution's channel, captured at the actual routed invoke rather than at Procedure load-time validation. Absent on every execution recorded before this field existed; absence is not an error and is never treated as 'version unknown'.",
        $ref: './common.schema.json#/$defs/semantic_version',
      },
    },
    additionalProperties: false,
  },
};

/** File names of the canonical schemas, sorted. */
export const canonicalSchemaNames: readonly string[] = Object.keys(canonicalSchemas);
