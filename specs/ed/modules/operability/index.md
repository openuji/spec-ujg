## Overview

This third-level optional module describes how a user performs a Graph transition through an input
modality.

Take two States with a Transition between them: "Home selected" and "Drafts selected", connected by
"Select Drafts". With a keyboard, the user moves focus over a few buttons, reaches the Drafts tab,
and activates it. If that is how the transition is meant to be taken, it is the canonical
[=TransitionMaterialization=]. A pointer click or a shortcut can be described by a
[=FallbackTransitionMaterialization=]. Each move past a button is one of its
[=Materialization step|steps=], and so is the final activation.

Operability depends on [[UJG Graph]] for the transitions it describes, on [[UJG Surface]] for the
Surfaces of the Commands that steps act on, and on [[UJG Observability]] for input modalities and for
the locators that name the objects a step reaches. Observability is a second-level module, so
Operability is a third-level module. Graph does not depend on Operability: a transition without a
materialization is complete.

Surface gives Graph nodes a visible materialization. A canonical or fallback materialization describes how a
transition is performed. Operability references Graph transitions directly because no lower-level
module covers them: a [=Surface=] never references a transition, and Observability attaches only to
Surfaces.

Operability names kinds of moves, such as "next item", not keys. A [=Platform adapter=] performs
each step with the gestures of its platform and input modality, for example ArrowRight in a web tab
list or the right button of a TV remote [[WAI-ARIA-APG]].

This version covers moving focus or the pointer between objects, moving the view by a page,
activating objects, shortcuts, and direct manipulation of editable contents, values, or editing
state through [=MutationStep=]. This is a defined subset of possible user interactions, not an
exhaustive interaction language. Concrete mutation operations and their arguments are not
standardized.

## Terminology

- <dfn>TransitionMaterialization</dfn>: The canonical materialization: the intended interaction for taking one
  Graph transition, through one input modality.
- <dfn>FallbackTransitionMaterialization</dfn>: An alternative interaction for taking the same Graph transition.
- <dfn>Materialization step</dfn>: One action of the user within a [=TransitionMaterialization=] or [=FallbackTransitionMaterialization=]: a
  [=MoveStep=], an [=ActivationStep=], a [=ShortcutStep=], or a [=MutationStep=].
- <dfn>MoveStep</dfn>: A materialization step in which the user moves to another object, such as the
  next button, or moves the view by a page.
- <dfn>ActivationStep</dfn>: A materialization step in which the user performs the default action of
  the object they are at.
- <dfn>ShortcutStep</dfn>: A materialization step in which the user performs the shortcut that an
  object exposes.
- <dfn>MutationStep</dfn>: A materialization step describing a user interaction intended to directly
  modify the editable contents, value, or editing state of an addressed object.
- <dfn>FocusMoveKind</dfn>: A platform-neutral kind of focus move, such as moving to the next item of
  a tab list.
- <dfn>MoveKind</dfn>: A platform-neutral kind of move that does not move focus, such as moving the
  pointer onto an object or moving the view by a page.
- <dfn>MaterializationDirection</dfn>: Which of the two movements of an [=AdjacentTransition=] a
  canonical or fallback materialization performs.
- <dfn>Platform adapter</dfn>: The part of a consumer, such as a [=Synthetic Runner=], that turns
  materialization steps into the gestures of one platform and input modality, for example key
  presses in a browser.
- <dfn>Performable materialization</dfn>: A canonical or fallback materialization whose every step can be
  performed without guessing a detail it leaves out.

## TransitionMaterialization {data-cop-concept="transition-materialization"}

A [=TransitionMaterialization=] is a canonical materialization: the interaction that is intended for
taking its transition. A [=FallbackTransitionMaterialization=] describes an alternative
interaction. For "Select Drafts", the canonical materialization can be the keyboard path, with the
pointer click and the shortcut as fallbacks. The canonical materialization states intent, so it stays
canonical when the actual product does not behave that way. Performing it then shows the failure.

Both reference the transition with `materializationTransition`, the input modality with
`materializationModality`, and the steps with `materializationSteps`. The transition can be a
[=Transition=], an [=AdjacentTransition=], an [=OutgoingTransition=], an [=InvokingTransition=], or a
[=CompositionTransition=]. Both follow the same step rules, and a fallback may use a different input
modality or starting object. The model does not prescribe when tooling uses a fallback. A
materialization means the same whether a person wrote it or a tool generated it. Materialization
generation, storage, policy configuration, selection strategies, and compatibility checking are
left to consumers.

Where the user starts matters for the steps. `materializationStartLocator` can name the object
the user is at before the first step, such as the Inbox tab right after Inbox was selected. When it
is omitted, the start is not described.

The States of a [=StateCollection=] describe many members at once, so a State alone does not say
which member a movement starts from or reaches. `materializationSourceLocator` names the
representation the movement starts from, and `materializationDestinationLocator` the one it reaches,
each including the [=Collection member|collection member=] around it. In a carousel, getting from the
first slide to the second is therefore one materialization, and getting from the second to the third
is another, which can take different steps. Where no member is involved, the Graph endpoint
identifies the experience, and the locator can be left out. The start locator says where the user's
interaction begins, while the endpoint locators say which concrete movement the materialization is
for.

A [=Transition=] starts at its `from` vertex, so its steps happen there. An
[=Entry transition|entry transition=] has no `from`: every [=State=]
that lists it in `toEntryTransitions` offers it, and each of those States can need different steps
to reach it. `materializationSourceState` names the State in which the steps are performed. Without
it, the steps apply at every State that lists the transition. In the same way, a transition that
leaves a [=CompositeState=] is performed in one of the States nested in it, and
`materializationSourceState` can name that State.

Some transitions are not performed by a user action. A [=Transition=] with `fromExit` is taken
when a child Journey of its CompositeState reaches that [=JourneyExit=]. When a user action reaches
the exit, the user's steps belong to the child Journey's Transition into the exit, so that is the
Transition to materialize. For example, a modal can have separate child Transitions into saved and
dismissed exits, with distinct parent `fromExit` reactions to those outcomes.

An [=ApplicationTransition=] is also taken without a user action: the application takes it, so no
materialization can reference it. It still lies on the path that materialized interactions follow.
Performing the materialization of a search leads to a Pending State, and the application then takes
its [=ApplicationTransition=] to the results or to an error. The user's steps belong to the Transition
into Pending, so that is the Transition to materialize. The same holds when the application takes a
child Journey into its exit, for example when a payment completes. Neither that ApplicationTransition
nor the parent's `fromExit` reaction is materialized; the user's steps belong to the Transition that
started the payment. How a runner observes what the application does next is described after the rules
for performing a materialization.

<spec-statement>
1. A [=TransitionMaterialization=] or [=FallbackTransitionMaterialization=] describes one way to take its transition through its input
   modality: the user performs its steps one after another, and the last step takes the transition.
2. A movement context is identified by `materializationTransition`, `materializationDirection`
   where applicable, `materializationSourceState`, `materializationSourceLocator`, and
   `materializationDestinationLocator`. For each materialized movement context, there **MUST** be
   exactly one canonical [=TransitionMaterialization=] per represented combination of
   `materializationModality` and `materializationStartLocator`. A
   [=FallbackTransitionMaterialization=] **MUST** correspond to a canonical materialization of the
   same movement context. Its modality and start locator **MAY** differ without requiring a separate
   canonical materialization with those references. A movement context **MAY** have any number of
   fallback materializations. Uniqueness and correspondence compare property references; an omitted
   reference compares equal only to another omitted reference. These comparisons do not change
   applicability semantics. The canonical materialization describes intended interaction behavior
   independently of whether that behavior works in the actual environment. Consumers **MUST NOT**
   silently choose between multiple applicable canonical materializations.
3. A materialization does not change its transition. Graph meaning never depends on
   Operability, and a transition without a materialization is complete.
4. Materialization steps stay below Graph. The steps before the last one take no Graph edge.
5. When the user passes through another State on the way, Producers **MUST** model each part as its
   own transition, not as steps of one materialization. Each part that the user performs is described
   by its own materialization. A part that the application takes, such as from Pending to the results,
   has none. In a tab list whose selection follows focus, for example, moving from the Home tab to the
   Drafts tab passes through the Inbox tab and so takes two transitions.
6. A materialization **MAY** be general, or restricted to concrete source and destination
   representations. Endpoint locators **MUST** be provided wherever the source or destination depends
   on a concrete [=Collection member|collection member=]: every movement from a member, or from inside
   one, names its source, and every movement to a member, or into one, names its destination.
   Otherwise, the Graph endpoint is sufficient to identify the experience. Endpoint locators
   **MUST NOT** establish Graph relationships, membership, adjacency, ownership, or destination
   selection.
7. When the materialized transition has a `command`, the object that its last step reaches or
   acts on **SHOULD** be one that an [=ObservationBinding=] recognizes for a [=Surface=] of that
   [=Command=]. A transition without a Command can still be materialized.
</spec-statement>

How a materialization is performed and checked is described in the Performing a Materialization
section.

```mermaid
classDiagram
  direction LR
  
  class Transition
  class AdjacentTransition
  class OutgoingTransition
  class InvokingTransition
  class CompositionTransition
  class InputModality
  class AccessibleLocator
  class CustomLocator
  class State
  class MaterializationDirection
  class MoveStep
  class ActivationStep
  class ShortcutStep
  class MutationStep
  class TransitionMaterialization {
    id
    materializationTransition
    materializationModality
    materializationSteps
    materializationStartLocator
    materializationSourceState
    materializationDirection
    materializationSourceLocator
    materializationDestinationLocator
  }
  class FallbackTransitionMaterialization {
    id
    materializationTransition
    materializationModality
    materializationSteps
    materializationStartLocator
    materializationSourceState
    materializationDirection
    materializationSourceLocator
    materializationDestinationLocator
  }
  TransitionMaterialization --> Transition : materializationTransition
  TransitionMaterialization --> AdjacentTransition : materializationTransition
  TransitionMaterialization --> OutgoingTransition : materializationTransition
  TransitionMaterialization --> InvokingTransition : materializationTransition
  TransitionMaterialization --> CompositionTransition : materializationTransition
  TransitionMaterialization --> InputModality : materializationModality
  TransitionMaterialization --> "0..*" MoveStep : materializationSteps
  TransitionMaterialization --> "0..*" ActivationStep : materializationSteps
  TransitionMaterialization --> "0..*" ShortcutStep : materializationSteps
  TransitionMaterialization --> "0..*" MutationStep : materializationSteps
  TransitionMaterialization --> AccessibleLocator : materializationStartLocator
  TransitionMaterialization --> CustomLocator : materializationStartLocator
  TransitionMaterialization --> State : materializationSourceState
  TransitionMaterialization --> MaterializationDirection : materializationDirection
  TransitionMaterialization --> AccessibleLocator : materializationSourceLocator
  TransitionMaterialization --> CustomLocator : materializationSourceLocator
  TransitionMaterialization --> AccessibleLocator : materializationDestinationLocator
  TransitionMaterialization --> CustomLocator : materializationDestinationLocator
  FallbackTransitionMaterialization --> Transition : materializationTransition
  FallbackTransitionMaterialization --> AdjacentTransition : materializationTransition
  FallbackTransitionMaterialization --> OutgoingTransition : materializationTransition
  FallbackTransitionMaterialization --> InvokingTransition : materializationTransition
  FallbackTransitionMaterialization --> CompositionTransition : materializationTransition
  FallbackTransitionMaterialization --> InputModality : materializationModality
  FallbackTransitionMaterialization --> "0..*" MoveStep : materializationSteps
  FallbackTransitionMaterialization --> "0..*" ActivationStep : materializationSteps
  FallbackTransitionMaterialization --> "0..*" ShortcutStep : materializationSteps
  FallbackTransitionMaterialization --> "0..*" MutationStep : materializationSteps
  FallbackTransitionMaterialization --> AccessibleLocator : materializationStartLocator
  FallbackTransitionMaterialization --> CustomLocator : materializationStartLocator
  FallbackTransitionMaterialization --> State : materializationSourceState
  FallbackTransitionMaterialization --> MaterializationDirection : materializationDirection
  FallbackTransitionMaterialization --> AccessibleLocator : materializationSourceLocator
  FallbackTransitionMaterialization --> CustomLocator : materializationSourceLocator
  FallbackTransitionMaterialization --> AccessibleLocator : materializationDestinationLocator
  FallbackTransitionMaterialization --> CustomLocator : materializationDestinationLocator
```

Example node:

```ujg-example
./examples/example-05.yamlld
```

## Materialization steps {data-cop-concept="materialization-steps"}

A materialization has four kinds of steps. A [=MoveStep=] covers each button or other object the
user passes or points at on the way, and each page the view moves by. An [=ActivationStep=]
activates the object the user is at. A [=ShortcutStep=] performs the shortcut that an object
exposes. A [=MutationStep=] directly manipulates an object's editable contents, value, or editing
state. Activation and movement retain their existing semantics even when they happen to change an
application value; they do not become MutationSteps for that reason.

Each step can name the object it reaches or acts on with `stepLocator`. This detail is optional: a
step without a locator still counts as one step of the path. The number of steps describes how much
the user does to take the transition through that modality.

Each step names the step it follows with `previousStep`, and the first step follows none. This is
how the steps are ordered; the order of the `materializationSteps` values means nothing.

<spec-statement>
1. Each [=Materialization step|step=] follows the step it names in `previousStep`. The step that
   follows no step comes first, and the materialized transition happens when the last step is
   performed.
2. The order of `materializationSteps` values **MUST NOT** define step order.
3. A [=MoveStep=] moves the user to another object, or moves the view by a page. It is the last step
   only when the move itself takes the transition, as in a tab list whose selection follows focus.
4. An [=ActivationStep=] performs the default action of the object the user is at: the focused
   object for a keyboard, or the object pointed at for a pointer.
5. Every activation gesture of the platform performs an ActivationStep, such as Enter or Space on a
   web button, so the step does not say which one the user uses. A gesture that does something else, such as Enter submitting the
   form around a focused checkbox, is not an activation of that object. It is a [=ShortcutStep=] on
   the object it acts on, such as the form's submit button.
6. A [=ShortcutStep=] performs the shortcut that an object exposes. It acts on that object without
   the user reaching it first.
7. When a step names an object with `stepLocator`, the object it reaches or acts on matches that
   locator.
8. A MoveStep reaches what its kind designates: for a [=FocusMoveKind=], an object such as the next
   item in the order the platform presents; for `ujgoperability:pointAt`, the object its locator
   names; for a page move, the page that comes into view. Except with `ujgoperability:pointAt`, the
   locator describes what the step reaches; it does not choose it.
9. Operability defines no keys, buttons, or gestures. A [=Platform adapter=] performs each step with
   the gestures that its platform and input modality use for it.
10. The gesture of a ShortcutStep is the shortcut that the accessibility API exposes for the object
    its `stepLocator` names, such as `aria-keyshortcuts` on the web [[WAI-ARIA-1.2]]. When the
    shortcut is not exposed there, Producers **MAY** describe it as a private adapter hint in Core
    `extensions`.
11. A [=MutationStep=] **MAY** appear before or after any other step type, including another
    MutationStep. It **MAY** be the final step taking a self-transition or another Graph transition,
    subject to the existing Graph semantics. It **MUST NOT** independently redefine topology or
    lifecycle semantics.
12. A MutationStep operates on the addressed object through the declared input modality. A locator
    or consumer-provided target description **MUST NOT** authorize implicit focus placement,
    navigation, or bypassing preceding materialization steps.
</spec-statement>

```mermaid
classDiagram
  class FocusMoveKind
  class MoveKind
  class AccessibleLocator
  class CustomLocator
  class MoveStep {
    id
    stepMoveKind
    stepLocator
    previousStep
  }
  class ActivationStep {
    id
    stepLocator
    previousStep
  }
  class ShortcutStep {
    id
    stepLocator
    previousStep
  }
  class MutationStep {
    id
    stepLocator
    previousStep
    extensions
  }
  MoveStep --> FocusMoveKind : stepMoveKind
  MoveStep --> MoveKind : stepMoveKind
  MoveStep --> AccessibleLocator : stepLocator
  ActivationStep --> AccessibleLocator : stepLocator
  ShortcutStep --> AccessibleLocator : stepLocator
  MutationStep --> AccessibleLocator : stepLocator
  MoveStep --> CustomLocator : stepLocator
  ActivationStep --> CustomLocator : stepLocator
  ShortcutStep --> CustomLocator : stepLocator
  MutationStep --> CustomLocator : stepLocator
```

Any step can follow any step:

```mermaid
classDiagram
  class MoveStep
  class ActivationStep
  class ShortcutStep
  class MutationStep
  MoveStep --> MoveStep : previousStep
  MoveStep --> ActivationStep : previousStep
  MoveStep --> ShortcutStep : previousStep
  ActivationStep --> MoveStep : previousStep
  ActivationStep --> ActivationStep : previousStep
  ActivationStep --> ShortcutStep : previousStep
  ShortcutStep --> MoveStep : previousStep
  ShortcutStep --> ActivationStep : previousStep
  ShortcutStep --> ShortcutStep : previousStep
  MoveStep --> MutationStep : previousStep
  ActivationStep --> MutationStep : previousStep
  ShortcutStep --> MutationStep : previousStep
  MutationStep --> MoveStep : previousStep
  MutationStep --> ActivationStep : previousStep
  MutationStep --> ShortcutStep : previousStep
  MutationStep --> MutationStep : previousStep
```

Example nodes:

```ujg-example
./examples/example-04.yamlld
```

### Mutation semantics {data-cop-concept="mutation-step"}

A [=MutationStep=] describes an intended interaction, without defining the particular mutation
operation, its arguments, or its application-specific meaning. `stepLocator` can identify the object
acted on through an [=AccessibleLocator=] or [=CustomLocator=]; it remains optional for descriptive
steps. Core `extensions` can carry a namespaced mutation description. Such payloads remain opaque
to consumers that do not recognize them and introduce no standardized operation vocabulary.

<spec-statement>
1. A MutationStep **MAY** omit concrete execution semantics and remain a valid description.
2. To perform a MutationStep, a consumer **MUST** obtain sufficiently defined mutation semantics
   through a recognized extension or explicit consumer-provided configuration, including an
   unambiguous target from the locator or explicit consumer configuration.
3. Consumer-provided configuration **MAY** complete unspecified mutation semantics but **MUST NOT**
   silently override or replace declared mutation semantics.
4. Consumers **MUST NOT** guess unspecified operations or input values.
5. Extension-specific execution semantics **MUST** remain outside standardized Graph semantics.
   Mutation interpretation, input generation, and operation-specific verification remain outside
   standardized Operability semantics.
6. Recognizing an extension or successfully executing its operation **MUST NOT** bypass the
   materialization's modality, step, source, destination, lifecycle, or canonical/fallback
   verification requirements. Extension execution alone does not establish materialization
   conformance or success.
</spec-statement>

The application owns its data and behavior. Graph and standardized Operability define no
application variables, value-assignment operations, business logic, or parameter-propagation
language. Existing optional-module and Document Extension contracts remain applicable.

## FocusMoveKind and MoveKind {data-cop-concept="move-kind"}

A [=MoveStep=] names the kind of move it performs, without naming a key or gesture. There are two
kinds of moves. A [=FocusMoveKind=] moves focus, as a keyboard does. A [=MoveKind=] moves something
other than focus: the pointer, or the view.

This module defines six standard focus moves in two groups. The first group moves between the stops
of sequential focus navigation, which a desktop keyboard performs with Tab and Shift+Tab:

- `ujgoperability:nextStop`
- `ujgoperability:previousStop`

The second group moves among the items of a composite widget, such as a tab list, menu, or grid,
which a desktop keyboard performs with the arrow keys, Home, and End [[WAI-ARIA-APG]]:

- `ujgoperability:nextItem`
- `ujgoperability:previousItem`
- `ujgoperability:firstItem`
- `ujgoperability:lastItem`

It also defines three standard moves that do not move focus:

- `ujgoperability:pointAt` moves the pointer onto the object the step's locator names, for example to
  open a submenu by hovering.
- `ujgoperability:nextPage` and `ujgoperability:previousPage` move the view by one page, for example with
  PageDown, a mouse wheel, or a swipe in a carousel. They are a common way to cross an
  [=AdjacentTransition=], such as between the sections of a scrolling view.

The keys and gestures named here only illustrate what an adapter does; they are not part of the
vocabulary. The standard kinds are declared by the normative Operability ontology, so Producers can
reference them without serializing them.

<spec-statement>
1. A [=FocusMoveKind=] names a focus move, and a [=MoveKind=] names a move that does not move focus.
   Neither names a key or gesture.
2. "Next", "previous", "first", and "last" follow the order in which the platform presents the stops,
   items, or pages when the step happens. Operability declares no order of its own.
3. A pointer moves directly to an object, so a pointer materialization moves with
   `ujgoperability:pointAt` rather than with focus moves. Through a pointer, a click is a MoveStep with
   `ujgoperability:pointAt` followed by an [=ActivationStep=].
4. A [=MoveStep=] without a kind leaves the move undescribed. It documents the step, but a
   materialization that contains it is not [=Performable materialization|performable=].
5. Producers **MAY** define other FocusMoveKinds and MoveKinds.
</spec-statement>

```mermaid
classDiagram
  class FocusMoveKind {
    id
  }
  class MoveKind {
    id
  }
```

## AdjacentTransition direction {data-cop-concept="materialization-direction"}

One [=AdjacentTransition=] describes movement in both directions across a border. A
materialization performs one of them, and `materializationDirection` says which. An
AdjacentTransition has exactly two movements, so there are exactly two
[=MaterializationDirection|MaterializationDirections=].

<spec-statement>
1. `ujgoperability:forward` moves from the AdjacentTransition's `from` vertex to its `to` vertex. For a
   [=Member transition|member=] AdjacentTransition, it moves to the neighboring member after the
   border.
2. `ujgoperability:backward` moves the other way.
3. `materializationSourceLocator` and `materializationDestinationLocator` follow the movement, not
   `from` and `to`. For `ujgoperability:backward`, the source is therefore on the `to` side.
4. Each direction has its own movement contexts, distinguished by `materializationSourceState` and
   the endpoint locator references. Within each context, canonical materializations are unique by
   `materializationModality` and `materializationStartLocator`. A fallback **MUST** correspond to a
   canonical of the same context and direction, but its modality and start locator **MAY** differ
   without requiring a separate canonical with those references.
</spec-statement>

```mermaid
classDiagram
  class MaterializationDirection {
    id
  }
```

## Performing a Materialization {data-cop-concept="performing-materializations"}

A [=Synthetic Runner=] can perform a materialization to check that a transition works through an
input modality. It performs each step with its [=Platform adapter=] and checks along the way that
the user is where the steps say. This section says what such a runner must do. Which
materializations a runner performs, and how it reports results within the rules below, is up to the
runner; it can name a materialization by its IRI.

A materialization can leave details out and still describe a way of acting, which is enough to
document it. To perform it, a runner needs every step to be determined. A materialization is
[=Performable materialization|performable=] when:

- every [=MoveStep=] names its kind, a [=FocusMoveKind=] or a [=MoveKind=]. A locator alone would
  leave the runner searching for the object, which is guessing;
- every MoveStep with `ujgoperability:pointAt` also names its object with `stepLocator`, because the
  pointer moves straight to that object;
- every [=ShortcutStep=] names an object that exposes its shortcut through the accessibility API, or
  carries a private adapter hint in Core `extensions`;
- every [=MutationStep=] has sufficiently defined mutation semantics and an unambiguous target
  through a recognized extension or explicit consumer configuration, as defined under
  [=MutationStep=] above. Structural validity does not establish performability.

An [=ActivationStep=] acts on the object the user is at, so it needs nothing more. Without
`materializationStartLocator`, the steps start wherever the user is when the runner begins them.

<spec-statement>
1. Before the first step, a [=Synthetic Runner=] that performs a materialization **MUST** check that
   the user is at the object `materializationStartLocator` names, when it names one.
2. Before performing a materialization, the runner **MUST** verify the concrete source that
   `materializationSourceLocator` names, when it names one.
3. Before a [=MoveStep=] with `ujgoperability:pointAt`, the runner **MUST** check that the step's
   locator matches exactly one object. When it matches several, the runner **MUST NOT** choose one,
   and the materialization cannot be performed there.
4. After each MoveStep, the runner **MUST** check that the move happened: focus or the pointer is at
   a different object, or the view shows a different page. When the step names an object, the
   runner **MUST** also check that what the step reached matches the step's locator. With a
   keyboard, the user is at the object that has focus.
5. Before each [=ActivationStep=] that names an object, the runner **MUST** check that the user is at
   an object that matches the step's locator.
6. When a check fails, the materialization has failed, even if the transition happens afterwards.
7. The runner **MUST NOT** place focus on an object programmatically. The steps describe what the
   user does, and placing focus for them would hide a defect that the steps are meant to reveal.
8. The runner **MUST NOT** guess a detail that a step leaves out. Unspecified MutationStep semantics
   **MAY** be completed only through the recognized-extension or explicit-configuration mechanism
   defined above for [=MutationStep=]; this does not authorize filling omitted details of other
   step types. The runner does not perform a
   materialization that is not [=Performable materialization|performable=].
9. After the last step, the runner **MUST** check that the materialized transition was taken: that
   the user reached its destination. How the runner recognizes the destination is up to the runner,
   for example through an [=ObservationBinding=] for a [=Surface=] of the destination State.
   When the transition reaches a [=JourneyExit=] of a Journey entered through an
   [=InvokingTransition=], the destination is the resumed source [=State occurrence=]. For a
   [=CompositionTransition=], the runner **MUST** check that its selected target is current in the same
   destination Journey occurrence and that the source State and owning CompositeState occurrences
   remain current. For a keyboard materialization of an invocation return, the runner **MUST** then
   check that focus is inside an object that a binding for the retained source State's Surface
   recognizes.
10. After performing a materialization, the runner **MUST** verify the concrete destination that
    `materializationDestinationLocator` names, when it names one.
11. Missing or ambiguous endpoint recognition **MUST NOT** establish successful verification. The
    endpoint checks add to the step, destination, and lifecycle checks; they replace none of them.
12. The application can leave the destination through an [=ApplicationTransition=] soon after the user
    reached it. The runner **MAY** therefore recognize the destination, including its concrete
    representation, from the moment it begins the last step. When the runner did not recognize the
    destination but recognizes a later State that is reached from it without another user action, the
    destination check is inconclusive. The materialization then neither works nor has failed, and the
    runner **MUST NOT** report it as either.
13. Every activation gesture of the platform performs an ActivationStep, so choosing one is not
    filling in a detail. Performing the step with one gesture shows nothing about the others; to
    check several, the runner performs the step once with each.
14. A materialization works when every check passes, including the check that the transition was
    taken. Each materialization is its own claim: one that works shows nothing about the others,
    even those through the same modality.
15. Canonical and fallback materializations **MUST** be evaluated independently. Successful fallback
    execution **MUST NOT** replace or conceal a canonical failure.
</spec-statement>

A runner can report the result for each materialization it performs. How else tooling uses those
results is outside Operability.

Recognizing the same [=State=] after a self-transition does not establish that the intended
application mutation occurred. Verification of observable changes and effects remains separate
from Graph traversal and uses applicable existing modules or consumer-specific mechanisms. A
MutationStep adds no application-state or verification model.

### ApplicationTransition after a materialization {data-cop-concept="application-transition-after-materialization"}

A materialization ends when its own transition has been taken. When the application then takes an
[=ApplicationTransition=] out of that State, the runner has no further step to perform: the
application-driven part of the experience is realized by the application reaching the modeled
destination, not by another user action. After performing the search materialization, a runner can
recognize the results State, or the error State, through the same means it uses for any destination,
such as an [=ObservationBinding=] for a [=Surface=] of that State.

A State such as Pending can exist only briefly, yet it is the destination that the search
materialization has to reach. So that it does not miss Pending, a runner can start evaluating the
[=ObservationBinding=] for its [=Surface=] before the last step. When the runner recognizes only the
results, it cannot tell whether the user reached Pending, so the destination check is inconclusive.
When it recognizes neither Pending nor anything that follows from it, the check fails as for any other
destination. Neither Graph nor Operability defines a minimum duration for a State.

## Normative Artifacts

This module is published through the following artifacts:

- `operability.ttl`: ontology, published at `https://ujg.specs.openuji.org/ed/ns/operability`
- `operability.context.jsonld`: JSON-LD term mappings, published at `https://ujg.specs.openuji.org/ed/ns/operability.context.jsonld`
- `operability.shape.ttl`: SHACL validation rules, published at `https://ujg.specs.openuji.org/ed/ns/operability.shape`

Examples in this page compose the shared baseline context
`https://ujg.specs.openuji.org/ed/ns/context.jsonld` with the Surface, Localization, Observability,
and Operability contexts.

### Ontology {data-cop-concept="ontology"}

The normative Operability ontology is defined below and is published at
`https://ujg.specs.openuji.org/ed/ns/operability`.

:::include ./operability.ttl :::

### JSON-LD Context {data-cop-concept="jsonld-context"}

The normative Operability JSON-LD context is defined below and is published at
`https://ujg.specs.openuji.org/ed/ns/operability.context.jsonld`.

:::include ./operability.context.jsonld :::

### Validation {data-cop-concept="validation"}

The normative Operability SHACL shape is defined below and is published at
`https://ujg.specs.openuji.org/ed/ns/operability.shape`.

:::include ./operability.shape.ttl :::

The remaining module semantics beyond the structural SHACL constraints are:

1. **No Graph change:** Operability properties **MUST NOT** change Graph validity, graph traversal,
   import resolution, or core node identity.
2. **No Observability change:** Operability **MUST NOT** change how an [=ObservationBinding=]
   recognizes a [=Surface=] or what `requiredInputModalityProfiles` requires.
3. **Graceful degradation:** Consumers that do not implement Operability semantics **MAY** ignore
   Operability data, but **SHOULD** preserve recognized JSON-LD data during read-transform-write when
   possible.

## Examples

### Editing without navigation

Editing a filename leaves the modeled experience at the same State. The keyboard materialization
moves to the filename and ends with a MutationStep. Its `org.example.operability` payload
illustrates private `replaceText` semantics; neither `operation` nor `value` is an Operability
property. A consumer that recognizes that namespace can interpret it, while still applying all
materialization checks.

```ujg-example
./examples/example-07.yamlld
```

### Entering a query before activation

A MutationStep can also precede other steps of a transition to a different State. Here the user
reaches a query field, edits it, reaches Search, and activates it. Only the final activation takes
the transition to results. The mutation has no authored operation or value: the document is valid,
but execution requires explicit consumer configuration to supply sufficient semantics. That
configuration can supply input generation without requiring query values in the authored document.

```ujg-example
./examples/example-08.yamlld
```

If entering the query itself establishes a different meaningful results experience, the MutationStep
can instead be the final step of that transition. The final-mutation path below is descriptive
until a consumer supplies sufficient semantics.

```ujg-example
./examples/example-09.yamlld
```

### Consumer execution scenarios

These informative scenarios illustrate requirements beyond document and SHACL validation:

| Situation | Required interpretation |
| --- | --- |
| An authored mutation omits its operation or input | Explicit consumer configuration can complete the omissions; the runner cannot guess. |
| A private payload declares replacing text with `Report.pdf`, while configuration supplies different semantics | Configuration must not silently override or replace the declaration. |
| A locator or configuration names a field that the keyboard path has not reached | The target description does not authorize placing focus, navigating there, or skipping preceding steps. |
| A consumer knows the mutation only through a different input modality | It cannot silently substitute that modality for the declared one. |
| An unknown extension is present without sufficient consumer semantics | The payload stays opaque; its presence does not make the mutation performable. |
| The operation succeeds, but a destination check fails | The materialization fails; a successful fallback cannot conceal a canonical failure. |
| The same State is recognized after an edit | Recognition alone does not establish that the intended application value changed. |

### Mail Tabs Example

"Select Drafts" takes the user from "Home selected" to "Drafts selected". The example gives it three
materializations:

- By keyboard, the user moves focus past a button that sits before the tab list, onto the Home tab,
  past the Inbox tab, and onto the Drafts tab, and then activates it. Only two of the four moves name
  the object they reach.
- By pointer, the user points at the Drafts tab and activates it.
- By shortcut, the user performs the shortcut that the Drafts tab exposes.

The example does not name where the keyboard steps start. All three materializations are
[=Performable materialization|performable=]: every MoveStep names its kind, the step that points
names the Drafts tab, and the shortcut step names the tab that exposes the shortcut.

```ujg-example
./examples/example-03.yamlld
```

The keyboard path is the canonical materialization. The pointer and shortcut paths are fallbacks.

### Selection Follows Focus Example

In some tab lists, moving focus to a tab also selects it. A keyboard user who goes from Home to
Drafts then passes through Inbox, which is a State of its own. The Graph has two more transitions,
"Select Inbox" from Home and "Select Drafts" from Inbox, and each one gets a keyboard materialization
whose last step is a MoveStep. The second one starts at the Inbox tab.

The Home → Drafts transition keeps its pointer and shortcut paths from the previous
example, with the pointer path as its canonical materialization and the shortcut as a fallback.
It has no keyboard focus path in this tab list: a keyboard user cannot reach Drafts
from Home without passing Inbox, so those steps would pass through another State.

To turn the previous example into this one:

- remove `urn:materialization:select-drafts:keyboard` and its five steps;
- change `urn:materialization:select-drafts:pointer` from a FallbackTransitionMaterialization to
  the canonical TransitionMaterialization;
- replace the `urn:journey:mail` node with the one below, which lists the new State and Transitions;
- add the other nodes below.

```ujg-example
./examples/example-02.yamlld
```

### Carousel Example

A carousel shows one slide at a time, and a tab list lets the user pick a slide. Each slide is a
[=Collection member|member=] of a [=StateCollection=], and a member [=AdjacentTransition=] connects
neighboring slides. By keyboard, the user moves focus onto the slide tab list and then to the next
or previous tab, which shows the neighboring slide.

The Graph has one "Slide" State and one adjacency, so it does not say which slides a crossing
connects. Each materialization therefore names the slide it starts from and the slide it reaches. The
example describes the two crossings between the first two slides, "Summer sale" and "New arrivals".

```ujg-example
./examples/example-01.yamlld
```

A pointer fallback for the crossing from "Summer sale" to "New arrivals" would point at the "New
arrivals" tab with `ujgoperability:pointAt` and then activate it. Its step locator has to name that
one tab: a locator that matches every tab leaves a runner with no way to choose, so the
materialization would document the interaction without being performable. A pointer user can also
swipe: a pointer fallback with one MoveStep using `ujgoperability:nextPage` is performable.

#### Different Crossings

A third slide, "Gift cards", is reached from "New arrivals" by a button on that slide. This crossing
is meant to be taken differently: its canonical materialization activates the "See gift cards" button,
and the path through the slide tab list is a fallback. If the button does nothing, the crossing fails
its canonical materialization, even though the fallback works. Add these nodes to the previous
example; the crossing back from "Gift cards" is left undescribed.

```ujg-example
./examples/example-06.yamlld
```
