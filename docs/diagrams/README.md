# Continuity diagrams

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
