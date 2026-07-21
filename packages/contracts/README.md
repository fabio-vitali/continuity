# Contracts

This Stage 0 package contains the typed fixture model used by Studio and two review-draft JSON
Schemas. It deliberately contains no runtime engine or generated transport client.

JSON Schema Draft 2020-12 is the canonical direction for public contracts. The TypeScript fixture
types are hand-maintained for the prototype only; runtime work must introduce validated schemas and
generated types together rather than treating these prototype interfaces as a second authority.

The fixture demonstrates:

- stable Signal, Case, Run, Procedure, Check, Decision, and evidence identities;
- W3C-compatible trace identifiers plus correlation and causation;
- required product truth that is invariant across presentation verbosity;
- optional diagnostic capture with explicit expiry and sanitization;
- feedback depth, deduplication, rate limits, and circuit breaking;
- Signals that never carry mutation authority.
