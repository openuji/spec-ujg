# UJG ED Operability Modeling

Use this skill together with `ujg-ed-modeling` and `ujg-ed-observability-modeling`. Do not use it as a replacement for either of them.

## Source of truth

Use the active Editor's Draft unless the user explicitly asks for a dated snapshot:

`https://ujg.specs.openuji.org/ed/modules/operability`

Generate only terms defined by the active ED Operability context and the modules it depends on, unless the user explicitly requests an extension.

## Scope

Operability describes how a user performs a Graph transition through an input modality. A `TransitionMaterialization` is the canonical materialization: the intended interaction for taking the transition. Any number of `FallbackTransitionMaterialization` nodes describe alternative interactions, for example keyboard, pointer, and shortcut ways. Each materialization lists the steps the user takes.

Use Operability for:

- `TransitionMaterialization` nodes that describe the canonical way to perform one `Transition`, `AdjacentTransition`, `OutgoingTransition`, `InvokingTransition`, or `CompositionTransition` through one `InputModality`, and `FallbackTransitionMaterialization` nodes that provide alternatives.
- `MoveStep`, `ActivationStep`, and `ShortcutStep` nodes, linked one after another with `previousStep`.
- Platform-neutral `FocusMoveKind` values such as `ujgoperability:nextStop` and `ujgoperability:nextItem`, and `MoveKind` values for moves that do not move focus, such as `ujgoperability:pointAt` and `ujgoperability:nextPage`.
- `MaterializationDirection` values for the two movements of an `AdjacentTransition`.

Do not use Operability for Graph topology, recognition contracts, observed events, test scripts, key bindings, or timing.

This version covers moving between objects, activating them, and shortcuts. Do not model entering or selecting text, or changing a value, as Operability steps.

## Contexts

When using Operability terms, include Core, Surface, Localization, Observability, and Operability contexts:

```yaml
- https://ujg.specs.openuji.org/ed/ns/context.jsonld
- https://ujg.specs.openuji.org/ed/ns/surface.context.jsonld
- https://ujg.specs.openuji.org/ed/ns/l10n.context.jsonld
- https://ujg.specs.openuji.org/ed/ns/observability.context.jsonld
- https://ujg.specs.openuji.org/ed/ns/operability.context.jsonld
```

## Vocabulary

Use only these Operability classes:

```text
TransitionMaterialization
FallbackTransitionMaterialization
MoveStep
ActivationStep
ShortcutStep
FocusMoveKind
MoveKind
MaterializationDirection
```

Use only these Operability properties:

```text
materializationTransition
materializationModality
materializationSteps
materializationStartLocator
materializationSourceLocator
materializationDestinationLocator
materializationSourceState
materializationDirection
previousStep
stepLocator
stepMoveKind
```

Use these standard individuals:

```text
# FocusMoveKind: moves focus (keyboard and other focus-moving modalities)
ujgoperability:nextStop
ujgoperability:previousStop
ujgoperability:nextItem
ujgoperability:previousItem
ujgoperability:firstItem
ujgoperability:lastItem

# MoveKind: moves the pointer or the view, not focus
ujgoperability:pointAt
ujgoperability:nextPage
ujgoperability:previousPage

# MaterializationDirection
ujgoperability:forward
ujgoperability:backward
```

Do not invent:

```text
keyChord
key
keys
keyCode
modifiers
stepIndex
stepOrder
order
sequence
script
waitFor
focusTarget
selector
activationKey
activationGesture
typeText
```

Do not use ordered arrays for steps. Do not name concrete keys such as `Tab`, `ArrowRight`, or `Enter` in Operability terms; a platform adapter performs each move kind and activation with the gestures of its platform.

## Materialization model

A `TransitionMaterialization` or `FallbackTransitionMaterialization` must reference exactly one transition with `materializationTransition`, exactly one `InputModality` with `materializationModality`, and at least one step with `materializationSteps`.

A movement context is identified by `materializationTransition`, `materializationDirection` where applicable, `materializationSourceState`, `materializationSourceLocator`, and `materializationDestinationLocator`. Within each materialized context, there is exactly one canonical TransitionMaterialization per represented combination of `materializationModality` and `materializationStartLocator`. A fallback must correspond to a canonical of the same movement context, but may use a different input modality, starting object, and steps without requiring a separate canonical for that modality and start locator. Any number of fallbacks can share a context. Uniqueness compares all seven property references; fallback correspondence compares only the five movement-context references. An omitted reference compares equal only to another omitted reference. These comparisons do not change applicability semantics. Consumers must not silently choose between multiple applicable canonical materializations. Tooling chooses whether and when to use a fallback.

Endpoint locators must be provided wherever the source or destination depends on a concrete collection member: every movement from a member, or from inside one, names its source, and every movement to a member, or into one, names its destination. A member transition therefore uses both locator references for every concrete crossing, and never a general materialization. Elsewhere the Graph endpoint is sufficient to identify the experience.

The canonical materialization states intended behavior, whether or not the actual environment behaves that way. Do not promote a fallback to canonical because the intended path fails. Authored and generated materializations have identical semantics. Generation, document storage, policy configuration, selection strategies, and compatibility validation are consumer responsibilities.

Use `ujgobservability:keyboard` or `ujgobservability:pointer` for `materializationModality` where they apply. A keyboard shortcut is often modeled as a keyboard materialization whose only step is a `ShortcutStep`, but the spec requires neither: a `ShortcutStep` can appear anywhere in a chain.

Perform a CompositionTransition at a State that lists it in `toEntryTransitions`, within its
enclosing composite occurrence. Use `materializationSourceState` when it is shared by multiple
States and the steps apply at one State. After the last step, verify the selected destination in the
existing sibling Journey occurrence and retention of the source State and enclosing composite.
Same-target selection retains the target and nested scopes.

Do not materialize a `Transition` that declares `fromExit`. Reaching the child exit takes it, not a user action. Materialize the child Journey's `Transition` into that exit instead; a modal dismissal can have its own child Transition to a JourneyExit and a parent `fromExit` reaction.

Fallback materializations are alternatives to a canonical materialization for the same transition, applicable direction, source State reference, and endpoint locator references. Their modality and start locator need not match a canonical's.

Use `materializationStartLocator` to name the object the user is at before the first step when the start matters. Omit it when the start is not known.

Provide `materializationSourceLocator` for every movement from a collection member or from inside one, and `materializationDestinationLocator` for every movement to a member or into one. This includes entry transitions listed at such a State. Elsewhere they can be omitted: the Graph endpoint is sufficient to identify the experience. They identify concrete representations, including enclosing collection member context where applicable. They do not define membership, adjacency, ownership, or Graph movement, and they do not select Graph destinations.

Use `materializationSourceState` only when the transition does not determine the State where the steps happen: for an entry transition, name a State that lists it in `toEntryTransitions`; for a transition that leaves a `CompositeState`, name a State nested in it.

Use `materializationDirection` exactly when the transition is an `AdjacentTransition`. `ujgoperability:forward` moves from `from` to `to`; `ujgoperability:backward` moves the other way. These are the only two directions; do not define others. Each direction has its own movement contexts and canonical uniqueness by modality and start locator; a fallback must match the direction and context, but may differ in modality and start locator. The endpoint locators follow the movement: for `backward`, the source is on the `to` side.

## Steps

- `MoveStep`: the user moves to another object, or moves the view by a page. Use `stepMoveKind` for its kind: a `FocusMoveKind` for focus moves, or a `MoveKind` (`ujgoperability:pointAt`, `ujgoperability:nextPage`, `ujgoperability:previousPage`) for moves that do not move focus. A pointer materialization uses `ujgoperability:pointAt`, never a focus move; `ujgoperability:pointAt` appears only in pointer materializations. A pointer click is a `pointAt` MoveStep followed by an `ActivationStep`.
- `ActivationStep`: the user activates the object they are at.
- `ShortcutStep`: the user performs the shortcut that the `stepLocator` object exposes, without reaching it first.

Each step may name the object it reaches or acts on with `stepLocator`, which references an Observability `AccessibleLocator` or `CustomLocator`. This detail is optional.

Link the steps with `previousStep`. Exactly one step has no `previousStep`; every other step names a step of the same materialization; no two steps name the same previous step; steps form no cycle. Each step belongs to exactly one materialization.

The last step takes the transition. Usually it is an `ActivationStep` or a `ShortcutStep`; it is a `MoveStep` when the move itself takes the transition, as in a tab list whose selection follows focus.

An `ActivationStep` performs the default action of the object the user is at; every activation gesture of the platform, such as Enter or Space, performs it, so do not say which. A gesture that does something else, such as Enter submitting the form around a focused checkbox, is a `ShortcutStep` on the object it acts on (the submit button), with its gesture from the accessibility API or a private hint in Core `extensions`. A `MoveStep` reaches what its kind designates: the next item for a focus move, the object its locator names for `ujgoperability:pointAt`, or the page that comes into view for a page move. Except with `pointAt`, its locator describes what the step reaches and does not choose it.

## Performing a materialization

A materialization is performable when every `MoveStep` names its kind, every `pointAt` MoveStep also names its object with `stepLocator`, and every `ShortcutStep` names an object that exposes its shortcut or carries a private hint in Core `extensions`. An `ActivationStep` acts on the object the user is at and needs nothing more. A `pointAt` locator must match exactly one object when the step runs; a locator that names a kind of object, such as any tab of a collection, makes the pointer materialization descriptive only. When the user asks for a materialization that a runner can execute, make it performable. A descriptive materialization may leave these details out.

A synthetic runner that performs a materialization:

- verifies the concrete source before performing when `materializationSourceLocator` is present;
- checks the start object before the first step when `materializationStartLocator` is present;
- checks before a `pointAt` MoveStep that its locator matches exactly one object, and never chooses among several;
- checks after each `MoveStep` that the move happened (focus or the pointer is at a different object, or the view shows a different page) and, when the step names an object, that what it reached matches the locator;
- checks before each `ActivationStep` that names an object that the user is at a matching object;
- checks after the last step that the transition was taken, recognizing the destination however it chooses, for example through an `ObservationBinding` for a `Surface` of the destination State. When the transition reaches a `JourneyExit` of a Journey entered through an `InvokingTransition`, the destination is the resumed source State occurrence. For a keyboard materialization, it must then check that focus is inside an object that a binding for the source State's Surface recognizes, at that retained occurrence;
- verifies the concrete destination after performing when `materializationDestinationLocator` is present;
- never treats missing or ambiguous endpoint recognition as successful verification;
- evaluates canonical and fallback materializations independently, and never lets a successful fallback replace or conceal a canonical failure;
- treats a failed check as a failed materialization;
- may choose any of the platform's activation gestures for an `ActivationStep`, and performs the step once per gesture to check several;
- never places focus programmatically and never fills in a missing detail.

Each materialization is its own claim. One that works says nothing about the others. Which materializations a runner performs and how else tooling uses the results are outside Operability; a runner can report each result by materialization IRI.

## Separation rules

Buttons passed on the way are steps, not Graph States or transitions. When the user passes through another Graph State on the way, model each part as its own transition with its own materialization.

Operability does not change Graph traversal, Graph validity, Observability recognition, or `requiredInputModalityProfiles`.

When the transition has a `command`, make the object that its last step reaches or acts on one that an `ObservationBinding` recognizes for a `Surface` of that `Command`.

Put concrete shortcut keys that are not exposed through the accessibility API in private Core `extensions`, never in Operability terms.

## Checks before answering

- Did I include the Operability context only when Operability terms are used?
- Does every canonical and fallback materialization reference exactly one transition, one `InputModality`, and at least one step?
- Are canonical materializations unique by all seven references: transition, applicable direction, source State, source locator, destination locator, modality, and start locator?
- Does every fallback have a canonical matching the five movement-context references, without requiring the same modality or start locator?
- Do omitted references equal only omitted references in those comparisons, with applicability semantics unchanged?
- Is each canonical materialization the intended interaction, and does the consumer avoid silently choosing between multiple applicable canonicals?
- Are `materializationSourceLocator` and `materializationDestinationLocator` provided wherever an endpoint depends on a concrete collection member, and never used to express membership, adjacency, or Graph movement?
- Did I keep the Graph transition unchanged and add no States for buttons passed on the way?
- Does a path through another Graph State use separate transitions with their own materializations?
- Are steps ordered only through `previousStep`, with exactly one first step and no cycle?
- Does every step belong to exactly one materialization?
- Is `stepMoveKind` used only on `MoveStep`?
- Do pointer materializations move with `ujgoperability:pointAt` or page moves instead of `FocusMoveKind` values, and does `ujgoperability:pointAt` appear only in pointer materializations?
- Is `materializationDirection` present exactly for `AdjacentTransition` materializations, with `ujgoperability:forward` or `ujgoperability:backward` only?
- Did I avoid materializing a `Transition` that declares `fromExit`, and materialize the child Transition into the exit instead?
- Is `materializationSourceState` used only for entry transitions or transitions that leave a `CompositeState`?
- Did I avoid concrete keys, gestures, and ordered arrays?
- When the materialization is meant to be executed, is it performable: a kind on every `MoveStep`, a locator on every `pointAt` MoveStep that matches exactly one object, and an exposing object or hint for every `ShortcutStep`?
- Did I avoid modeling activation-gesture variants or text entry as Operability terms?
- Do step locators reference Observability locators, with names through `MessageMeta`?

## Current ED authoring and source scope

Use the current canonical property names and matching vocabulary IRIs. Retired terms are not
aliases. Prefer nested YAML-LD as the primary format (embedding `materializationSteps` under canonical or fallback materializations while keeping `previousStep`, `stepLocator`, `materializationTransition`, `materializationStartLocator`, `materializationSourceLocator`, `materializationDestinationLocator`, `materializationSourceState`, `materializationModality`, `materializationDirection`, and `stepMoveKind` as IRI references); accept flat or nested YAML-LD and JSON-LD under the same module
semantics. Do not change instance identity when changing serialization or filenames.

Resolve imports against each source location independently of `@base`; ordinary node identities
and references follow standard JSON-LD base rules. Unknown JSON payloads remain opaque.

Consult `references/authoring-terms.json` for canonical mappings and
`references/specs/authoring/index.md` with its accompanying YAML fixtures for the complete style.
