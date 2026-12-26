# UJG ED Observability Modeling

Use this skill together with `ujg-ed-modeling`. Do not use it as a replacement for the parent modeling skill.

## Source of truth

Use the active Editor's Draft unless the user explicitly asks for a dated snapshot:

`https://ujg.specs.openuji.org/ed/modules/observability`

Generate only terms defined by the active ED Observability context and required bridge modules unless the user explicitly requests an extension.

## Scope

Observability defines recognition contracts for `Surface` nodes and conditions defined by locators, optionally over members of a Graph `StateCollection`. Use it when a surface or an experience needs browser, native, synthetic, or adapter-facing recognition through accessibility objects or custom locators.

Use Observability for:

- `ObservationBinding` nodes that bind recognition evidence to one `Surface`.
- `ObservableCondition` nodes that express predicates defined by locators, optionally over members of a Graph `StateCollection`, without identifying a matched object or member.
- `ObservationEvent` contracts such as presence or activation.
- `InputModality` and `InputModalityProfile` requirements declared by `ObservationEvent` nodes.
- `AccessibleLocator`, `AccessibleFeature`, and `AccessibleRelation` definitions.
- `CustomLocator` escape hatches with Core `extensions`.

Do not use Observability for Graph traversal, event ordering, raw analytics payloads, test scripts, selector-only automation, authorization, server truth, queue state, or protocol state.

## Contexts

When using Observability terms, include the contexts for the terms in the document.

For `ObservationBinding`, include Core, Surface, Localization, and Observability contexts:

```yaml
- https://ujg.specs.openuji.org/ed/ns/context.jsonld
- https://ujg.specs.openuji.org/ed/ns/surface.context.jsonld
- https://ujg.specs.openuji.org/ed/ns/l10n.context.jsonld
- https://ujg.specs.openuji.org/ed/ns/observability.context.jsonld
```

For `ObservableCondition` with Scenario Steps, include Core, Graph, Localization, Conditions, Observability, and Scenario contexts:

```yaml
- https://ujg.specs.openuji.org/ed/ns/core.context.jsonld
- https://ujg.specs.openuji.org/ed/ns/graph.context.jsonld
- https://ujg.specs.openuji.org/ed/ns/l10n.context.jsonld
- https://ujg.specs.openuji.org/ed/ns/condition.context.jsonld
- https://ujg.specs.openuji.org/ed/ns/observability.context.jsonld
- https://ujg.specs.openuji.org/ed/ns/scenario.context.jsonld
```

A document that uses both combines the two lists. The Observability module depends on Surface, Localization, and Conditions, with Graph in their dependency closure; Conditions and Scenario do not depend on Observability. Validation of a document using ObservableCondition needs the Observability ontology to recognize its `Condition` subclass relationship.

## Vocabulary

Use only these Observability classes:

```text
ObservationBinding
ObservableCondition
ObservationEvent
InputModality
InputModalityProfile
AccessibleLocator
AccessibleFeature
AccessibleRelation
CustomLocator
```

Use only these Observability properties:

```text
observeSurface
observationEvent
requiredInputModalityProfiles
inputModalities
locators
collection
expectedMatchCount
role
accessibleName
accessibleDescription
accessibleFeatures
accessibleRelations
contextLocators
accessibleFeatureName
accessibleFeatureValue
accessibleFeatureValueMessageMeta
accessibleRelationType
targetLocator
```

Do not invent:

```text
selector
cssSelector
xpath
playwrightLocator
testId
runtimeEventRef
observedAt
collectorRef
assertion
apiProbe
waitFor
```

Use private `extensions` only on `CustomLocator` nodes or other UJG nodes for adapter-specific details that are not interoperable Observability semantics.

## Binding model

An `ObservationBinding` must identify exactly one `Surface` with `observeSurface`.

It must identify one `ObservationEvent` with `observationEvent`.

It must list one or more locators with `locators`. Locators inside one binding are conjunctive; model alternatives as separate bindings pointing to the same surface.

It may declare `expectedMatchCount` as an exact non-negative integer for the full conjunctive locator match. Use `expectedMatchCount: 0` when the exact locator contract should find no matching objects. If `expectedMatchCount` is omitted, do not infer exact cardinality.

Input-modality profile references belong to the referenced `ObservationEvent`, not to `ObservationBinding`, Graph `Command`, or Graph `Transition`.

An `ObservationEvent` may list input-modality profiles with `requiredInputModalityProfiles`.

An `InputModalityProfile` must list one or more modalities with `inputModalities`. All referenced modalities participate in that independently evaluable profile. Do not infer ordering from array order.

Use producer-defined IRIs for concrete `ObservationEvent` nodes. Use `ujgobservability:keyboard` and `ujgobservability:pointer` for standard keyboard and pointer input modalities. Producers may define additional modality IRIs for other input modalities.

## Accessible locators

Prefer `AccessibleLocator` for human-facing UI. Model accessible-object semantics, not DOM structure, CSS selectors, raw text, or tool-specific query syntax.

An `AccessibleLocator` must provide at least one of:

```text
role
accessibleName
accessibleDescription
accessibleFeatures
accessibleRelations
contextLocators
```

Use `accessibleName` and `accessibleDescription` to point to Localization `MessageMeta` nodes.

Use `AccessibleFeature` for accessibility-model states and properties such as `selected`, `expanded`, `disabled`, `checked`, `pressed`, `current`, `invalid`, `required`, `busy`, or `hidden`.

Give each `AccessibleFeature` either a literal `accessibleFeatureValue`, for accessibility-model values such as `true`, or an `accessibleFeatureValueMessageMeta` to a Localization `MessageMeta`, for user-visible values that can differ per locale. Never both.

Use `AccessibleRelation` for accessibility-model relations such as `controls`, `labelled-by`, `described-by`, `owns`, `active-descendant`, `details`, or `error-message`.

Use `contextLocators` to scope a locator by other locators, such as the surrounding accessible object. Both `AccessibleLocator` and `CustomLocator` can carry `contextLocators`, and each context locator can be either kind. Multiple context locators are conjunctive.

## Observable conditions

An `ObservableCondition` is a subclass of Conditions `Condition`. It must list one or more `AccessibleLocator` or `CustomLocator` nodes with `locators`, and may reference at most one Graph `StateCollection` with `collection`. A Scenario Step may reference it through `conditions` without adding a Scenario dependency on Observability. It belongs to Scenario only: never use it as the `condition` of a Graph transition, because it recognizes what is offered or shown and does not decide whether a movement is possible.

Without `collection`, every locator must match in the current recognition scope. The locators may match different objects. To narrow a locator to one part of the UI, such as a single row, put `contextLocators` on that locator.

With `collection`, the condition is a predicate over a concrete member of that collection. For a given member, every locator must match within the recognized representation of the same member in the current occurrence of the Journey that owns the member States of `collection`. The locators may match different objects within that representation. A match for another member or Journey occurrence does not establish satisfaction for this member.

If required observation information or locator support is missing, satisfaction is not established by the remaining evidence. A conclusive mismatch from an evaluated locator can establish non-satisfaction. An unrecognized `CustomLocator`, including one used as a context locator, is not a successful match. When `collection` is present and no current member is identified, satisfaction is unspecified, including for a nested Step that inherits the condition. A Step's subject alone does not identify a collection member.

All locators in one condition are conjunctive and do not express alternative recognition strategies. Separate conditions on one Scenario Step accumulate rather than express alternatives. Define adapter-specific fallbacks inside a single `CustomLocator` that is the condition's only locator; a `CustomLocator` added beside another locator must also match.

Declaring an ObservableCondition does not establish runtime satisfaction, create Graph edges, navigate to an object or member, or alter movement or lifecycle semantics. Use it to express predicates over what an experience or a collection member offers, such as Rename versus Delete, not fixture-specific selection.

## Repeated surfaces

When the same stable `Surface` appears in repeated concrete occurrences, such as list rows, use one `ObservationBinding` whose locators can match each occurrence. Do not add a binding per occurrence.

A locator match does not imply a persistent instance identity.

An `ObservableCondition` is a predicate, not an identity for a matched object or member. Several objects or members may match it. Do not use it to select or identify one object or member.

## Custom locators

Use `CustomLocator` when interoperable accessible-object recognition is not enough.

Put adapter-specific semantics in Core `extensions`. Keep them namespaced and opaque to consumers that do not understand the extension.

Do not promote project-specific selectors or Playwright expressions into Observability vocabulary.

## Separation rules

Observability does not define `graphNode` or touchpoint boundary assignment such as `journeys`. Those are Surface terms.

Do not model automation commands, screenshots, API probes, timestamps, execution order, payloads, or click facts as Observability terms. Keep observed events outside Observability and use private extensions for adapter details.

For invocation modality profile references, model the Graph topology with Graph, attach
`command` from the relevant `Transition`, `CompositionTransition`, `OutgoingTransition`, or `InvokingTransition` to a `Command`, attach a
`Surface` to that `Command`, bind recognition with `ObservationBinding`, and put input-modality
profile references on the referenced `ObservationEvent`.

## Checks before answering

* Did I include Observability context only when Observability terms are used?
* Does every `ObservationBinding` identify one `Surface`?
* Does every binding identify one `ObservationEvent`?
* Does every binding list at least one locator?
* Does every `ObservableCondition` list at least one locator and reference at most one `StateCollection`?
* Do all of its locators have to match, within one member's representation when `collection` is present, with unknown evidence left unknown?
* Did a Step reference the condition through `conditions` without changing Scenario or Graph semantics, and is it absent from every transition's `condition`?
* Are input-modality profile references declared on `ObservationEvent`, not on `ObservationBinding`, Graph `Command`, or other Graph nodes?
* Does every `InputModalityProfile` list at least one `InputModality`?
* Did I use producer-defined concrete event IRIs, standard `ujgobservability:keyboard` / `ujgobservability:pointer` modality IRIs where applicable, and producer-defined modality IRIs only for additional modalities?
* If a binding asserts absence, did it keep `locators` and use `expectedMatchCount: 0`?
* Are alternative locator strategies separate bindings rather than one disjunctive binding?
* Does the `ObservableCondition` avoid identifying or uniquely selecting a matched object or member?
* Do accessible names and descriptions point to `MessageMeta` nodes?
* Does each `AccessibleFeature` have exactly one of `accessibleFeatureValue` or `accessibleFeatureValueMessageMeta`?
* Are role, feature, and relation names accessibility-model oriented?
* Does a repeated Surface use one binding with locators, with no per-occurrence bindings?
* Do invocation affordance bindings observe Surfaces attached to Commands?
* Did Observability avoid changing Graph traversal or Surface identity?

## Current ED authoring and source scope

Use the current canonical property names and matching vocabulary IRIs. Retired terms are not
aliases. Prefer nested YAML-LD as the primary format (embedding local `locators`, `accessibleFeatures`, `accessibleRelations`, and unshared `requiredInputModalityProfiles` under their owning node while keeping `observeSurface`, shared locators, relation `targetLocator`, and localized `MessageMeta` references as IRI references); accept flat or nested YAML-LD and JSON-LD under the same module
semantics. Do not change instance identity when changing serialization or filenames.

Resolve imports against each source location independently of `@base`; ordinary node identities
and references follow standard JSON-LD base rules. Unknown JSON payloads remain opaque.

Consult `references/authoring-terms.json` for canonical mappings and
`references/specs/authoring/index.md` with its accompanying YAML fixtures for the complete style.
