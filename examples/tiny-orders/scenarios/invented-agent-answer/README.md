# Scenario overlay: an invented agent answer

The same file as [`grounded-agent-answer`](../grounded-agent-answer/README.md)
with one difference: the second citation, `orders outbox retries a failed
dispatch`, names a test that does not exist. It is plausible, it is well
formed, and it is wrong — the shape a confident invention actually takes.

`official.citations-are-grounded@1.0.0` compares every returned string against
the report the answer was composed from, does not find this one, and fails with
`citation-ungrounded`. The Case is blocked.

The answer was written by hand precisely because a live model cannot be asked
to invent a specific test name on cue.
