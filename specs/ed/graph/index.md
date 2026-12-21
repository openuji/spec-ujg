## Overview

The Graph module extends [[UJG Core]] with a vocabulary for describing intended user flow.

A [=Journey=] describes the states a user can encounter, the transitions between them, and the points at which the Journey can begin or end. Journeys can connect to other Journeys and can be composed into larger experiences.

Graph describes possible movement through an experience. It does not define how that movement is executed, scheduled, or presented.

This specification defines the semantics of the Graph vocabulary. Structural conformance requirements are defined by the normative Graph SHACL shapes. A conforming Graph **MUST** satisfy both.

## Terminology

- <dfn>Local vertex</dfn>: A [=State=], [=CompositeState=], or [=JourneyExit=] belonging to a [=Journey=].
- <dfn>State occurrence</dfn>: A particular encounter with a modeled [=State=] during traversal.
- <dfn>Composite scope</dfn>: The child [=Journey|Journeys=] belonging to a [=CompositeState=].
- <dfn>Co-present</dfn>: Parts of an experience that the user can perceive and interact with together within the same experience frame.
- <dfn>Collection member</dfn>: An individual part of an experience represented by a [=StateCollection=], such as a row in a list.
- <dfn>Member transition</dfn>: A transition describing movement between [=Collection member|members=] of the same [=StateCollection=].
- <dfn>Empty State</dfn>: The [=State=] or [=CompositeState=] that a [=StateCollection=] names through `emptyState` to represent the experience of the collection having no members.

---

## States

States describe the points a user can encounter within a [=Journey=].

A [=State=] describes an individual point in an experience. A [=CompositeState=] describes a point containing child Journeys. A [=StateCollection=] allows one or more state models to represent repeated parts of an experience.

```mermaid
classDiagram
  class Journey {
    states
  }
  class State {
    id
    label
    tags
    toEntryTransitions
  }
  class CompositeState {
    id
    label
    tags
    subjourneys
  }
  class StateCollection {
    id
    label
    memberState
    emptyState
    memberTransitions
  }
  class Transition
  class AdjacentTransition

  Journey --> State : states
  Journey --> CompositeState : states
  CompositeState --> Journey : subjourneys
  StateCollection --> State : memberState / emptyState
  StateCollection --> CompositeState : memberState / emptyState
  StateCollection --> Transition : memberTransitions
  StateCollection --> AdjacentTransition : memberTransitions
```

### State {data-cop-concept="state"}

A <dfn>State</dfn> represents a distinct point in an experience, such as a screen, page, dialog, or form.

A [=State=] does not contain child Journeys. Experiences containing child Journeys are represented by a [=CompositeState=].

A State is an experience model, not an inventory of application values. Producers are not required
to model each possible text, number, or formatting value as a distinct State. Application data and
its mutation remain outside Graph.

The same [=State=] **MAY** have multiple [=State occurrence|occurrences=] within an active [=Journey=]. Graph does not define their identity, number, or materialization.

A [=State=] exposes its navigation, invocation, and composition affordances through `toEntryTransitions`, as defined in [=Entry transition|Entry transitions=].

```ujg-example
./examples/example-23.yamlld
```

### CompositeState {data-cop-concept="composition"}

A <dfn>CompositeState</dfn> represents a point in a [=Journey=] composed of one or more child Journeys.

The parent Journey treats the [=CompositeState=] as a single [=Local vertex|local vertex=]. Its child Journeys retain their own states, transitions, entries, and exits.

[=CompositeState=] and [=State=] are distinct Graph classes. A CompositeState does not offer [=Entry transition|entry transitions=] itself; its current child States offer theirs.

When a [=CompositeState=] contains several child Journeys, they **MUST** be [=Co-present|co-present=]. For example, a persistent navigation header and page content may be modeled as separate Journeys within the same CompositeState.

Membership in `subjourneys` **MUST NOT** imply order, priority, dependency, synchronization, or joint completion. Progression between child Journeys can be expressed through [=CompositionTransition=].

A [=Journey=] **MAY** be reused in different [=CompositeState|CompositeStates=]. Each use has independent child Journey occurrences.

```ujg-example
./examples/example-03.yamlld
```

#### Entering a CompositeState

Entering a [=CompositeState=] enters its child Journeys according to their ordinary entry rules.

A parent [=Transition=] **MAY** select a particular child entry through `toEntry`. This selection applies only to the child Journey that owns the entry.

```ujg-example
./examples/example-02.yamlld
```

#### Leaving a CompositeState

A child Journey reaching an exit does not by itself end the [=CompositeState=].

A parent [=Transition=] referencing that exit through `fromExit` is taken when the exit is reached. Without such a Transition, the CompositeState remains current.

Leaving a [=CompositeState=] through a parent [=Transition=] or [=AdjacentTransition=] also leaves its child Journey occurrences.

Invocation suspension and cancellation follow the rules defined under [=InvokingTransition=].

```ujg-example
./examples/example-01.yamlld
```

A modal child Journey exporting separate saved and dismissed exits, with parent Transitions reacting to each outcome:

```ujg-example
./examples/example-24.yamlld
```

### StateCollection {data-cop-concept="state-collection"}

A <dfn>StateCollection</dfn> describes repeated parts of an experience that are related through shared relationships, such as list rows, feed cards, or carousel slides.

The `memberState` values describe what each [=Collection member|member=] offers. Each member is represented by exactly one of the declared member States. The `memberTransitions` describe movement between members.

A collection groups parts through shared relationships, not necessarily identical behavior. A folder listing can contain file rows and folder rows that are adjacent to one another while each offers its own Open transition.

Members behave independently. A transition taken at one member does not affect another unless an effect explicitly describes that change.

#### Member States

A collection **MAY** declare several `memberState` values, each a [=State=] or [=CompositeState=]. A collection declaring one `memberState` describes a homogeneous collection.

All member States **MUST** belong to the same [=Journey=], which owns the collection. A State **MUST NOT** be a member State of more than one collection.

The local transitions and [=Entry transition|entry transitions=] of each member State remain independent of the other member States.

#### Movement within a collection

A [=Journey=]'s [=Transition=] from a member State to itself leaves and re-enters the current member.
It can describe an action on that member, such as editing its name, without moving to another member.

A [=Member transition|member transition=] instead leaves the current member and enters another member of the same collection. The particular members involved are determined when the movement occurs.

A member transition declared for several member States names the collection itself as both `from` and `to`. It applies across all member States without enumerating each combination of source and destination type, and it **MUST NOT** be reinterpreted per member State. A collection with exactly one member State **MAY** instead name that State as both `from` and `to`.

A transition naming a collection as `from` or `to` **MUST** be declared in that collection's `memberTransitions` and **MUST NOT** be listed in a Journey's `transitions`. Any `toEntry` or `fromExit` of a shared member transition **MUST** be structurally valid for every member State, which therefore **MUST** each be a [=CompositeState=].

Membership alone **MUST NOT** imply order, adjacency, progression, synchronization, or priority.

```ujg-example
./examples/example-21.yamlld
```

#### Entering a collection

A [=JourneyEntry=] **MAY** name a [=StateCollection=] as its `state`. A [=Transition=] listed in a Journey's `transitions` **MUST NOT** name a collection as its `to`; a collection is entered as a whole only through such an entry, for example selected by an [=OutgoingTransition=] or [=InvokingTransition=].

Entering a collection as a whole establishes either:

- A concrete member, represented by one of its declared member States.
- Its [=Empty state|empty State=], when one is declared and the collection is empty.

If neither can be established, the entry remains unresolved. The collection itself never becomes an active [=State occurrence|State occurrence=].

Explicitly targeting a member State through `state` or `toEntry` **MUST NOT** silently resolve to another member State or to the empty State.

The entry's selecting transition determines whether a new occurrence is created or an existing one is retained, as for any [=JourneyEntry=]. Leaving a member State for another vertex leaves the collection. An [=InvokingTransition=] activated at a member retains that member and resumes it on completion.

#### Empty State

A collection **MAY** declare an `emptyState`: a [=State=] or [=CompositeState=] of the owning Journey that represents the experience of an empty collection.

The empty State **MUST NOT** be a member State of any collection and **MUST NOT** be the empty State of another collection. It takes part in no member transition. It **MAY** expose its own commands and transitions.

An empty State can only be established when the represented collection is empty. Unknown or unresolved contents **MUST NOT** be interpreted as emptiness.

Emptiness concerns the represented experience, not necessarily the underlying application data. An empty search result can represent an empty collection even when its source contains records.

Graph does not define how collection contents or emptiness are determined.

```ujg-example
./examples/example-22.yamlld
```

#### Composite members

When a member State is a [=CompositeState=], each member has its own child Journey occurrences.

Movement between members follows the ordinary entry and exit semantics of [=CompositeState=]. A member [=Transition=] can reference a child exit through `fromExit` and select a child entry through `toEntry`.

Members belong to a particular occurrence of the enclosing [=Journey=]. Movement between members retains that Journey occurrence and its enclosing composite occurrences.

#### Modeling repeated experiences

Producers **SHOULD** use a [=StateCollection=] when several parts of an experience are related through shared movement and the user can move between them.

Parts that share nothing but a name **SHOULD** be modeled separately.

Different destinations do not necessarily imply different behavior. For example, each search result may offer the same Open command while entering a different Journey through an [=EntrySelector=].

Graph does not define member identity, quantity, ordering, loading, or presentation.

```ujg-example
./examples/example-20.yamlld
```

---

## Transitions {data-cop-concept="transitions"}

Transitions describe possible movement through an experience.

| Class | Purpose |
| --- | --- |
| [=Transition=] | Directed movement within a [=Journey=] or [=StateCollection=]. |
| [=ApplicationTransition=] | A [=Transition=] the application takes without further user interaction. |
| [=AdjacentTransition=] | Bidirectional movement between neighboring vertices or members. |
| [=OutgoingTransition=] | Navigation through a [=JourneyEntry=]. |
| [=InvokingTransition=] | Temporary entry into a [=Journey=], retaining the source until completion. |
| [=CompositionTransition=] | Movement within another child [=Journey=] of the current composite experience. |

Transitions describe modeled movement, not individual runtime events.

```mermaid
flowchart TB
  subgraph T["Transition"]
    direction LR
    T1["State A<br/>not retained"] -->|"progress (from → to)"| T2["State B<br/>same Journey"]
  end

  subgraph AP["ApplicationTransition"]
    direction LR
    AP1["State A<br/>not retained"] -->|"application takes it (from → to)"| AP2["State B<br/>same Journey"]
  end

  subgraph A["AdjacentTransition"]
    direction LR
    A1["State A<br/>not retained"] <-->|"cross shared border (from ↔ to)"| A2["State B<br/>same frame"]
  end

  subgraph O["OutgoingTransition"]
    direction LR
    O1["Source State<br/>not retained"] -->|"navigate (toEntry)"| O2["Journey B<br/>entered via JourneyEntry"]
  end

  subgraph I["InvokingTransition"]
    direction LR
    I1["Source State occurrence<br/>retained, suspended"] -->|"invoke (toEntry)"| I2["Invoked Journey<br/>entered via JourneyEntry"]
    I2 -.->|"resume at own JourneyExit"| I1
  end

  subgraph C["CompositionTransition"]
    direction LR
    C1["Source State<br/>retained, current"] -->|"select sibling entry (toEntry)"| C2["Existing sibling Journey<br/>same CompositeState"]
  end

  I ~~~ C
  T ~~~ AP
  AP ~~~ A
  A ~~~ O
  O ~~~ I
```

### Transition {data-cop-concept="transition"}

A <dfn>Transition</dfn> describes directed movement between [=Local vertex|local vertices=] of a [=Journey=] or between [=Collection member|members=] of a [=StateCollection=].

A [=Journey=] declares its local Transitions through `transitions`. A [=StateCollection=] declares its [=Member transition|member transitions=] through `memberTransitions`.

Taking a [=Transition=] leaves its source and enters its destination. Movement in the opposite direction is not implied.

A [=Transition=] applies to occurrences of its source vertex and remains a single Graph node regardless of the number of occurrences.

When a [=Transition=] enters or leaves a [=CompositeState=], `toEntry` and `fromExit` express the child entry and exit semantics defined under [=CompositeState=].

```ujg-example
./examples/example-19.yamlld
```

#### Self-transitions

A directed [=Transition=] **MAY** reference the same [=State=] through `from` and `to`. Such a
self-transition can represent a meaningful interaction whose resulting experience is represented
by the same State.

A self-transition follows ordinary Transition lifecycle semantics: it leaves its source and enters
its destination. Re-entering the State does not imply physical navigation, a page reload, or focus
movement. In a collection, a self-transition listed in the Journey's `transitions` acts on the
current member; a [=Member transition|member transition=] instead moves between members.

| Experience | Representation |
| --- | --- |
| Editing a text field | Self-transition with a Command |
| Adjusting a quantity or slider | Self-transition with a Command |
| Changing a formatting property | Self-transition with a Command |
| Toggling an option | Self-transition with a Command when the modeled experience remains the same |
| Selecting an option from a temporary picker | Existing invocation and collection semantics |
| Changing a value that leads to a different meaningful experience | Transition between distinct States |

The following editor has several self-transitions and a mode change that reveals a different
experience. Commands identify the intentions; they do not assign values or execute mutations.

```ujg-example
./examples/example-27.yamlld
```

Intermediate interactions that are not independently meaningful **MAY** remain below Graph. When
an interaction changes the modeled topology, the appropriate existing transition semantics apply.
Graph does not define application variables, assignment or mutation operations, editing-operation
categories, input generation, parameter propagation, or business logic. These remain application
responsibilities. Existing optional-module and Document Extension contracts remain applicable.

Recognizing the same State after a self-transition does not establish that the intended application
mutation occurred. Verification of observable changes and effects is separate from Graph traversal
and uses applicable existing modules or consumer-specific mechanisms.

In this temporary picker, an [=InvokingTransition=] opens a collection of options. Choosing the
current option reaches the picker's own exit and resumes the retained source occurrence. Graph
does not define how the application applies the chosen value.

```ujg-example
./examples/example-28.yamlld
```

### ApplicationTransition {data-cop-concept="application-transition"}

An <dfn>ApplicationTransition</dfn> is a [=Transition=] that the application takes without further user interaction.

Some meaningful changes in an experience happen on their own. After a user submits a search, the experience shows a pending State. Whether the search then reaches its results or fails is up to the application, so each outcome is an [=ApplicationTransition=] out of the pending State. Other examples are a file upload completing or failing, an assistant finishing its response, a notification with an Undo action expiring, a session expiring, and a payment completing.

An [=ApplicationTransition=] follows ordinary [=Transition=] semantics. It applies to occurrences of its source vertex, leaves the source, and enters the destination, which can be a [=CompositeState=] entered according to its ordinary entry rules. Declaring it says the movement is possible. It does not say when it happens, that it happens at all, or that it is unconditional. While an invocation suspends its source, it is deferred as described under [=InvokingTransition=].

A State **MAY** offer both application-driven and user-driven transitions. An Undo notification, for example, is left either when the application expires it or when the user chooses Undo.

The application takes this movement, so it is not an intentional invocation and carries no [=Command=]. A Transition without a command is an ordinary Transition, and its missing command does not make it application-driven. An [=ApplicationTransition=] is also not the way to continue after a child Journey completes: a [=Transition=] with `fromExit` already does that, so an [=ApplicationTransition=] does not use it.

Graph does not model the application's behavior. It defines no application events, timers or delays, scheduling or background execution, progression policy, application data or business logic, and no special lifecycle for a State such as Pending. Optional modules keep their own meaning: a guard on an [=ApplicationTransition=] restricts when the application can take it, and does not make the application take it.

Search results can be a [=CompositeState=] with result controls and a result list as child Journeys, entered when the application completes the search. A Retry command leads back from the failure:

```ujg-example
./examples/example-29.yamlld
```

A notification child Journey beside the content offers Undo after a deletion. The application expires it, or the user chooses Undo, which restores the message and shows a confirmation. The application then expires the confirmation too:

```ujg-example
./examples/example-30.yamlld
```

### AdjacentTransition {data-cop-concept="adjacent-transition"}

An <dfn>AdjacentTransition</dfn> connects neighboring [=Local vertex|local vertices=] or [=Collection member|collection members=] that share a border within the same experience frame.

The user can cross that border in either direction. The `from` and `to` properties express reading order, not a restriction on movement.

Each crossing leaves one vertex or member and enters the other. The same [=AdjacentTransition=] represents both directions.

Entering a [=CompositeState=] through adjacency does not select a particular child entry.

Parts of an experience that are available together are modeled through composition rather than adjacency.

Producers **SHOULD NOT** duplicate adjacency with a [=Transition=] unless that Transition adds distinct behavior, such as a [=Command|command=], guard, effect, or child entry or exit selection. An [=ApplicationTransition=] between the same vertices is not a duplicate, because the application takes it rather than the user crossing the border.

For collections, this recommendation applies to [=Member transition|member transitions=], not to [=Journey=] Transitions that act on the current member.

```ujg-example
./examples/example-18.yamlld
```

### Entry transitions {data-cop-concept="state-scoped-entry-transitions"}

An <dfn>Entry transition</dfn> is an affordance declared in a [=State=]'s `toEntryTransitions`—an [=OutgoingTransition=], [=InvokingTransition=], or [=CompositionTransition=]—that targets a [=JourneyEntry=].

A [=State=] declares its [=Entry transition|entry transitions=] through `toEntryTransitions`. These affordances are available at occurrences of that State and **MUST NOT** be inherited by other States.

Entry transitions are separate from the local [=Transition|Transitions=] of a Journey.

Several States **MAY** reference the same entry transition. Its destination definition remains the same at every source.

Consumers **MUST NOT** reinterpret the destination based on which State declares the transition.

When the destination depends on the source State, Producers **MUST** declare separate source-specific transitions. When it depends on an occurrence of that State, an [=EntrySelector=] can be used where supported.

```mermaid
classDiagram
  class State {
    toEntryTransitions
  }
  class OutgoingTransition {
    toEntry
    entrySelector
    command
  }
  class InvokingTransition {
    toEntry
    entrySelector
    command
  }
  class CompositionTransition {
    toEntry
    command
  }
  class EntrySelector {
    candidateJourneys
  }
  class JourneyEntry
  class Journey
  class Command

  State --> OutgoingTransition : toEntryTransitions
  State --> InvokingTransition : toEntryTransitions
  State --> CompositionTransition : toEntryTransitions
  OutgoingTransition --> JourneyEntry : toEntry
  InvokingTransition --> JourneyEntry : toEntry
  CompositionTransition --> JourneyEntry : toEntry
  OutgoingTransition --> EntrySelector : entrySelector
  InvokingTransition --> EntrySelector : entrySelector
  EntrySelector --> Journey : candidateJourneys
  OutgoingTransition --> Command : command
  InvokingTransition --> Command : command
  CompositionTransition --> Command : command
```

#### OutgoingTransition {data-cop-concept="outgoing-transition"}

An <dfn>OutgoingTransition</dfn> describes navigation through a [=JourneyEntry=].

Its destination may be fixed through `toEntry` or selected through an [=EntrySelector=].

Taking the transition leaves the source [=State occurrence|occurrence=] and enters the destination Journey. It does not imply a return to the source.

An [=OutgoingTransition=] **MAY** target an entry of the source Journey. This represents explicit re-entry rather than ordinary local progression.

For example, opening an article from a search result navigates to the Article Journey without requiring the user to return to the search results.

```ujg-example
./examples/example-17.yamlld
```

Same-Journey explicit re-entry:

```ujg-example
./examples/example-16.yamlld
```

#### InvokingTransition {data-cop-concept="invoking-transition"}

An <dfn>InvokingTransition</dfn> enters a [=Journey=] while retaining the source [=State occurrence|occurrence=] so that it can resume when the invoked Journey completes.

Its destination follows the same selection model as [=OutgoingTransition=].

For example, a user can open privacy settings from an article and return to the same article occurrence after saving or dismissing the settings.

The invoked Journey **MUST** provide an exit through which the invocation can complete.

**Suspension**

During invocation, the source occurrence and its enclosing [=Composite scope|composite scope=] are retained.

The source is suspended and **MUST NOT** take local or entry transitions. Retained [=CompositeState|CompositeStates=] **MUST NOT** take parent [=Transition|Transitions=] or [=AdjacentTransition|AdjacentTransitions=] while the invocation remains active.

Other States within the retained composite scope, including sibling child Journeys, remain available.

A parent [=Transition=] triggered by a sibling child exit is deferred until the invocation completes. It is discarded if the invocation is cancelled.

An [=ApplicationTransition=] of the suspended source, or of a retained [=CompositeState=], is deferred in the same way. For example, when a search completes while a dialog invoked from the pending State is open, the results are entered after the dialog completes and the pending State resumes. If the invocation is cancelled instead, the deferred transition is discarded.

**Completion**

Reaching an exit of the invoked Journey completes the invocation and resumes the retained source occurrence directly, without selecting another [=JourneyEntry=] or taking a [=Transition=].

The reached exit identifies the outcome. Graph does not assign different continuations to different invocation outcomes.

An exit reached within a nested child Journey follows the [=CompositeState=] rules and does not itself complete the invocation.

Invoking a Journey does not make it a child Journey of a [=CompositeState=], even when that same Journey is also listed in some CompositeState's `subjourneys`; its exits never trigger `fromExit` or leave a CompositeState.

Invocations **MAY** be nested, including invocations of the same Journey.

**Cancellation**

An invocation is cancelled if either the invoked Journey or its retained source occurrence is left before completion.

Leaving the invoked Journey through an [=OutgoingTransition=] cancels the invocation, even when the destination belongs to the invoked Journey itself. Starting another invocation does not leave it.

When cancellation starts from departure from the invoked Journey, the retained source and its active composite scope **MUST** also be left. If the source belongs to another invoked Journey, cancellation propagates to that invocation.

When cancellation starts from departure from the retained source, the invoked Journey and its nested invocations **MUST** be left. The transition that caused the departure determines which surrounding occurrences remain.

Cancellation **MUST NOT** resume the retained source, and Consumers **MUST NOT** infer a return.

Cancellation is a structural term. It describes abandonment of the retained return relationship and does not imply that the user's intended operation was cancelled. An invoked Journey can complete the operation it was started for and still leave through an [=OutgoingTransition=].

When such an [=OutgoingTransition=] selects an entry of a containing Journey, that entry re-establishes the containing composite experience with fresh occurrences of its child Journeys and collections, even when the user remains on the same page. Graph defines no re-entry beyond the one the selected entry establishes, and no sibling synchronization or collection invalidation.

A sibling child Journey reaching an exit does not itself leave the source or cancel the invocation.

Graph does not define invocation identifiers or runtime association mechanisms.

```ujg-example
./examples/example-15.yamlld
```

A folder experience whose individual and bulk Move commands invoke the same destination Journey. Dismissing the destination picker through its exit resumes the retained source occurrence, while confirming leaves the invoked Journey through an [=OutgoingTransition=], which is structural cancellation, and re-enters the folder experience:

```ujg-example
./examples/example-26.yamlld
```

The application decides which files are affected, which destinations are available, and whether the move is permitted. Graph describes only the commands, States, relationships, and resulting experience topology.

Several States can share both an [=OutgoingTransition=] and an [=InvokingTransition=]:

```ujg-example
./examples/example-14.yamlld
```

#### CompositionTransition {data-cop-concept="composition-transition"}

A <dfn>CompositionTransition</dfn> describes directed movement from a [=State=] in one child Journey to an entry of another child Journey within the same [=CompositeState=].

For example, selecting a category in a persistent header can change the page content while retaining the header.

The transition belongs to the composition of the single enclosing [=CompositeState=] that contains its source State's Journey. Its source and destination Journeys are distinct direct children of that CompositeState.

The destination is a fixed [=JourneyEntry=].

The transition **MUST** be taken only when its source State is current and unsuspended and both child Journeys are active in the same CompositeState occurrence.

Taking it establishes a concrete destination vertex within the existing destination Journey occurrence. When the destination entry's `state` is a [=State=] or [=CompositeState=], that vertex becomes current. When it is a [=StateCollection=], the entry establishes a concrete member State or the empty State as described under [=StateCollection=]; the collection itself never becomes current. The destination vertex below means that established vertex.

The source State, both child Journey occurrences, and their enclosing CompositeState **MUST** be retained. The source is not suspended, and other child Journeys remain unaffected.

If the destination vertex is already current, its occurrence and nested scopes **MUST** be retained. Selecting it does not restart traversal or resume a suspended source.

Otherwise, the previous destination vertex and its nested scopes are left. Invocations whose sources are left **MUST** be cancelled according to [=InvokingTransition=] semantics.

When the destination vertex is a [=CompositeState=], its child Journeys are entered according to their ordinary entry rules.

```ujg-example
./examples/example-25.yamlld
```

#### EntrySelector {data-cop-concept="entry-selector"}

An <dfn>EntrySelector</dfn> allows an [=OutgoingTransition=] or [=InvokingTransition=] to select a [=JourneyEntry=] when the transition is taken rather than naming it in advance.

For example, an Open action offered by each member of a search results collection may lead to a different article or topic.

When `candidateJourneys` is declared, the selected entry **MUST** belong to one of those Journeys.

Without candidates, the entry may belong to any Journey, including one that becomes available only when the transition is taken.

When an [=InvokingTransition=] uses a selector, its candidate Journeys and the selected destination Journey **MUST** provide exits.

A successful selection identifies one [=JourneyEntry=]. Movement then follows the semantics of the transition referencing the selector.

If no valid entry can be selected, no movement occurs. Consumers **MUST NOT** infer traversal.

Selection does not add nodes to the authored Graph.

Producers **SHOULD** use a fixed `toEntry` when the entry is known in advance and **SHOULD** declare candidate Journeys when they are known.

Graph does not define how entries are discovered, ranked, loaded, or selected.

```ujg-example
./examples/example-13.yamlld
```

### Command {data-cop-concept="command"}

A <dfn>Command</dfn> identifies an intentional invocation independently of the transition associated with it.

For example, several [=Transition|Transitions=] may reference the same Save command.

Sharing a [=Command=] establishes a common invocation identity. It does not imply branching, transition selection, ordering, effects, or execution results.

The absence of `command` makes no claim that a transition represents an intentional invocation. An [=ApplicationTransition=] is not an intentional invocation, so it carries no command, and a Transition without a command is not thereby application-driven.

A [=Command=] does not describe a control's visual representation, input mechanism, or implementation.

Example Command node:

```ujg-example
./examples/example-12.yamlld
```

Transition associated with that Command:

```ujg-example
./examples/example-11.yamlld
```

---

## Journeys

Journeys organize states and transitions into reusable parts of an experience.

Their entries and exits provide explicit boundaries through which other parts of the Graph can connect to them.

```mermaid
classDiagram
  class Journey {
    id
    label
    defaultEntry
    entries
    states
    transitions
    exits
  }
  class JourneyEntry {
    id
    state
  }
  class JourneyExit {
    id
    label
  }
  class JourneyEntryIndex {
    id
    label
    entries
  }
  class State
  class CompositeState
  class Transition
  class AdjacentTransition

  Journey --> JourneyEntry : defaultEntry / entries
  Journey --> State : states
  Journey --> CompositeState : states
  Journey --> JourneyExit : exits
  Journey --> Transition : transitions
  Journey --> AdjacentTransition : transitions
  JourneyEntry --> State : state
  JourneyEntry --> CompositeState : state
  JourneyEntryIndex --> JourneyEntry : entries
```

### Journey {data-cop-concept="journey"}

A <dfn>Journey</dfn> describes the local flow of an experience.

Its `states` describe the points within the Journey, its `transitions` describe local movement, and its `entries` and `exits` describe its boundaries.

Together, its states and exits form its [=Local vertex|local vertices=].

Journeys contain their own experiential topology, not other Journeys that are merely reachable through navigation or invocation.

To reuse an experience, Producers reuse the [=Journey=] rather than assigning its States to several Journeys.

A [=Journey=] **SHOULD** describe actual traversal or structural progression. A catalogue of available Journeys is represented by a [=JourneyEntryIndex=] instead.

```ujg-example
./examples/example-10.yamlld
```

A single-state Journey can omit `transitions`:

```ujg-example
./examples/example-09.yamlld
```

A Journey without a general fallback can omit `defaultEntry`:

```ujg-example
./examples/example-08.yamlld
```

### Journey boundaries

Journey entries and exits allow Journeys to connect without exposing their internal structure to other Journeys.

An entry identifies where traversal begins or continues. An exit identifies an outcome that terminates the Journey.

#### JourneyEntry {data-cop-concept="journey-entry"}

A <dfn>JourneyEntry</dfn> provides an addressable point of entry into a [=Journey=].

Its `state` identifies the [=Local vertex|local vertex=] at which traversal starts or continues, or a [=StateCollection=] entered as described under [=StateCollection=]. The selecting transition determines whether a new Journey occurrence is created or an existing occurrence is retained.

A [=JourneyEntry=] is not itself a local vertex.

When no entry is explicitly selected, the Journey's `defaultEntry` is used if declared.

Otherwise, Graph leaves entry selection unresolved. A consuming context may select one of the declared entries.

Consumers **MUST NOT** infer a default from the order of `entries`.

An unresolved entry selection does not invalidate the Graph.

```ujg-example
./examples/example-07.yamlld
```

#### JourneyExit {data-cop-concept="journey-exits"}

A <dfn>JourneyExit</dfn> represents a terminal outcome of a [=Journey=], such as completion, cancellation, or dismissal.

It is reached through a local [=Transition=] and allows a parent Journey or invocation to respond to completion without referencing internal States.

A [=JourneyExit=] is not an experiential [=State=]. It does not describe submitted values, runtime observations, or analytics facts.

When an outcome includes a user-visible confirmation screen, the screen is represented as a [=State=] and the terminal outcome as a separate [=JourneyExit=].

For example:

```text
Checkout form -> Confirmation screen -> Checkout completed exit
```

Example JourneyExit node:

```ujg-example
./examples/example-06.yamlld
```

Local Transition targeting that JourneyExit:

```ujg-example
./examples/example-05.yamlld
```

### JourneyEntryIndex {data-cop-concept="journey-index"}

A <dfn>JourneyEntryIndex</dfn> catalogues known [=JourneyEntry|JourneyEntries=], such as the entry points of pages, product areas, or documented flows.

The indexed entries remain owned by their declaring Journeys.

An index does not describe traversal. Consumers **MUST NOT** infer order, reachability, progression, or parent continuation from index membership.

Use a [=Journey=] when describing movement and a [=JourneyEntryIndex=] when describing available entry points.

```ujg-example
./examples/example-04.yamlld
```

---

## Graph Integrity and Resolution {data-cop-concept="graph-integrity"}

Authored Graph references **MUST** resolve within the applicable document and import scope according to the resolution rules of [[UJG Core]] and the structural constraints of Graph.

A destination selected through an [=EntrySelector=] is not an authored reference. It may become available outside the authored scope when the transition is taken.

Such a selection **MUST** resolve to a valid [=JourneyEntry=] and satisfy the destination requirements of the selecting transition.

Failure to resolve a selected entry prevents traversal but does not invalidate the authored Graph.

Structural integrity requirements are defined by the normative SHACL shapes.

---

## Normative Artifacts

The following artifacts form the machine-readable definition of this module.

### Ontology {data-cop-concept="ontology"}

The Graph ontology defines its vocabulary, classes, properties, and formal relationships.

Artifact: `graph.ttl` (`https://ujg.specs.openuji.org/ed/ns/graph`)

:::include ./graph.ttl :::

### JSON-LD Context {data-cop-concept="jsonld-context"}

The Graph JSON-LD context defines the mappings between compact vocabulary terms and their IRIs.

Artifact: `graph.context.jsonld` (`https://ujg.specs.openuji.org/ed/ns/graph.context.jsonld`)

Examples use compact JSON-LD or YAML-LD. Complete documents may use the aggregate UJG context (`https://ujg.specs.openuji.org/ed/ns/context.jsonld`).

:::include ./graph.context.jsonld :::

### Validation {data-cop-concept="validation"}

The Graph SHACL shapes define structural conformance requirements for Graph documents.

Artifact: `graph.shape.ttl` (`https://ujg.specs.openuji.org/ed/ns/graph.shape`)

The SHACL shapes are the authoritative definition of structural validation. Semantic conformance additionally requires satisfying the normative prose of this specification.

:::include ./graph.shape.ttl :::
