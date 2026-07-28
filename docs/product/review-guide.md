# Product Review Guide — reading the record

> Status: **current**, from increment 23 (ADR-0031). It replaces the Stage-0
> guide, which walked a **fixture** prototype through a scenario library. That
> prototype and its whole fixture domain model were retired: they simulated
> transitions the runtime cannot produce, so nothing seen in them was evidence
> about the product. There is one Studio now, and it renders real records.

## What to review, and how to get it

Everything below is a reading of one project's own `.continuity/`. Nothing here
is a fixture, a mock, or a scenario library.

```
continuity studio                # writes .continuity/diagnostics/studio.html
continuity studio --out ~/x.html # or anywhere else
continuity studio --format json  # the same snapshot, printed, writing no file
```

Open the file in a browser. It is a **file, not a server**: nothing is
listening, nothing is being served, and the page opens over `file://`. It is
also a **snapshot** — running the command again is the only refresh there is,
and the page says so at the top.

The page has four views, each answering one question a person who is also the
operator actually asks:

1. **Cases** — what did I accept, and where has it got to?
2. **Runs** — what happened, and why is it (or is it not) verified?
3. **Signals** — what was observed, and what is an ask rather than a permission?
4. **Project** — what is accepted, and what is it pinned to?

## What the page will not do, deliberately

It **records nothing**. There is no button, no form, and no control of any kind:
it cannot accept a Case, start a Run, approve anything, or reach outside the file
it is. Where the record shows something awaiting a person, it prints the CLI line
that would act on it — as selectable text, for that person to type.

That is the honest limit of this surface, and it is worth stating before
reviewing it: **somebody who will not use a command line still cannot operate
Continuity.** They can now read everything it has recorded. Every act is still a
line typed at a terminal.

## What to look for — the wording, not the layout

The rules the page is built to are in
`packages/contracts/src/runtime/studio-wording.ts`, and they are asserted over
rendered output rather than over source. When reviewing, read for the places a
dashboard usually lies:

- a Run carries **two** outcomes — did it run, and did its Checks pass — and
  nothing on the page merges them into one word, one badge, or one colour;
- the word **"verified"** belongs to a Check result, cites the Check definition
  it evaluated and the Proof it read, and never attaches to a Case, a Run, a
  branch, or a change;
- a Case that is **open** with a Run that failed verification is an **open**
  Case; "failed" belongs to the Run and to a named Check;
- an **exit code is an observation**, never a verdict, and never gets a success
  colour or a checkmark;
- a **published candidate is three facts** — what was authorized, what was
  attempted, and what the provider actually said back — and a push that exits
  zero is a claim rather than a confirmation;
- a **delegated step** carries its isolation sentence whole: a standalone clone,
  workspace isolation and **not** a security boundary;
- a **tracker item's title is observed**, its immutable node id is its identity,
  and neither is ever the Case's accepted scope;
- every **state carries a word** beside its colour, and every **actor** carries
  the sentence that Continuity does not authenticate it.

## Questions worth answering

Answer by number; a short **yes/no + correction** is enough.

1. Reading only the page, can you tell what this project has accepted, what has
   run, and what is waiting for you — without going to a terminal to find out?
2. Is there anywhere the page reads as more certain than the record is? Name the
   sentence.
3. In the Runs view, can you determine which Procedure version ran, under which
   Decision, against which revision, what each step did, and what Proof each
   Check read? What is missing?
4. Do the printed command lines look like something you would actually type? Is
   any of them missing an input it needs?
5. Is it clear at every point that the page decides nothing — and that the CLI is
   still where every act happens?
6. Is anything on the page a fact the product does not actually hold? (The
   Project view, for one, does not list accepted Briefs: a Brief appears on the
   delegated step that used it, because that is where the record carries it.)
7. Which view would you want first if you could only have one, and what would you
   cut from the other three?

## Decision requested

Choose one outcome:

- **Revise the surface**: a wording rule is wrong, or a view answers the wrong
  question.
- **Approve it as it is**, and decide separately whether the next Studio
  increment is the **write path** — Studio recording a Decision, which arrives
  with §7 entry 11 in full: a local API, a session, and an origin story.
