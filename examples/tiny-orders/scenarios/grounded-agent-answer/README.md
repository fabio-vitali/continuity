# Scenario overlay: a grounded agent answer

Adds `.continuity/recorded-answers.json`, the file an `agent` step is answered
from. **No model is invoked**: a human wrote this answer, and Continuity replays
it through the catalogued model `recorded.no-model-invoked`.

Both cited assertions really are published by Tiny Orders' own test report, so
`official.citations-are-grounded@1.0.0` passes and the Case is verified.

Pair with [`invented-agent-answer`](../invented-agent-answer/README.md), which
differs only in what the answer claims.
