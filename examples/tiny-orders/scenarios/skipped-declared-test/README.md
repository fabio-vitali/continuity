# Scenario: the declared test is skipped

These files are copied over a fresh copy of the base fixture. They replace
`src/outbox.test.ts` so that the declared assertion — `orders outbox dispatches
once` — carries a `# SKIP` directive.

The suite still **exits 0**: the `command` step passes. The declared Check
nevertheless fails with `test-skipped`, and the Case does not complete.

That is the point of the scenario. Completion follows declared Checks and Proof,
not command success alone.
