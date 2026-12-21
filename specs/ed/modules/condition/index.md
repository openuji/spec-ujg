## Overview

This optional module defines a graph-native vocabulary for attaching domain-level conditions to UJG
Graph transitions.

A condition describes when a transition is eligible to be taken. A condition does not create a new
graph edge, does not act as a state, and does not point directly to a target state. All movement
between journey states remains represented by Graph transitions. Conditions can guard `Transition`,
`CompositionTransition`, `OutgoingTransition`, and `InvokingTransition` nodes.

This module also defines `ConditionalTransitionSet`, an addressable grouping node for conditional branches. A
`ConditionalTransitionSet` groups two or more guarded transitions that share the same source state. In this
first version, it describes a branch at each concrete occurrence of that source State, where one
available path is intended to be taken.

This module is optional. It extends Graph traversal semantics for consumers that understand
conditions, but it does not replace Graph's topology model.

**Non-goals:**

* This module does **not** define a condition expression language.
* This module does **not** define domain state models such as Git branch state, payment provider
  state, inventory state, authentication state, or feature-flag state.
* This module does **not** define runtime evaluation APIs.
* This module does **not** create hidden state-to-state edges outside Graph transition nodes.
* This module does **not** model user-choice branches that can already be represented by ordinary
  labeled transitions.

## Terminology

* <dfn>Condition</dfn>: An addressable predicate-like node that describes when a transition is
  eligible.
* <dfn>Guarded transition</dfn>: A Graph `Transition`, `CompositionTransition`, `OutgoingTransition`,
  or `InvokingTransition` that has a `condition`.
* <dfn>ConditionalTransitionSet</dfn>: An addressable grouping of guarded transitions with the same
  source State, interpreted as conditional branch alternatives at each concrete source occurrence.
* <dfn>Condition branch</dfn>: The conditional transitions available at a concrete source State
  occurrence, where one path is intended to be taken.

## Condition {data-cop-concept="condition"}

A [=Condition=] is an addressable predicate-like node used to guard a Graph `Transition`,
`CompositionTransition`, `OutgoingTransition`, or `InvokingTransition`. A condition does not point to
a target state and does not create an implicit graph edge.

When composed with the [Scenario module](/ed/modules/scenario#condition-semantics), a Condition
can also describe the intended circumstances of a Step experience through the Scenario property
`conditions`. This use does not establish actual runtime condition satisfaction.

```mermaid
classDiagram
  class Condition {
    id
  }
```

Example node:

```ujg-example
./examples/example-05.yamlld
```

## ConditionalTransitionSet {data-cop-concept="conditional-transition-set"}

A [=ConditionalTransitionSet=] groups two or more guarded transitions that share one source state.
It describes conditional branch alternatives at each concrete occurrence of that source State.

The guarded transitions can belong to different Graph classes. For example, a cart can offer a local
`Transition` to payment for a signed-in shopper and an `OutgoingTransition` to sign-in for a
signed-out shopper.

```mermaid
classDiagram
  class Transition
  class CompositionTransition
  class OutgoingTransition
  class InvokingTransition
  class ConditionalTransitionSet {
    id
    conditionTransitions
  }
  ConditionalTransitionSet --> Transition : conditionTransitions
  ConditionalTransitionSet --> CompositionTransition : conditionTransitions
  ConditionalTransitionSet --> OutgoingTransition : conditionTransitions
  ConditionalTransitionSet --> InvokingTransition : conditionTransitions
```

Example node:

```ujg-example
./examples/example-04.yamlld
```

## Attachment Model

The module introduces real JSON-LD terms and RDF edges for conditional branching:

* `condition` links a Graph `Transition`, `CompositionTransition`, `OutgoingTransition`, or
  `InvokingTransition` to a `Condition`.
* `conditionTransitions` links a `ConditionalTransitionSet` to the guarded transitions that form
  its branch alternatives in each concrete source occurrence.

A `Condition` **MUST NOT** reference a target state directly.

Crossing a border that two states share through an `AdjacentTransition` is always possible, so it
carries no condition. A guarded movement between the same states is a Graph `Transition` with
`condition`.

A `ConditionalTransitionSet` **MUST NOT** reference a source state directly. Its effective source state is
derived from the common `from` value (for `Transition`) or `toEntryTransitions` listing (for
`CompositionTransition`, `OutgoingTransition`, and `InvokingTransition`) of all referenced
transitions.

A `ConditionalTransitionSet` **MUST** reference `Transition`, `CompositionTransition`,
`OutgoingTransition`, or `InvokingTransition` nodes that all share a common source state. A set can
therefore combine a `Transition` with entry transitions listed by the same State. A
CompositionTransition is eligible only in its enclosing composite occurrence, with its source
current and both direct child Journeys active, as Graph requires.

A condition belongs to the transition node. An entry transition that several States list in
`toEntryTransitions` carries the same condition at each of them; a guard that differs by source State
needs separate transitions.

A transition referenced by a `ConditionalTransitionSet` **MUST** have exactly one `condition`.

A consumer that implements this module **MUST** treat transitions in a `ConditionalTransitionSet` as conditional
branch alternatives within each source occurrence. In this first version of the module, one
referenced transition available in that occurrence is intended to be taken when its condition holds.

A consumer that does not implement this module **MAY** ignore condition semantics, but it **SHOULD**
preserve recognized JSON-LD data during read-transform-write when possible.

Opaque runtime bindings, expression syntax, platform-specific evaluators, and domain-state
references **SHOULD** remain in Core `extensions` unless a future optional module defines them as
interoperable vocabulary.

## Normative Artifacts

This module is published through the following artifacts:

- `condition.ttl`: ontology, published at `https://ujg.specs.openuji.org/ed/ns/condition`
- `condition.context.jsonld`: JSON-LD term mappings, published at `https://ujg.specs.openuji.org/ed/ns/condition.context.jsonld`
- `condition.shape.ttl`: SHACL validation rules, published at `https://ujg.specs.openuji.org/ed/ns/condition.shape`

Examples in this page compose the shared baseline context:

```ujg-example
./examples/example-03.yamlld
```

### Ontology {data-cop-concept="ontology"}

The normative Conditions ontology is defined below and is published at
`https://ujg.specs.openuji.org/ed/ns/condition`. It is the authoritative structural definition for
`Condition`, `ConditionalTransitionSet`, and the properties declared by this module.

:::include ./condition.ttl :::

### JSON-LD Context {data-cop-concept="jsonld-context"}

The normative Conditions JSON-LD context is defined below and is published at
`https://ujg.specs.openuji.org/ed/ns/condition.context.jsonld`. It provides the compact JSON-LD term
mappings and coercions for Conditions-specific properties and classes.

:::include ./condition.context.jsonld :::

---

### Validation {data-cop-concept="validation"}

The normative Conditions SHACL shape is defined below and is published at
`https://ujg.specs.openuji.org/ed/ns/condition.shape`. It is the authoritative validation artifact
for Conditions structural constraints.

:::include ./condition.shape.ttl :::

The rules below define the remaining module semantics beyond the structural constraints captured by
the SHACL shape.

1. **Graph preservation:** A condition **MUST NOT** create an implicit edge. Every possible movement
   between states **MUST** be represented by a Graph transition, according to the scope and behavior
   its class defines.
2. **Transition guard semantics:** A transition with `condition` is eligible only when the
   referenced condition is satisfied by the implementation's domain/runtime context. Eligibility is
   independent of the movement the transition performs: what taking an `OutgoingTransition`,
   `InvokingTransition`, or any other transition does, including how an invocation resumes or is
   cancelled, remains Graph semantics.
3. **Branch semantics:** A `ConditionalTransitionSet` groups guarded transitions with the same source
   State. At each concrete occurrence of that State, its branch alternatives are the referenced
   transitions available there under Graph semantics. One such transition is intended to be taken
   when its condition holds. An `ApplicationTransition` can be one of the alternatives, such as a
   pending search leading to results or to an error. Its condition says when it is eligible; neither
   the condition nor the set makes the application take it or says when it does.
4. **No expression language:** The meaning and evaluation of a condition are intentionally outside
   this module unless another optional module defines expression semantics.
5. **Graceful degradation:** Consumers that do not understand this module **MAY** render the
   underlying Graph normally and **MAY** ignore conditional eligibility.

---

## Examples

### Combined JSON Example

Codex chat branch-check example:

```ujg-example
./examples/example-02.yamlld
```

### Guarded OutgoingTransition in a Branch

A cart offers one way to check out. A signed-in shopper takes a local `Transition` to payment. A
signed-out shopper takes an `OutgoingTransition` to sign-in. The `Transition` leaves the cart through
`from`, and the `OutgoingTransition` through the cart's `toEntryTransitions`. Both leave the same
State, so one `ConditionalTransitionSet` groups them.

```ujg-example
./examples/example-06.yamlld
```

### Guarded InvokingTransition

An article lists two entry transitions. A signed-in reader can invoke the privacy settings and return
to the same article. An anonymous reader navigates to the privacy policy instead. The condition
decides whether the invocation is eligible. Resuming the article when the settings reach their exit
remains Graph semantics.

```ujg-example
./examples/example-07.yamlld
```

### Opaque Runtime Hints

Runtime condition bindings are intentionally not standardized by this module. Implementations that
need to bind a `Condition` to product-specific runtime state can use Core `extensions`.

```ujg-example
./examples/example-01.yamlld
```
