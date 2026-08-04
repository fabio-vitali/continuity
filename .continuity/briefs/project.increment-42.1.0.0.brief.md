# Increment 42 — one fact, two surfaces, one clause

The design record is ADR-0065, and this Brief condenses it: what the increment is
for, what it must not do, and what done means.

## What it is for

**One law, one step further** (D-1). ADR-0063 applied it to the payload and
ADR-0064 to the sentence inside one surface:

> **A fact reaches exactly one statement, and a copy reaches none.**

Across the boundary between two surfaces, that becomes:

> **Where two surfaces state one fact, neither of them writes the sentence. Each
> writes its own opening and its own closing around one clause.**

That is not a new pattern. It is the pattern the shared-clause module has
described in its own comment since the day it was written — _"it is a clause, not
a sentence: each surface writes its own opening and its own closing, because one
is read in a browser and the other in a terminal"_ — and for three increments it
was a description of two constants rather than a rule about a boundary. **This is
the third increment in a row whose finding is that the answer already existed in
the repository and had no name.**

**The headline, and it is the honest one.** That module exists because one
sentence was written twice, once for the page and once for the banner the server
prints, and the two had drifted by one word with each variant pinned by its own
test. **The same failure was still live, in the same two files, for seven
neighbouring facts** — and one of them was **false in shipped product output**:
the refusal thrown when the page is asked to be served and printed at once said
the served surface serves _"the page and one act"_. It had one act when that
sentence was written; three fired triggers took it to seven; the message did not
move; and no instrument could have caught it, because no test named the string
and nothing reads a count out of source.

## The seven facts

What the surface can record and what it cannot — both already had a constant that
two sites ignored — and then: that an act it cannot perform is **printed rather
than offered**; that served mode **writes no file at all**; **what it binds and
how far that reaches**; **what kind of process it is and what it leaves behind**;
**the one-time key and the session it is exchanged for**; and **what the origin
check is, and the load-bearing half, what it is not.**

## The rule that chooses the words

> **The more qualified wording wins, reduced to a clause; each surface keeps its
> own opening and its own closing.**

**It never invents.** Every fact already had two or three wordings written by
somebody looking at that surface, so choosing is comparing. Where two variants
each carried a qualification the other dropped, the clause keeps both and every
word still comes from an existing variant. Where two variants name one thing two
ways, that is one fact at two precisions and it is stated together, once. **And a
surface that never stated a fact does not gain it** — the clause reaches the sites
that already spoke.

## What it must not do

- **no contract move.** No schema version moves and no row of the
  contract-version table moves. Any move at all stops the session;
- **the payload does not grow by one field.** It loses exactly one: a varying
  boolean that no rendering read, while the sentence composed from it is rendered
  beside it;
- **it closes copies and moves no original.** A copy has two candidate wordings
  and a rule for choosing between them; an original has neither, and moving one
  changes nothing a reader sees and nothing an instrument can check. Inventing
  forty sentences in one increment is the sweep, whatever it is called;
- **no new act, route, verb, noun, event kind or reason code**, and no control
  anywhere. The served surface keeps exactly the seven acts and nine routes it
  had;
- **no twentieth guard and no twentieth wording rule.** One directory added to an
  existing glob, two rows added to an existing pinned map, one assertion added
  beside two that already exist. The rules that govern these sentences keep their
  own text: a constant is derived from a rule and never the reverse, and here the
  reason is structural — the module the rules live in may not enter the browser
  bundle at all, so a renderer can never read a rule;
- **nothing enters or leaves the deferral ledger**, and no trigger's wording is
  rewritten;
- **no assertion deleted and no proof weakened.** A literal needle that becomes a
  constant reference is replaced, which is stronger, never removed;
- **no claim that the page reads identically.** It does not, and that is the first
  time since increment 40. What replaces the byte-identity proof is the before and
  after text of every site: a weaker proof honestly labelled.

## What done means

Every fact this increment can decide about itself holds, recorded with Proof in
the immutable ledger, and each is a completion condition of the increment-42 Case
with a declared Check behind it.

**The instruments, and the bound of each is stated rather than discovered.** The
copy proof — no source under either surface restates a sentence the shared
modules declare — gains the second directory, which is the one the founding
failure was in. Its bound is that it names a **verbatim** restatement and nothing
else: every copy this increment closes is a paraphrase, and four of the six
clauses are fused from two variants each, so they are verbatim identical to
nothing that existed. **It is a vaccine, not a diagnosis**, and what it buys is
that the next copy of a clause cannot be written silently. The prose ratchet gains
the two shared modules, which corrects the previous increment's accounting rather
than measuring this one: a sentence leaving a renderer for a shared module leaves
the counted region entirely, so a number can improve while the product
hand-writes exactly as many sentences as before. And one new assertion relates
the acts a surface may perform to the routes that perform them, one to one, so
that an eighth act cannot arrive while every instrument stays green.
