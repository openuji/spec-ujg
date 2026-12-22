## Overview

This second-level optional module defines ordered, reusable compositions of intended Graph experiences.

A [=Scenario=] represents a sequence of [=Step|Steps=]. A [=Step=] identifies an experienced
[=CompositeState=] or another Scenario.

The module depends on [[UJG Graph]] for Step subjects and [[UJG Conditions]] for optional Step
conditions. A Step condition can be a plain Condition or a more specific kind of Condition defined by
another module, such as an ObservableCondition from [[UJG Observability]]. Graph defines traversal.
Documents using this module compose the Core and Graph contexts with
`https://ujg.specs.openuji.org/ed/ns/scenario.context.jsonld`.
The [[UJG Conditions]] context at `https://ujg.specs.openuji.org/ed/ns/condition.context.jsonld`
provides the compact `Condition` term. Documents may also identify the class by its full IRI.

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
6. Only a Step **MAY** declare `conditions`. Each value **MUST** be an IRI referencing a Condition
   from [[UJG Conditions]].
</spec-statement>

```mermaid
classDiagram
  class Scenario
  class CompositeState
  class Condition
  class Step {
    id
    scenario
    subject
    previous
    conditions
  }
  Step --> "1" Scenario : scenario
  Step --> "1" CompositeState : subject (alternative)
  Step --> "1" Scenario : subject (alternative)
  Step --> "0..1" Step : previous
  Step --> "0..*" Condition : conditions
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
8. Scenario sequencing describes intended progression, not observed event order.
</spec-statement>

Consumers reconstruct the sequence from `previous` links rather than serialized node order. Separate
Steps may reference the same CompositeState or reuse the same Scenario. Each such Step remains a
distinct intended experience. A referenced CompositeState retains its Graph semantics, including the
local topology of each child Journey and any explicit CompositionTransitions; Scenario sequencing
does not order those child Journeys.

## Condition Semantics {data-cop-concept="condition-semantics"}

<spec-statement>
1. The `conditions` of a [=Step=] describe the circumstances under which its subject is intended to
   be experienced.
2. When a Step references a [=Scenario=], its conditions apply to the experiences of that referenced
   Scenario, in addition to the conditions declared by its Steps.
3. Conditions apply only within the respective Step experience. They **MUST NOT** implicitly
   propagate to preceding or subsequent Steps.
4. For Conditions absent from a Step's effective conditions, satisfaction remains unspecified.
5. Graph defines traversal. Guarded transition eligibility follows the runtime condition semantics
   of [[UJG Conditions]].
</spec-statement>

The effective conditions of a Step experience are the set union of its declared conditions and those
of all enclosing Steps that reference Scenarios along that particular reuse occurrence. Conditions
accumulate without overriding each other. Reusing the same Scenario in another Step does not merge
the conditions of those distinct occurrences. Conditions do not propagate through `previous` links
or serialized node order.

A Step's `conditions` references a `Condition`, so it accepts a plain Condition as well as any more
specific kind of Condition that another module defines. A plain Condition names a circumstance, such
as `#valid-credentials` in the login example below. An ObservableCondition from
[[UJG Observability]] instead lists locators that recognize what the experience offers or shows, such
as a menu with Rename and Delete options. Both are referenced the same way and both accumulate in a
Step's effective conditions.

Scenario does not depend on Observability. A document that uses an ObservableCondition also composes
the Observability context, and Observability supplies the relationship that makes it a Condition. An
ObservableCondition describes an experience rather than a movement, so only Steps reference it; it is
not used as the `condition` of a Graph transition. [[UJG Observability]] shows a Scenario whose Steps
reference ObservableConditions.

The Scenario module remains independent of condition evaluation, domain-state representation and
execution mechanisms. Consumers obtain intended circumstances from the Scenario's Steps; application
configuration and execution environments remain responsible for establishing those circumstances.

## Vocabulary {data-cop-concept="vocabulary"}

| Property | Domain | Range | Cardinality |
| --- | --- | --- | --- |
| `scenario` | Step | Scenario | 1 |
| `subject` | Step | CompositeState or Scenario | 1 |
| `previous` | Step | Step | 0..1 |
| `conditions` | Step | Condition, including more specific kinds such as ObservableCondition | 0..* |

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
The shape checks that only Steps declare `conditions` and that each value references a Condition by
IRI. Consumers compute effective conditions for each Step occurrence according to the condition
semantics above.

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
that Scenario's complete sequence before the following Step begins. The address Scenario's Step
declares `#address-editable`. Its effective conditions during `#shipping-address` are
`#address-editable` and `#shipping-required`; during `#billing-address` they are
`#address-editable` and `#billing-required`.

The following `#review-address` Step references the same CompositeState directly and declares no
conditions. None of the preceding Steps' conditions apply to this experience. Their absence does
not assert that any of those Conditions is unsatisfied.

```ujg-example
./examples/example-04.yamlld
```

### The Same Login Experience Under Different Conditions

Both Scenarios reference the same login CompositeState. The Step in `#successful-login` declares
`#valid-credentials`, and the Step in `#failed-login` declares `#invalid-credentials`. Graph
transitions use those same Conditions as guards.

```ujg-example
./examples/example-05.yamlld
```
