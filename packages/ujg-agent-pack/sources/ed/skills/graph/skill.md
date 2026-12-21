# UJG ED Graph Modeling Skill

Use this skill when the task is specifically about Graph vocabulary in YAML-LD or JSON-LD for the active UJG Editor's Draft.

## Source of truth

Use the active Editor's Draft Graph module:

`https://ujg.specs.openuji.org/ed/graph`

Treat `/ed` as moving. Do not silently mix dated snapshots with current ED.

## Scope

Focus on intended topology:

- `JourneyEntryIndex`
- `Journey`
- `JourneyEntry`
- `State`
- `CompositeState`
- `Transition`
- `ApplicationTransition`
- `CompositionTransition`
- `AdjacentTransition`
- `Command`
- `JourneyExit`
- `OutgoingTransition`
- `InvokingTransition`
- `StateCollection`
- `EntrySelector`

Keep runtime observations, selectors, typed values, timestamps, payloads, and analytics outside Graph.

## Modeling rules

Prefer the shallowest valid graph.

Use `JourneyEntryIndex` for catalogues, product-surface indexes, documentation indexes, or collections of known `JourneyEntry` contracts. Do not use it as a traversable journey.

Use `Journey` only for local traversable topology. A journey must have an IRI `id`, at least one `entries` value, and at least one `states` value. It may have at most one `defaultEntry`. Its local vertices are `states` union `exits`.

Do not infer a default entry from `entries` ordering. If no entry is explicitly selected and no `defaultEntry` exists, entry selection remains unresolved by Graph and must be resolved externally by materialization or execution context. Graph does not define predicates, application-state expressions, domain-state mappings, or evaluation rules for contextual entry resolution.

Use `JourneyEntry` for explicit journey entry contracts. Selecting an entry starts or continues a Journey occurrence according to the selecting transition. Each entry must have exactly one `state` that points to a `State` or `CompositeState` in the same journey's `states`. A `JourneyEntry` is not a transition endpoint.

Use ordinary `State` and local `Transition` for stable conditions on the same page, route, surface, modal, panel, or screen.

Use `Command` only for stable semantic identity of an intentional invocation in the modeled
experience. A `Command` is not a transition endpoint, does not replace `Transition`,
`CompositionTransition`, `OutgoingTransition`, or `InvokingTransition`, and does not define source state, destination state, branching, condition
resolution, effect execution, visual representation, runtime execution, or execution results.

Use `CompositeState` to nest journeys: a step of a parent journey that is itself a journey, with its
own steps, entries, and exits. `subjourneys` is a set of child `Journey` IRIs and must contain at
least one value. Do not use the legacy singular child-journey field in ED YAML-LD or JSON-LD.

`CompositeState` is a local vertex but not a `State`, and must not be typed as one. It needs an IRI
`id` and exactly one `label`, and it never declares `states` or `toEntryTransitions`. It can be
listed in `states`, be a `Transition` or `AdjacentTransition` endpoint, and be a
`JourneyEntry.state` target. While it
is current, the user is at the current `State` of each child journey, and those States offer the
entry transitions.

When a `CompositeState` nests several child journeys, they must be co-present. The user can
perceive and act on each at the same time in the same experience frame (a viewport, window, screen,
or dialog session). Each child retains its own local topology. Progression in one may be associated
with progression in another, and composition alone implies none. Declare explicit sibling
progression with `CompositionTransition`. A `CompositeState` may have a single child journey, and several composites may reference the same Journey, so shared
topology and the entry transitions its States list can be declared once and reused, for example a
sticky header beside page content, or a site-wide footer Journey referenced by a one-child footer
composite on each page. A State and a CompositeState belong to exactly one Journey; reuse happens
through Journeys.

Use `CompositionTransition` when a current, unsuspended State in one direct child Journey selects
a fixed entry in another active direct child Journey of the enclosing CompositeState occurrence.
List it in `toEntryTransitions` of the source State, and give it an IRI, exactly one `toEntry`, and
optional `label` and `command`. The source State's Journey must appear in `subjourneys` of
exactly one CompositeState, and `toEntry` must belong to a distinct direct child Journey of that
CompositeState. Keep `toEntry` as an IRI reference and embed unshared definitions under the source
State's `toEntryTransitions`.

Taking it retains the source State, enclosing composite, and both direct child Journey occurrences.
A different destination vertex replaces the current destination vertex. Selecting an already-current
target retains its occurrence and nested scopes. Replacing a vertex cancels any invocation started
from it or its nested scopes, retaining the direct child Journeys and enclosing composite even when an
enclosing Journey was itself invoked. A target CompositeState can initialize nested child
Journeys through ordinary entry rules. Never put `from`, `to`, `fromExit`, `entrySelector`, or
`toEntryTransitions` on it, or list it in Journey `transitions` or collection `memberTransitions`.
Each transition selects one sibling target. A shared Command supplies no fan-out, ordering, or
atomicity. Consult Conditions and Effect when attaching guards or effects.

`subjourneys` order does not define traversal order, priority, causality, scheduling,
synchronization, fork/join, all-children-complete behavior, or hidden graph edges.

On a parent `Transition` into a `CompositeState`, use `toEntry` only to select a specific child
`JourneyEntry`. The entry must belong to exactly one child journey referenced by that composite's
`subjourneys`; in this use `toEntry` remains a singular boundary refinement, not an endpoint or
a set of entries. Otherwise child entry selection uses the relevant child journey's
`defaultEntry` when one exists, or remains unresolved by Graph and must be resolved externally by
materialization or execution context. Do not infer a child entry from `entries` ordering or
`subjourneys` ordering.

Use `JourneyExit` for a terminal outcome that a Journey exports to an enclosing composite or to an
invoker. A parent reaction is optional: an exit that no parent reacts to is valid. Use `fromExit`
only where a parent reacts to a specific outcome. Model the outcome as a direct terminal
`JourneyExit`, not as a pseudo-state.

To model a modal dismissal such as Escape, use a local Transition from each State where dismissal
is available to a JourneyExit. A parent Transition with `fromExit` can react when the modal is a
child Journey of a CompositeState. Graph does not encode the concrete key.

A child `JourneyExit` does not leave the containing `CompositeState` occurrence by itself. The
composite stays current, and sibling child journeys stay in scope, until the occurrence is left,
normally by a parent `Transition` whose `fromExit` is that exit. Reaching the exit takes that
Transition, and it is never taken before the exit is reached. With no such Transition the child is
simply complete, so a consent or banner journey can end while the page journey beside it continues.
A child exit does not complete sibling child journeys, synchronize them, or imply collective
composite completion. An occurrence of the same Journey entered through an `InvokingTransition` is
not a composite child; its exits complete the invocation.

The `fromExit` value must belong to exactly one child journey referenced by the source
composite's `subjourneys` and remains singular.

Use `Transition` between local vertices. `from` must be in the enclosing journey's `states`; `to` must be in the enclosing journey's `states` or `exits`. Never use `JourneyExit` as `from`.
`from` and `to` may name the same State for a meaningful edit, value adjustment, formatting change,
toggle, or action on the current member. A self-transition follows ordinary source-departure and
destination-entry lifecycle semantics without implying physical navigation, reload, or focus
movement. Application values, mutation operations, input generation, parameter propagation, and
business logic remain outside Graph; preserve existing optional-module contracts. Do not enumerate
values as States. Intermediate interactions that are not independently meaningful may remain below
Graph. A local self-transition stays on the current collection member; a member transition moves
between members. Recognizing the same State does not verify the intended application mutation.
Keep ordinary Transition and AdjacentTransition endpoints within their owning Journey. Use a
`CompositionTransition` (listed in the source State's `toEntryTransitions`) for explicit progression between direct sibling Journeys within the enclosing `CompositeState`. Parent transitions may enter a `CompositeState` or continue after a matching child
exit, but they must not target child states directly.
Use `command` only when the transition is associated with invoking a stable `Command`. Multiple
transitions may share one `command`; that shared command identity does not define branching,
selection, ordering, or resolution semantics.

When a transition's `from` references a `State` with multiple concrete occurrences, traverse the one
stable transition from a concrete occurrence of that state. Do not add transition properties such as
`perInstance`, `perSourceInstance`, `perTargetInstance`, or `repeatableTransition`.

Use `StateCollection` when one `State` or `CompositeState` stands for many similar parts that the
user moves between, such as rows, cards, or slides. Every member offers what the member State offers.
Do not declare one State per part. `memberState` names one or more States or CompositeStates, the member States, each of which must be in the same
Journey's `states`; a member State has at most one collection, declared in the same source document. Several member
States (for example file rows and folder rows) describe parts that are related but behave differently, and each
member is represented by exactly one of them. An optional `emptyState` names a State or CompositeState of that Journey, not
a member State and not the empty State of another collection, that represents the empty collection; never use it for
unknown contents.
`memberTransitions` lists one or more member transitions that move from one member to another:
an `AdjacentTransition` for crossing the border to a neighboring member, or a `Transition`, typically
with `command`, for a move such as "Next item". Each member transition has the collection itself as both `from` and `to` (a collection with exactly one member State may
use that State instead), is listed only by the collection, and is never in a Journey's
`transitions`. Like any Transition, it leaves the member it starts from and enters another
member; the user moves between members only this way. The Graph
never names either member; the particular members are determined when movement occurs. A self-loop
Transition on the member State in `transitions` leaves and re-enters the member where it is taken. Taking a Transition from the member State to another vertex leaves the collection. When each
part has its own steps, use a CompositeState member State: each member then has
its own child Journey occurrences, and a member Transition may use `toEntry` or `fromExit` of
those child Journeys. Do not encode order, item keys, data, or presentation in the collection. Enter a collection as a whole with a
`JourneyEntry` whose `state` is the collection; a Journey `Transition` must never name a collection as `from` or `to`.
Self-check: use a collection only when its parts are related through shared movement and each part is
described by one of its member States or CompositeStates; a part that shares nothing with the others but
a name is its own State or Journey. A part that differs only in which entry
one of its entry transitions enters is still a member; give that transition an `EntrySelector`.

Use `ApplicationTransition` for a local, directed movement that the application takes without further
user interaction, such as a pending search becoming results or an error, an upload completing or
failing, an assistant finishing its response, an Undo notification expiring, a session expiring, or a
payment completing. It is a `Transition`: declare `type: ApplicationTransition` alone, give it `from`
and `to`, and list it in the journey's `transitions` or a collection's `memberTransitions`, never in
`toEntryTransitions`. Its `to` can be a `CompositeState`, which is entered through its ordinary entry
rules. It never declares `command`, because the application takes it and it is not an intentional
invocation, and it never declares `fromExit`; continue after a child exit with a `Transition` that
declares `fromExit`. A `Transition` without a `command` is not an ApplicationTransition for that
reason, so declare the type explicitly. A State may offer both application-driven and user-driven
transitions. Declaring one does not say that the movement happens, when it happens, or that it is
unconditional; the application owns that behavior. Model Pending as an ordinary `State` with an
ApplicationTransition to each possible outcome, and do not invent a temporary-State type, timer or delay
properties, application events, or scheduling. A guard or effect from an optional module attaches as on
any `Transition`; a guard restricts when the application can take it and does not make it happen.
Self-check: use an ApplicationTransition only when no user action takes the movement; a movement the
user performs, even without a stable command, stays a `Transition`.

Use `AdjacentTransition` between two local vertices of the same journey that sit next to each other
in one experience frame and share a border. One AdjacentTransition describes crossing that border in
both directions. Name the vertex before the border `from` and the vertex after it `to`, in reading
order, and list it in the journey's `transitions`. Both endpoints must be a `State` or
`CompositeState` in that journey's `states`, never a `JourneyExit`, and they must differ. The one
exception is a member AdjacentTransition between neighboring members of a `StateCollection`: the
collection lists it in `memberTransitions`, and both endpoints are the collection (or its only member State). It never
declares `command`, `toEntry`, `fromExit`, `condition`, or `effect`. Model a movement
that has its own command, guard, effect, or child-entry selection as a separate `Transition`, even
between the same vertices; do not add a plain `Transition` that repeats one direction of the
adjacency. An `ApplicationTransition` between the same vertices is not such a repeat. Adjacent vertices are not co-present: only one of them is current at a time.
Self-check: use an AdjacentTransition only when both vertices belong to one frame, share a border,
and the user can move between them in either direction without a command, guard, or effect.

Use `OutgoingTransition` for ordinary navigation affordances. Every `OutgoingTransition` declares
exactly one destination: `toEntry` to a `JourneyEntry` owned by exactly one Journey, or
`entrySelector` when the entry is selected each time it is taken (see below). Resolve a fixed
destination as `toEntry -> JourneyEntry.state`; never put `to` on an OutgoingTransition or
reference a destination State directly. The entry may belong to the source Journey, including when
it points to the same State; that is explicit Journey re-entry rather than an implicit current-state
target. Several States may list the same OutgoingTransition; it keeps the same destination, its
fixed `toEntry` or its `EntrySelector`, at every one of them. Never reinterpret that target
relative to the source. Share a transition only when the
fixed destination entry is correct from each State; when the destination must preserve one of
several active States, define a separate OutgoingTransition and matching JourneyEntry for each State.
Use `command` on an `OutgoingTransition` only when the outgoing affordance has stable intentional
invocation identity.

Use `entrySelector` instead of `toEntry` when the entry an `OutgoingTransition` or
`InvokingTransition` enters differs between occurrences of the State that lists it, for example
between the members of a `StateCollection` whose rows open different pages. The transition
references an `EntrySelector`; the Graph never names the selected entry, which is known only when the
transition is taken. Decide by where the destination varies:

- the same entry at every occurrence, with only the shown content differing: `toEntry`;
- a different entry depending on which State lists the affordance: separate source-specific entry
  transitions, never a selector;
- a different entry between occurrences of the same State: `entrySelector`.
  List the possible destination Journeys in the selector's `candidateJourneys` whenever they are
  known; it is optional, and without it any Journey's entry may be selected. With candidates, the
  selected entry must belong to one of those Journeys. Candidates belong to the selector: when an `InvokingTransition`
  references it, every candidate Journey must declare `exits`, and a selected entry whose Journey
  has no exits cannot be invoked. A selection that resolves to no `JourneyEntry` enters nothing; never
  treat an arbitrary address as an entry. The selector adds no States, Transitions, or entries, carries
  no `command` (put it on the transition), and does not encode how candidates are listed, ranked,
  or loaded. A locale switch with `targetLocale` always uses `toEntry`.
  Self-check: use a selector only when the destination entry differs between occurrences of the same
  State; if every occurrence enters the same entry, keep `toEntry`.

`OutgoingTransition`, `InvokingTransition`, and `CompositionTransition` are all listed in
`State.toEntryTransitions`. Only a State lists them; none of these classes declare `from`, `fromExit`,
or `toEntryTransitions`. A CompositeState and a Journey never declare them, and an entry transition is
never inherited by nested States. A State or CompositeState must not be listed in the `states` of more than one
Journey. To reuse topology, reuse the Journey: reference it from several CompositeStates'
`subjourneys` or enter it through an `OutgoingTransition` or `InvokingTransition`.

Use `InvokingTransition` instead of `OutgoingTransition` when the affordance opens another Journey
and the user returns to the same source State when that Journey exits, such as a settings dialog
opened from a page. It has the same shape as an OutgoingTransition: exactly one destination,
`toEntry` or `entrySelector`, optional `command`, no `to`, never in `transitions`, and
it attaches through the same `toEntryTransitions` on a State. One State may list both classes.
The Journey that owns its destination entry must declare at least one `exits` value. Reaching any
of that Journey's own exits resumes the source State. While the invocation runs, the source is
suspended: nothing listed on it is offered through it, so those entry transitions are not available
inside the invoked Journey unless that Journey's own States list them. An ApplicationTransition of the
suspended source, or of a retained CompositeState, is deferred until the invocation completes and
discarded if it is cancelled. Leaving
it any other way cancels the invocation without a return, and that includes any OutgoingTransition
taken inside it, even one that re-enters the same Journey. Cancellation caused by that departure
leaves the retained source as well, and cancels any enclosing invocation in turn. If the source is
left first, cancel its invocation and any invocation nested inside it. The transition that leaves
the source determines which enclosing occurrences are retained. A CompositionTransition replacing
that source retains its enclosing composite and direct child Journeys. A sibling child Journey reaching
an exit does not leave the source. So a link inside
an invoked Journey never returns to the source; if the user must come back after following it,
model a separate InvokingTransition for that link.

Never add the invoked Journey to `subjourneys` to express the invocation. The same Journey may be
a composite child for a separate reason, such as a consent CompositeState that opens the same
settings; invoked occurrences are still not its children. Never model the return as a Transition or
OutgoingTransition back to the source, and never type one node as both classes. Do not list an
InvokingTransition on States of the Journey it invokes unless nested self-invocation is intended.

## YAML-LD nesting and reference rules

Default new models to nested YAML-LD using canonical `id` and `type` authoring terms. Preserve existing serialization and layout unless conversion is requested or necessary. For new nested models:

- Embed locally defined `entries`, `states`, `transitions`, and `exits` directly under their owning `Journey`, unshared `toEntryTransitions` (including local `CompositionTransition` nodes) under their owning `State`, `memberTransitions` under `StateCollection`, and an unshared `command` under its `Transition`, `CompositionTransition`, `OutgoingTransition`, or `InvokingTransition`.
- Keep connection endpoints (`from`, `to`, `state`, `defaultEntry`, `toEntry`, `fromExit`, `memberState`, `candidateJourneys`) and shared resources (reused child `Journey` nodes in `subjourneys`, shared `Command` or `EntrySelector` nodes, and shared `OutgoingTransition` / `InvokingTransition` nodes) as IRI references.
- Quote fragment IRIs (for example `"#cart"`) so `#` is not treated as a YAML comment.

## Cross-skill awareness

When Graph modeling touches surface structure, design-system binding, localization metadata, runtime observations, or implementation extensions, consult the generated related-skills reference before continuing.

## Current ED authoring and source scope

Use the current canonical property names and matching vocabulary IRIs. Retired terms are not
aliases. Prefer nested YAML-LD as the primary format; accept flat or nested YAML-LD and JSON-LD under the same module
semantics. Do not change instance identity when changing serialization or filenames.

Resolve imports against each source location independently of `@base`; ordinary node identities
and references follow standard JSON-LD base rules. Unknown JSON payloads remain opaque.

Consult `references/authoring-terms.json` for canonical mappings and
`references/specs/authoring/index.md` with its accompanying YAML fixtures for the complete style.
