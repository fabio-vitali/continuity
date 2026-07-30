# Continuity diagrams

> **Status: dated snapshot.** Every file in this directory is unchanged since
> commit `1000d7f` (2026-07-21), the Stage-0 baseline. They are a **faithful
> record of the Stage-0 target** and are **not** a description of the product as
> it is now. `C02` demoted them rather than correcting them (ADR-0041; disposition
> 6 in [`../engineering/doc-currency-inventory.md`](../engineering/doc-currency-inventory.md)).
>
> **What has changed since they were drawn**, so that a reader is never misled by
> a picture:
>
> - **there is no MCP surface**, and none is built. The diagrams show one. MCP
>   remains deferral entry 11, whose trigger has not fired;
> - **five typed executors ship**, not three: `command`, `inference` (frozen
>   alias `agent`), `check`, `delegation`, and `publish`;
> - **Studio acts.** It records exactly one thing — the Decision that accepts a
>   Case — where the diagrams show a read-only surface;
> - **the product publishes.** Two provider writes exist: push a candidate
>   branch, open a pull request.
>
> The description of what is actually built is
> [`../architecture/current-architecture.md`](../architecture/current-architecture.md).
>
> **Their trigger:** the first time a diagram is used to explain the product to
> somebody who is not the owner, it is redrawn or deleted. Re-drawing was
> explicitly outside `C02`.
>
> **Why the header is here and not in each `.mmd`.** The disposition asked for a
> header comment in every source too. [`render-manifest.json`](./render-manifest.json)
> pins each source's SHA-256 to the SHA-256 of the SVG rendered from it, and
> editing a source without re-rendering would make that manifest false —
> trading one false record for another. Re-rendering needs the pinned external
> Mermaid CLI, which a hermetic session does not fetch.

These diagrams are review artifacts for the Stage 0 product foundation. Read them in numeric order: the first establishes the product boundary and six conceptual components; the next three disclose onboarding, runtime behavior, and ownership in more detail.

| Diagram                    | Question it answers                                                                   | Editable source                          | Rendered artifact                        |
| -------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------- |
| 1. One-minute overview     | What is Continuity, and who interacts with it?                                        | [`overview.mmd`](./overview.mmd)         | [`overview.svg`](./overview.svg)         |
| 2. Onboarding and binding  | How does repository evidence become a reviewed and maintained Project Profile?        | [`onboarding.mmd`](./onboarding.mmd)     | [`onboarding.svg`](./onboarding.svg)     |
| 3. Universal runtime loop  | Where does authority enter the loop, and how do proof, feedback, and observation fit? | [`runtime-loop.mmd`](./runtime-loop.mmd) | [`runtime-loop.svg`](./runtime-loop.svg) |
| 4. Ownership and packaging | What belongs to the product, the consumer, and an external coding agent?              | [`ownership.mmd`](./ownership.mmd)       | [`ownership.svg`](./ownership.svg)       |

## Shared visual language

- Blue nodes and solid cyan arrows are Continuity capabilities and control flow.
- The brighter, heavier blue node is the Case Engine or active Run authority.
- Purple nodes and dashed violet arrows are durable artifacts or data flow.
- Amber diamonds are visible human gates. A Signal or trigger never inherits mutation authority.
- Blue diamonds evaluate machine-verifiable conditions; they do not imply human approval.
- Green nodes are consumer-owned assets or a completed outcome.
- Teal dotted lines without arrowheads are correlated observation. They explain the runtime flow; they do not control it and are not a competing subsystem.
- Gray nodes are external actors or explanatory constraints.
- A `↩` pill is an explicit off-page return connector to the named earlier step; it keeps the return path visible without crossing the primary flow.

Across the set, labels use the accepted public nouns: Signal, Case, Run, Procedure, Check, Decision, and Project Profile. `Proof` remains evidence attached to Checks and completion. Backlog and Audit are deliberately absent as separate engines. Continuity owns the dominant blue boundary; consumer assets remain visibly separate.

## Render

The checked-in SVGs were generated with Mermaid CLI 11.16.0, include their dark background, and are sized for normal desktop reading. From the repository root:

```sh
for source in docs/diagrams/*.mmd; do
  npx --yes @mermaid-js/mermaid-cli@11.16.0 \
    --input "$source" \
    --output "${source%.mmd}.svg" \
    --backgroundColor '#0B1018' \
    --width 1800 \
    --scale 1
done
```

The renderer is an optional, pinned external authoring tool rather than a Studio build dependency;
it is intentionally not installed into the Stage 0 workspace. The
[`render-manifest.json`](./render-manifest.json) records the renderer version and SHA-256 hashes for
the reviewed source/render pairs. A render change must update that manifest after visual review.

Open each SVG directly at 100% after changing a source. Verify that labels are readable, boundary arrows do not overlap labels, human gates remain obvious, and the three line styles are distinguishable without relying on color alone.
