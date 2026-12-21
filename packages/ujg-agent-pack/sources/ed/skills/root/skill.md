# UJG ED Base Modeling Skill

Use this skill to generate, review, correct, or reason about Editor's Draft UJG YAML-LD or JSON-LD across the
base module family: Core, Graph, and Surface.

Do not generate vocabulary outside these three modules. When a task requires another published
vocabulary, use the skill dedicated to that vocabulary instead of expanding this root skill.

## Source of truth

Use the active Editor's Draft unless the user explicitly requests a dated snapshot:

`https://ujg.specs.openuji.org/ed`

Treat `/ed` as moving. Do not mix it silently with dated snapshots.

## Module selection

Select only the base modules needed by the document:

- Core provides the document container, imports, addressable nodes, and opaque extensions.
- Graph defines intended journeys, entries, states, transitions, commands, exits, outgoing
  navigation, and indexes.
- Surface connects supported Graph nodes to human-facing surfaces and concrete surface instances.

Core is always required. Add Graph for intended topology and Surface for materialized
interfaces. Include only the contexts for the selected modules.

## Core document rules

Use `UJGDocument` as the document container. Give every addressable resource an explicit IRI using the canonical `id` and `type` authoring terms. In YAML-LD, always quote fragment IRIs (for example `"#cart"`) because an unquoted `#` begins a YAML comment. Scalar YAML anchors (`id: &cart "#cart"`, `from: *cart`) may be used to reduce repeated IRI strings within a document, while the explicit IRI remains the node identity.

Put root and standalone definitions in `nodes`, and embed locally defined components in node-valued module relationships (`entries`, `states`, `transitions`, `toEntryTransitions`, `exits`, local `subjourneys`, local `command`). Keep connection endpoints and cross-node links (`from`, `to`, `state`, `toEntry`, `fromExit`, shared `entrySelector` and child Journeys, `graphNode`, and `surface`) as IRI references. Use `imports` only for referenced UJG documents.

Core `extensions` are opaque payloads. Do not place interoperable Graph or Surface semantics in them.

Discover local root and embedded definitions recursively. References do not create local membership;
derived `members` are validation data and must never be authored. Nesting does not add implicit
ownership, traversal, inheritance, or runtime order.

## Graph modeling

Prefer the shallowest valid graph. Use ordinary `State` and local `Transition` for stable conditions
and progression inside one Journey. Add `CompositeState` and child Journeys only when nesting
preserves meaning that a flat Journey would lose.

### Journeys and entries

Use `JourneyEntryIndex` only as a discovery catalogue. It is not traversable and does not define
order or reachability.

Every `Journey` has an IRI, at least one `entries` value, and at least one `states` value. A
present `defaultEntry` must be one of that Journey's entries. Never infer a default from array
order.

Every `JourneyEntry` has exactly one `state` to a `State` or `CompositeState` in its unique owner
Journey's `states`. The selecting transition determines whether the entry starts or continues a Journey occurrence.
A JourneyEntry is an entry contract, not a local transition vertex.

### States, composition, and exits

Use `State` for a stable observable condition.

Application values are not Graph States. A local Transition may leave and re-enter the same State
for a meaningful edit, adjustment, formatting change, toggle, or current-member action. This follows
ordinary Transition lifecycle rules without implying navigation, reload, or focus movement. Do not
enumerate application values as States or require every intermediate interaction to be modeled.
Use the Operability skill when describing the steps of an interaction; a MutationStep can also be
part of a transition to a different State. Recognition of the same State does not prove a mutation.

Use `CompositeState` to nest Journeys: a step of the parent Journey that is itself a Journey,
exposed through `subjourneys`.
Child states stay in their child Journey and never appear in the parent's `states`.

When a `CompositeState` nests several child Journeys, they must be co-present in one experience
frame (a viewport, window, screen, or dialog session). Each retains its own local topology.
Progression in one may be associated with progression in another. Composition alone implies no
such progression. Declare explicit sibling progression with CompositionTransitions. A CompositeState may have a single child Journey, and a Journey may be a
child of many CompositeStates, so shared topology, such as a sticky header or a site-wide footer
Journey, can be declared once and reused. A State and a CompositeState belong to exactly one
Journey.

The order of `subjourneys` does not imply traversal, priority, scheduling, synchronization, or
completion order. Reaching an exit in one child Journey does not complete sibling Journeys.

Use `JourneyExit` for a terminal outcome that a Journey exports to an enclosing composite or to an
invoker. A parent reaction is optional; an exit no parent reacts to is valid, and a child exit does
not leave its CompositeState by itself. A child reaches its exit through a local Transition.
A parent continuation from the corresponding CompositeState uses one `fromExit`
owned by exactly one referenced child Journey.

### Sibling progression

Use `CompositionTransition` with fixed `toEntry` (listed in `toEntryTransitions` on the source `State`)
when a current, unsuspended State selects an entry in another active direct child Journey of the
enclosing composite occurrence. The source State's Journey must appear in `subjourneys` of exactly
one CompositeState, and `toEntry` must belong to a distinct direct child Journey of that
CompositeState. Its optional `label` and `command` describe that connection. It retains the source
State, enclosing composite, and both direct child Journey occurrences. A different target replaces
the destination's current local vertex and cancels invocations started from that vertex or its
nested scopes. This retains the direct child Journeys and enclosing composite even when an
enclosing Journey was itself invoked. An already-current target retains its State occurrence and
nested scopes. Entering a different target CompositeState initializes its children through ordinary
entry rules. Keep `toEntry` as a reference and embed local composition transitions under their source
State's `toEntryTransitions`.

Never put `from`, `to`, `fromExit`, `entrySelector`, or `toEntryTransitions` on it. Each transition
selects one target. Sharing a Command supplies no fan-out, ordering, or atomicity.

### Local transitions and commands

Use `Transition` for local progression. Its `from` must be in the owner Journey's `states`; its
`to` must be in that Journey's `states` or `exits`. Never use a JourneyEntry or JourneyExit as
`from`.

Use `ApplicationTransition`, a `Transition` the application takes without further user interaction
(such as pending search becoming results or an error), for movement no user action takes. Declare
`type: ApplicationTransition` alone, list it in `transitions` like a Transition, and never give it
`command` or `fromExit`. A Transition without a command is not application-driven for that reason.
The application owns when and whether it happens; add no timers, events, or temporary-State types.

Use `AdjacentTransition` when two States or CompositeStates of the same Journey sit next to each
other in one experience frame and share a border. It is listed in `transitions` and describes
movement across the border in both directions, with `from` before the border and `to` after it in
reading order. It never declares `command`, `toEntry`, `fromExit`, `condition`, or
`effect`, and never targets a JourneyExit. A movement between the same vertices that has its own
command, guard, effect, or child-entry selection stays a separate Transition.

Use `StateCollection` when one or more States or CompositeStates, named by `memberState`, define several
distinct parts that the user moves between, such as list rows or cards. List the moves between members in `memberTransitions`: an AdjacentTransition for
crossing to a neighboring member, or a Transition, typically with `command`, for a move such as
"Next item". These member transitions have the collection itself (or its only member State) as both `from` and `to` and are never
in `transitions`; this is the only case where an AdjacentTransition's `from` and `to` are equal. An optional
`emptyState` represents an empty collection, and a collection is entered as a whole only through a `JourneyEntry`.
Like any Transition, a member transition leaves the member it starts from and enters another; the
Graph never names either member. A self-loop Transition in `transitions` leaves and re-enters the
member where it is taken. Declare at most
one collection per member State, with its member States and empty State in the same source document, and never one State per part. Parts that
differ only in which entry one of their entry transitions enters are still members; that transition
uses an `EntrySelector`.

On a parent Transition whose `to` is a CompositeState, `toEntry` may select one JourneyEntry
owned by exactly one referenced child Journey. Otherwise child entry selection uses that child
Journey's `defaultEntry` when present or remains unresolved.

Use `Command` only as stable semantic identity for an intentional invocation. A Command does not
define source, destination, branching, rendering, runtime occurrence, or results. A Transition,
CompositionTransition, OutgoingTransition, or InvokingTransition may use `command` when that stable invocation identity
is needed.

### Outgoing navigation and invocation

Use `OutgoingTransition` for a navigational affordance that leaves local progression and enters a
Journey through an entry. Every OutgoingTransition declares exactly one destination: a fixed
`toEntry` to a JourneyEntry owned by exactly one Journey, or an `entrySelector` (below).
Resolve a fixed destination as:

```text
OutgoingTransition.toEntry -> JourneyEntry.state
```

Never put `to` on an OutgoingTransition or reference its destination State directly. The entry may
belong to the source Journey, including same-State re-entry.

An OutgoingTransition has no `from` or `fromExit`. Its effective source is each State that lists
it in `toEntryTransitions`. Only a State declares entry transitions; Journeys and CompositeStates
do not, and nested States do not inherit them.

A shared transition keeps the same destination at every State that lists it. Share one only
when the same destination entry is correct everywhere. When the intended destination varies by
source, define source-specific OutgoingTransitions and entries.

When the entry differs between occurrences of the same State, for example between the members of a
`StateCollection`, reference an `EntrySelector` with `entrySelector` instead of `toEntry`.
The Graph never names the selected entry; it is known only when the transition is taken. Keep
`toEntry` when every occurrence enters the same entry and only the shown content differs. List
the possible Journeys in the selector's optional `candidateJourneys` whenever they are known. A
selection that resolves to no JourneyEntry enters nothing. A locale switch always uses `toEntry`.

Do not place OutgoingTransitions in `transitions`, list them on JourneyExit nodes, or use them
for ordinary internal progression.

When the user should return to the same source State after another Journey exits, use
`InvokingTransition` instead of OutgoingTransition. It attaches the same way and has the same
destination rules; the invoked Journey must declare at least one exit, and so must every candidate
Journey of its `EntrySelector`. While the invoked Journey
runs, the source is suspended and offers none of its entry transitions, and its ApplicationTransitions
are deferred until the invocation completes. See the Graph modeling skill for completion and
cancellation rules.

## Surface modeling

Use `Surface` for a human-facing materialization of exactly one Graph `State`, `CompositeState`, or
`Command` through `graphNode`. Do not point `graphNode` at Transition, ApplicationTransition,
AdjacentTransition, CompositionTransition, OutgoingTransition, or InvokingTransition.

Use `SurfaceInstance` for one concrete occurrence of a Surface. Each SurfaceInstance has exactly
one `surface` and derives Graph meaning through:

```text
SurfaceInstance.surface -> Surface.graphNode
```

Use `Touchpoint.journeys` to associate a system or channel boundary with coherent Journey
boundaries. Use `Persona.touchpoints` to associate a human perspective with Touchpoints. Neither
relationship creates Graph edges, traversal, runtime actors, or state inheritance.

## Separation rules

Graph defines intended topology. Surface materializes Graph meaning.

Do not let one layer silently repair another:

- Surface attachment does not change Journey ownership or traversal.
- Screenshots and observed page order are evidence, not topology by themselves.

## Decision procedure

1. Confirm the requested specification target.
2. Select only the required base modules and contexts.
3. Separate intended Graph structure from Surface materialization.
4. Model the shallowest Journey topology that preserves the intended behavior.
5. Keep Transition endpoints local and route outgoing navigation through JourneyEntry contracts.
6. Add Surface and SurfaceInstance resources only for addressable materializations and occurrences.
7. Remove invented fields and vocabulary outside this skill's base-module scope.

## Output workflow

When producing a UJG model:

1. State which base modules are used.
2. Default new models to current Editor's Draft nested YAML-LD. Preserve existing serialization and layout unless conversion is requested or necessary.
3. Provide a short self-audit.
4. State uncertainty rather than inventing structure.

Before returning, check:

- Contexts match the modules actually used; every local root or embedded definition has an explicit IRI.
- Journey entries and states have unique, valid ownership.
- Transition endpoints remain local.
- Every ApplicationTransition declares neither `command` nor `fromExit`.
- Parent-to-child entry and exit references preserve CompositeState boundaries.
- Each CompositeState nests a Journey step; multiple child Journeys are co-present and retain
  their local topology. Explicit sibling connections belong to that composite.
- Every OutgoingTransition has exactly one destination, a valid `toEntry` or an
  `entrySelector`; none has `to`.
- Outgoing navigation shared by several States uses a destination entry valid from each of them.
- Surface references only State, CompositeState, or Command.
- No unsupported field or vocabulary has been invented.

## Simplification and uncertainty

Before finalizing, ask whether a CompositeState can be a State, a child Journey can be folded into
its parent, an exit can be a local Transition, or an observed sequence is being mistaken for intended
topology.

If a flatter model preserves the same meaning, use it. Reusing a shared Journey is a valid reason to
keep a CompositeState whose child Journeys retain their own local topology, including explicit
connections owned by that composite. If evidence is incomplete, identify what is
known, what is inferred, and what remains unresolved.

## Current ED authoring and source scope

Use the current canonical property names and matching vocabulary IRIs. Retired terms are not
aliases. Prefer nested YAML-LD as the primary format; accept flat or nested YAML-LD and JSON-LD under the same module
semantics. Do not change instance identity when changing serialization or filenames.

Resolve imports against each source location independently of `@base`; ordinary node identities
and references follow standard JSON-LD base rules. Unknown JSON payloads remain opaque.

Consult `references/authoring-terms.json` for canonical mappings and
`references/specs/authoring/index.md` with its accompanying YAML fixtures for the complete style.

## Nested authoring example

```yaml
'@context':
  - https://ujg.specs.openuji.org/ed/ns/core.context.jsonld
  - https://ujg.specs.openuji.org/ed/ns/graph.context.jsonld
  - '@base': https://example.com/flows/checkout
id: ''
type: UJGDocument
nodes:
  - id: '#checkout'
    type: Journey
    label: Checkout
    entries:
      - id: '#start'
        type: JourneyEntry
        state: '#cart'
    defaultEntry: '#start'
    states:
      - id: '#cart'
        type: State
        label: Shopping cart
      - id: '#payment'
        type: State
        label: Payment
    transitions:
      - id: '#continue'
        type: Transition
        from: '#cart'
        to: '#payment'
```
