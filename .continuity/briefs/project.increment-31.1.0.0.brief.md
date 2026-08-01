# Increment 31 — the loop moves onto the record

The design record is ADR-0054 (`docs/decisions/0054-the-loop-moves-onto-the-record.md`).
This Brief condenses its outcomes so the increment's design travels on this
repository's own record, pinned by digest; the handoff file under
`~/continuity-handoffs/` continues to exist as derived paperwork beside it.

## What this increment is for

The self-hosted loop begins, on the owner's decision of 2026-08-01 — his own
words: _"let's start with self-hosted loop, we'll complete the Studio with
Continuity feature."_ The development loop's own artifacts become the
product's, using only mechanisms the product already has:

1. the increment's ask enters as a **Signal**, the owner's words verbatim;
2. its design brief becomes this **accepted Brief**, digest-pinned;
3. its **Case** opens from the ask and names the same eleven completion facts
   every increment since increment 6 has declared;
4. its verification and closing claims are carried by an explicitly approved
   **Run**: the declared command, an inference step answered through the
   `agent-submission` channel, and the Checks that judge both — so the
   increment's closing assertions are recorded, cited, and checked against the
   declared command's own report rather than stated in chat;
5. every act is performed with the **packed public artifact**, which is
   ADR-0006 §2's own requirement for self-hosting.

One correctness gap is closed inside this increment, fail-first, as named
scope (ADR-0053 D-F item 3; ADR-0054 D-C): `submitAgentAnswer` took the writer
lock without the write session, so it swept no abandoned Run. Post-fix, a
submission that finds an abandoned Run appends nothing beyond the sweep it was
owed, and the submission itself still appends no ledger event.

## What this increment must not do

No new public noun and no new mechanism beyond the fix. No contract or schema
version moves. No provider write of any kind: this repository is not pushed,
its increment branch keeps no upstream and no tag at its head, and the owner's
standing grant of 2026-08-01 — which opened the product's own landing path on
this repository — stands unexercised here. No unattended schedule. Nothing
enters or leaves the deferral ledger, and no trigger's wording moves. Nothing
retires yet: the record becomes able to carry what would retire, and a handoff
section is dropped only when a later session proves the record already
carries it.

## What done means

The increment-31 Case is completed on the committed record by a real Run
through its declared Checks, performed with the packed artifact; the
`submitAgentAnswer` fix is green with its fail-first evidence in the history;
every verification lane exits 0; and the Studio-completion arc — the owner's
target: every act except the publish grant — is recorded as the loop's first
workload, with nothing of it admitted here (ADR-0054 D-E).
