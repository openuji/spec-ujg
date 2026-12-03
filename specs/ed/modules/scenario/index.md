## Overview

This optional module defines ordered, reusable compositions of intended Graph experiences.

A [=Scenario=] represents a sequence of [=Step|Steps=]. A [=Step=] identifies an experienced
[=CompositeState=] or another Scenario.

The module depends directly on [[UJG Graph]] and introduces no additional traversal semantics.
Documents using this module compose the Core and Graph contexts with
`https://ujg.specs.openuji.org/ed/ns/scenario.context.jsonld`.

## Terminology

- <dfn>Scenario</dfn>: An ordered, reusable composition of intended Graph experiences.
- <dfn>Step</dfn>: One intended experience of a CompositeState or a Scenario within a containing
  Scenario.

## Scenario {data-cop-concept="scenario"}

<spec-statement>
1. A [=Scenario=] **MUST** be identified by an IRI.
2. A Scenario groups the [=Step|Steps=] whose `scenario` references it.
3. A Scenario **MUST** contain at least one Step.
4. A Scenario **MAY** be referenced by multiple Steps.
5. Recursive Scenario references **MUST NOT** form cycles.
</spec-statement>

Membership is derived from the Steps' `scenario` references; a Scenario does not serialize a
collection of Steps.

Example node:

```ujg-example
./examples/example-03.yamlld
```

## Step {data-cop-concept="step"}

<spec-statement>
1. A [=Step=] **MUST** be identified by an IRI.
2. A Step **MUST** declare exactly one `scenario` referencing its containing [=Scenario=].
3. A Step **MUST** declare exactly one `subject` referencing either a [=CompositeState=] or a Scenario.
4. A Step **MAY** declare at most one `previous` referencing a Step within the same containing Scenario.
5. A Step without `previous` is the root Step.
</spec-statement>

```mermaid
classDiagram
  class Scenario
  class CompositeState
  class Step {
    id
    scenario
    subject
    previous
  }
  Step --> "1" Scenario : scenario
  Step --> "1" CompositeState : subject (alternative)
  Step --> "1" Scenario : subject (alternative)
  Step --> "0..1" Step : previous
```

Example node:

```ujg-example
./examples/example-02.yamlld
```

## Sequence Semantics {data-cop-concept="sequence-semantics"}

<spec-statement>
1. Each [=Scenario=] **MUST** have exactly one root [=Step=].
2. All Steps within a Scenario **MUST** form a single connected, acyclic chain.
3. Each Step **MUST NOT** have more than one successor.
4. A Step referencing a Scenario represents the complete sequence of that Scenario.
5. Each Step represents a distinct intended experience of its subject.
6. Each Step is intended to follow completion of its predecessor.
7. Scenario sequencing **MUST NOT** create Graph traversal, alter transition semantics or select child
   journey entries.
8. Scenario sequencing describes intended progression, not Runtime event order.
</spec-statement>

Consumers reconstruct the sequence from `previous` links rather than serialized node order. Separate
Steps may reference the same CompositeState or reuse the same Scenario. Each such Step remains a
distinct intended experience. A referenced CompositeState retains its Graph semantics, including the
independence of its child journeys; Scenario sequencing does not order those child journeys.

## Vocabulary {data-cop-concept="vocabulary"}

| Property | Domain | Range | Cardinality |
| --- | --- | --- | --- |
| `scenario` | Step | Scenario | 1 |
| `subject` | Step | CompositeState or Scenario | 1 |
| `previous` | Step | Step | 0..1 |

Consumers that do not implement this module **MAY** ignore Scenario semantics while preserving its
RDF data.

## Normative Artifacts

### Ontology {data-cop-concept="ontology"}

The Scenario ontology is published at `https://ujg.specs.openuji.org/ed/ns/scenario`.

:::include ./scenario.ttl :::

### JSON-LD Context {data-cop-concept="jsonld-context"}

The Scenario context is published at `https://ujg.specs.openuji.org/ed/ns/scenario.context.jsonld`.

:::include ./scenario.context.jsonld :::

### Validation {data-cop-concept="validation"}

The Scenario SHACL shape is published at `https://ujg.specs.openuji.org/ed/ns/scenario.shape`.
Constraints apply to the resolved document closure, including imported definitions.

:::include ./scenario.shape.ttl :::

## Examples

### Ordered Experiences With a Repeated Subject

The checkout Scenario experiences shipping, payment, and shipping again. Its sequence does not
require a Graph transition between those subjects.

```ujg-example
./examples/example-01.yamlld
```

### Reusing a Nested Scenario

Two distinct Steps in the checkout Scenario reference the same address Scenario. Each represents
that Scenario's complete sequence before the following Step begins.

```ujg-example
./examples/example-04.yamlld
```
