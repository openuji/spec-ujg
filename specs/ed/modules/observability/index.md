## Overview

This second-level optional module defines recognition contracts for [=Surface=] nodes and conditions
defined by locators, optionally over concrete members of a Graph [=StateCollection=]. It lets
producers declare how visible objects can be recognized by synthetic checks, browser collectors,
native collectors, or other observation adapters without changing Graph traversal.

Observability depends on [[UJG Surface]], [[UJG Localization]], and [[UJG Conditions]]. A binding
points to a `Surface`; an ObservableCondition extends `Condition`, lists locators, and can reference
a StateCollection. Both can use localized message bundles when accessible names, descriptions, or
feature values are part of recognition.

The Conditions and Scenario modules do not depend on Observability. A Scenario Step can reference an
ObservableCondition through its `conditions` relationship to `Condition`. Validation of a document
that uses this subclass needs the Observability ontology to establish that subclass relationship.

Observation events can also reference input-modality profiles. This lets a producer describe
affordance recognition across independently evaluated input strategies while keeping the Graph
transition model unchanged. Observability standardizes keyboard and pointer modality identifiers;
other modality identifiers remain producer-defined.

## Terminology

- <dfn>ObservationBinding</dfn>: An addressable recognition contract for one `Surface`.
- <dfn>ObservableCondition</dfn>: A Condition defined by one or more locators that must all match,
  optionally over a concrete member of a referenced StateCollection. It does not identify the matched
  objects or member, and several can match.
- <dfn>ObservationEvent</dfn>: An addressable, owner-defined semantic event contract.
- <dfn>InputModality</dfn>: An addressable input modality. `ujgobservability:keyboard` and
  `ujgobservability:pointer` are standard modalities; other concrete modality identifiers are
  producer-defined.
- <dfn>InputModalityProfile</dfn>: An addressable interaction strategy defined by one or more input
  modalities.
- <dfn>AccessibleLocator</dfn>: A locator that describes an accessible object using accessibility
  role, localized computed name or description references, state/property features, relations, and
  context.
- <dfn>AccessibleFeature</dfn>: An accessibility state or property used by an accessible locator.
- <dfn>AccessibleRelation</dfn>: A relationship between accessible objects used by an accessible
  locator.
- <dfn>CustomLocator</dfn>: An opaque extension-backed locator for adapter-specific matching.
- <dfn>Collector</dfn>: A runtime observation component that evaluates `ObservationBinding` nodes
  against an observed environment without changing Graph, Surface, or Observability definitions.
- <dfn>Synthetic Runner</dfn>: A collector that drives or inspects a journey through automated
  execution, such as a Playwright-based browser test. A synthetic runner may activate accessible
  objects and match locators, but its automation commands are not modeled as Graph traversal
  rules or Observability vocabulary.

## ObservationEvent {data-cop-concept="observation-event"}

An [=ObservationEvent=] identifies the semantic event contract a binding observes. Event identifiers
are producer-defined; this module does not reserve standard event IRIs.

An event can optionally reference one or more [=InputModalityProfile|InputModalityProfiles=].

```mermaid
classDiagram
  class InputModalityProfile
  class ObservationEvent {
    id
    requiredInputModalityProfiles
  }
  ObservationEvent --> "0..*" InputModalityProfile : requiredInputModalityProfiles
```

Example nodes:

```ujg-example
./examples/example-13.yamlld
```

## InputModality {data-cop-concept="input-modality"}

An [=InputModality=] identifies one input modality that can participate in an interaction strategy.
This module defines two standard input modality identifiers:

- `ujgobservability:keyboard`: keyboard-based interaction.
- `ujgobservability:pointer`: pointer-based interaction, including mouse, pen, touch, or equivalent
  pointing input.

Other concrete modality identifiers are producer-defined.

The standard modality identifiers are declared as [=InputModality=] resources by the normative
Observability ontology. Producers MAY reference them without serializing duplicate
[=InputModality=] nodes in a document.

```mermaid
classDiagram
  class InputModality {
    id
  }
```

Example nodes:

```ujg-example
./examples/example-12.yamlld
```

## InputModalityProfile {data-cop-concept="input-modality-profile"}

An [=InputModalityProfile=] identifies one independently evaluable interaction strategy. Its
`inputModalities` values identify the modalities that participate in that strategy.

```mermaid
classDiagram
  class InputModality
  class InputModalityProfile {
    id
    inputModalities
  }
  InputModalityProfile --> "1..*" InputModality : inputModalities
```

Example node:

```ujg-example
./examples/example-11.yamlld
```

## AccessibleFeature {data-cop-concept="accessible-feature"}

An [=AccessibleFeature=] describes an accessibility state or property used by an
[=AccessibleLocator=].

```mermaid
classDiagram
  class AccessibleFeature {
    id
    accessibleFeatureName
    accessibleFeatureValue
    accessibleFeatureValueMessageMeta
  }
  class MessageMeta
  AccessibleFeature --> MessageMeta : accessibleFeatureValueMessageMeta
```

Example node:

```ujg-example
./examples/example-10.yamlld
```

A feature value that people read, such as the current value of a combobox, can differ per locale.
`accessibleFeatureValueMessageMeta` references the localized `MessageMeta` for such a value. Here a combobox
value reads "Report" in English:

```ujg-example
./examples/example-16.yamlld
```

## AccessibleRelation {data-cop-concept="accessible-relation"}

An [=AccessibleRelation=] describes a relationship between accessible objects used by an
[=AccessibleLocator=].

```mermaid
classDiagram
  class AccessibleLocator
  class AccessibleRelation {
    id
    accessibleRelationType
    targetLocator
  }
  AccessibleRelation --> AccessibleLocator : targetLocator
```

Example node:

```ujg-example
./examples/example-09.yamlld
```

## AccessibleLocator {data-cop-concept="accessible-locator"}

An [=AccessibleLocator=] describes an accessible object through role, localized name or description
references, accessibility features, relations, and optional context locators.

```mermaid
classDiagram
  class MessageMeta
  class AccessibleFeature
  class AccessibleRelation
  class CustomLocator
  class AccessibleLocator {
    id
    role
    accessibleName
    accessibleDescription
    accessibleFeatures
    accessibleRelations
    contextLocators
  }
  AccessibleLocator --> MessageMeta : accessibleName
  AccessibleLocator --> MessageMeta : accessibleDescription
  AccessibleLocator --> "0..*" AccessibleFeature : accessibleFeatures
  AccessibleLocator --> "0..*" AccessibleRelation : accessibleRelations
  AccessibleLocator --> "0..*" AccessibleLocator : contextLocators
  AccessibleLocator --> "0..*" CustomLocator : contextLocators
  AccessibleFeature --> MessageMeta : accessibleFeatureValueMessageMeta
```

Example node:

```ujg-example
./examples/example-08.yamlld
```

## CustomLocator {data-cop-concept="custom-locator"}

A [=CustomLocator=] is an opaque extension-backed locator for adapter-specific matching when
interoperable accessible-object recognition is not enough. Like an [=AccessibleLocator=], it can be
scoped by context locators.

```mermaid
classDiagram
  class AccessibleLocator
  class CustomLocator {
    id
    extensions
    contextLocators
  }
  CustomLocator --> "0..*" AccessibleLocator : contextLocators
  CustomLocator --> "0..*" CustomLocator : contextLocators
```

Example node:

```ujg-example
./examples/example-07.yamlld
```

## ObservationBinding {data-cop-concept="observation-binding"}

An [=ObservationBinding=] binds one [=Surface=] to one [=ObservationEvent=] and one or more locator
nodes that define the recognition evidence.

```mermaid
classDiagram
  class Surface
  class ObservationEvent
  class AccessibleLocator
  class CustomLocator
  class ObservationBinding {
    id
    observeSurface
    observationEvent
    locators
    expectedMatchCount
  }
  ObservationBinding --> Surface : observeSurface
  ObservationBinding --> ObservationEvent : observationEvent
  ObservationBinding --> AccessibleLocator : locators
  ObservationBinding --> CustomLocator : locators
```

Example node:

```ujg-example
./examples/example-05.yamlld
```

Example absence assertion:

```ujg-example
./examples/example-04.yamlld
```

## Binding Model

The module introduces one canonical interoperable attachment:

- `ujgobservability:observeSurface` links an `ObservationBinding` to one `Surface`.

An `ObservationBinding` also identifies:

- `observationEvent`: the semantic event being observed.
- `locators`: one or more locator nodes that define how the surface evidence is recognized.
- `expectedMatchCount`: an optional exact cardinality for the full conjunctive locator match.

`locators` inside one binding are conjunctive: all referenced locators must match. Alternative
recognition strategies SHOULD be modeled as separate `ObservationBinding` nodes that reference the
same surface.

When `expectedMatchCount` is present, a consumer that evaluates the binding MUST compare the number
of objects matching the binding's full `locators` contract in the current recognition scope to
that exact non-negative integer. `expectedMatchCount: 0` means the locator contract is expected to
find no matching objects. `expectedMatchCount: 1` means exactly one matching object is expected. If
`expectedMatchCount` is omitted, the binding preserves the existing positive recognition semantics
without exact cardinality.

A locator can recognize more than one concrete object associated with the same `Surface`, such as
every row of a list. One `ObservationBinding` therefore describes a repeated `Surface` without a
binding per occurrence. Locators recognize and address objects in the current recognition scope;
they do not give those objects a persistent identity.

Input-modality profile references belong to the referenced `ObservationEvent`, not to
`ObservationBinding`. A binding that references an event with `requiredInputModalityProfiles`
uses those event-level profile references without changing its own surface or locator contract.

Observability does not define `graphNode` or touchpoint boundary assignment such as `journeys`.
Those are Surface terms.

## Locator Model

`AccessibleLocator` is the preferred interoperable locator for human-facing UI. It is based on the
accessibility object exposed through an accessibility API, not on DOM structure, CSS selectors,
Playwright expressions, or raw text content. WAI-ARIA defines an accessibility API as platform
interfaces that expose object and event information to assistive technologies [[WAI-ARIA-1.2]].

`AccessibleLocator.accessibleName` and `AccessibleLocator.accessibleDescription` reference
localized `MessageMeta` nodes for the computed accessible-object name and description. For web DOM
environments, producers and consumers SHOULD compute accessible-object names and descriptions
according to [[ACCNAME-1.2]], then match the computed value against a locale-appropriate `Message`
for the referenced message meta.

Recognition and concrete targeting both use `AccessibleLocator` and `CustomLocator`, and `locators`
accepts either kind. A locator match does not imply a persistent instance identity for the matched
object.

Observability does not define standard raw string fallback properties for accessible names or
descriptions. Private adapter hints MAY appear in Core `extensions`, but such hints are not
normative Observability terms.

An `AccessibleLocator` MUST provide at least one of:

- `role`
- `accessibleName`
- `accessibleDescription`
- `accessibleFeatures`
- `accessibleRelations`
- `contextLocators`

`AccessibleFeature` names SHOULD be accessibility-model oriented, such as `selected`, `expanded`,
`disabled`, `checked`, `pressed`, `current`, `invalid`, `required`, `busy`, or `hidden`. Producers
SHOULD NOT use raw web-only names such as `aria-selected` when a platform-neutral state/property name
is available.

`AccessibleRelation` names SHOULD also be accessibility-model oriented, such as `controls`,
`labelled-by`, `described-by`, `owns`, `active-descendant`, `details`, or `error-message`.

`contextLocators` scope an `AccessibleLocator` or a `CustomLocator` by other locators of either
kind. Multiple context locators are conjunctive.

`CustomLocator` is the escape hatch for stable semantic markers, CSS selectors, tool-specific
queries, native automation identifiers, CLI patterns, server-log queries, kiosk signals, or other
adapter-specific matching. A `CustomLocator` MUST define its semantics in Core `extensions` and is
opaque to consumers that do not understand that extension. Its `contextLocators`, if any, stay
interoperable.

## ObservableCondition {data-cop-concept="observable-condition"}

An [=ObservableCondition=] is a subclass of `ujgcond:Condition`. It lists one or more locators used
to recognize what an experience offers or shows. It can also identify one [=StateCollection=] whose
concrete members the locators are matched against.

| Property | Range | Cardinality |
| --- | --- | --- |
| `collection` | StateCollection | 0..1 |
| `locators` | AccessibleLocator or CustomLocator | 1..* |

`locators` is the same Observability property used by `ObservationBinding`. Different locators may
match different objects. A locator can be narrowed to one part of the UI, such as a single row, with
`contextLocators`. The applicable observation adapter evaluates locators; this specification defines
no platform-specific matching operation.

Without `collection`, every locator must match in the current recognition scope. With `collection`,
the condition is a predicate over a concrete member of that collection. For a given member, every
locator must match within that member's recognized representation in the current occurrence of the
Journey that owns the collection's member States. Different locators may match different objects
within that one member's representation. A match for another member or another Journey occurrence
does not satisfy the condition for this member.

If observation information is missing or any locator cannot be evaluated, the remaining locators
alone cannot establish satisfaction. A conclusive mismatch from an evaluated locator can establish
non-satisfaction. When `collection` is present and no current member of it is identified,
satisfaction is unspecified, including for a nested Step that inherits the condition. A Step's
`subject` alone does not identify a member. Several members may satisfy the predicate; selecting one
uniquely requires additional resolution information.

Locators within one ObservableCondition are conjunctive, so they do not express alternative
recognition strategies. An adapter that needs fallbacks can define them inside a single
`CustomLocator` that is the condition's only locator. Separate conditions on one Scenario Step
accumulate and do not express alternatives.

An ObservableCondition belongs to Scenario. When a Scenario Step references it through
`conditions`, it describes the intended experience when the locators match, at a qualifying member
when `collection` is present. Scenario's effective-condition and inheritance rules apply. It does
not guard a Graph transition: it recognizes what is offered or shown, and it does not decide whether
a movement is possible. The condition declaration does not establish runtime satisfaction, create a
Graph edge, navigate to an object or member, or alter Graph movement and lifecycle semantics.

ObservableCondition expresses a predicate over what is recognized, such as an experience, or a
collection member, offering Rename and Delete options. It does not identify the matched objects or
member, and several can match the same condition. Selecting a particular seeded file for a test is
consumer configuration, not Scenario or Observability vocabulary.

```mermaid
classDiagram
  class Condition
  class StateCollection
  class AccessibleLocator
  class CustomLocator
  class ObservableCondition {
    id
    collection
    locators
  }
  Condition <|-- ObservableCondition
  ObservableCondition --> "0..1" StateCollection : collection
  ObservableCondition --> "0..*" AccessibleLocator : locators
  ObservableCondition --> "0..*" CustomLocator : locators
```

Example node:

```ujg-example
./examples/example-15.yamlld
```

## Normative Artifacts

This module is published through the following artifacts:

- `observability.ttl`: ontology, published at `https://ujg.specs.openuji.org/ed/ns/observability`
- `observability.context.jsonld`: JSON-LD term mappings, published at `https://ujg.specs.openuji.org/ed/ns/observability.context.jsonld`
- `observability.shape.ttl`: SHACL validation rules, published at `https://ujg.specs.openuji.org/ed/ns/observability.shape`

Examples in this page compose the contexts for their vocabulary. The Scenario example uses Graph,
Localization, Conditions, Scenario, and Observability contexts.

### Ontology {data-cop-concept="ontology"}

The normative Observability ontology is defined below and is published at
`https://ujg.specs.openuji.org/ed/ns/observability`.

:::include ./observability.ttl :::

### JSON-LD Context {data-cop-concept="jsonld-context"}

The normative Observability JSON-LD context is defined below and is published at
`https://ujg.specs.openuji.org/ed/ns/observability.context.jsonld`.

:::include ./observability.context.jsonld :::

### Validation {data-cop-concept="validation"}

The normative Observability SHACL shape is defined below and is published at
`https://ujg.specs.openuji.org/ed/ns/observability.shape`.

:::include ./observability.shape.ttl :::

The rules below define the remaining module semantics beyond the structural constraints captured by
the SHACL shape.

1. **Surface first:** An `ObservationBinding` MUST identify exactly one `Surface` using
   `observeSurface`.
2. **No graph traversal:** Observability properties MUST NOT change Graph validity, graph traversal
   behavior, import resolution, or core node identity.
3. **Conjunctive locators:** `locators` inside one `ObservationBinding` or
   `ObservableCondition` are conjunctive.
4. **Exact match counts:** When `expectedMatchCount` is present on an `ObservationBinding`,
   consumers that evaluate the binding MUST compare the number of objects matching the full
   conjunctive locator contract in the current recognition scope to that exact non-negative integer.
   `expectedMatchCount: 0` means the locator contract is expected to find no matching objects. When
   `expectedMatchCount` is omitted, consumers MUST NOT infer exact cardinality from the binding.
5. **Event-level modality profiles:** Input-modality profile references MUST be declared on
   `ObservationEvent` with `requiredInputModalityProfiles`, not on `ObservationBinding` or Graph
   `Transition` nodes.
6. **Profile modality references:** `InputModalityProfile.inputModalities` values identify
   `InputModality` nodes. Consumers MUST NOT infer interaction order from the order of values.
7. **Standard and owner-defined modality IRIs:** Event identifiers remain producer-defined.
   Observability reserves `ujgobservability:keyboard` and `ujgobservability:pointer` as standard
   `InputModality` identifiers; producers define other concrete modality identifiers.
8. **Repeated occurrences:** One `ObservationBinding` MAY recognize several concrete objects
   associated with its `Surface`. A locator match MUST NOT be treated as persistent instance
   identity.
9. **Accessible-object semantics:** `AccessibleLocator` identifies an accessible object, not an
   implementation node or selector expression.
10. **Localized matching:** `accessibleName`, `accessibleDescription`, and
   `accessibleFeatureValueMessageMeta` MUST resolve to `MessageMeta` nodes. In web DOM environments,
   adapters SHOULD compute accessible names and descriptions according to [[ACCNAME-1.2]]. Adapters
   SHOULD match computed names, computed descriptions, and feature values against locale-appropriate
   `Message` values for the referenced message metas.
11. **Accessibility API orientation:** Role, feature, and relation names SHOULD describe
   accessibility API concepts rather than DOM or tool-specific implementation details
   [[WAI-ARIA-1.2]].
12. **Opaque custom locators:** `CustomLocator` semantics live in Core `extensions`; consumers that
   do not understand the extension MAY ignore the locator semantics. Ignoring a locator in an
   ObservableCondition, including one used as a context locator, MUST NOT count it as matched.
13. **Graceful degradation:** Consumers that do not implement Observability semantics MAY ignore
   Observability data, but SHOULD preserve recognized JSON-LD data during read-transform-write when
   possible.
14. **Member-specific predicate:** When `collection` is present, a consumer MUST NOT treat a member
    as satisfying an ObservableCondition unless all of its locators match within that member's
    recognized representation in the current occurrence of the Journey that owns the member States of
    `collection`. The locators MAY match different objects within that representation. A match for
    another member or Journey occurrence MUST NOT establish satisfaction for the current member.
15. **Unknown satisfaction:** When `collection` is present and no current member of it is identified,
    or when required observation information or locator support is missing, a consumer MUST NOT
    infer satisfaction or non-satisfaction from that absence alone. An evaluated locator's conclusive
    mismatch MAY establish non-satisfaction.
16. **No implicit selection:** An ObservableCondition is a predicate, not an identity for a matched
    object or member. Multiple objects or members MAY match one ObservableCondition. Its declaration
    MUST NOT select a unique object or member, establish runtime satisfaction, create Graph edges, or
    alter Graph movement and lifecycle semantics.

## Examples

### Member-specific Scenario Experiences

The Rename and Delete Steps refer to the same CompositeState and StateCollection member definition.
Their ObservableConditions name that collection and express predicates over its members by accessible
name. The example does not assert that either condition is satisfied at runtime, and several members
could satisfy either one. An ObservableCondition without `collection` uses the same locators over the
current recognition scope instead.

```ujg-example
./examples/example-14.yamlld
```

### Minimal Example

```ujg-example
./examples/example-03.yamlld
```

### Input Modality Requirement Example

This example shows a producer-defined activation event for a Surface attached to a Command. The event
references two producer-defined modality profiles that use standard keyboard and pointer modality
identifiers.

```ujg-example
./examples/example-02.yamlld
```

### Repeated Surface Example

This example shows one binding for a Surface that appears once per pending share. Its locator
recognizes every matching row in the list. Nothing in the binding names or numbers the rows.

```ujg-example
./examples/example-01.yamlld
```
