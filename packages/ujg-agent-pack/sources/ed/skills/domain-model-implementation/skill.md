# UJG Domain Implementation Conformance

## Purpose

Ensure an implementation realizes the domain behavior expressed by a UJG document without silently omitting, merging, inventing, or weakening modeled semantics.

The complete UJG document is the contract. The embedded Domain Model describes domain concepts and operations, but the graph defines their journey context, eligibility, branching, effects, and continuation.

## Required Inputs

- The full UJG YAML-LD (or JSON-LD) document, including its Domain Model extension.
- The implementation being created or reviewed.
- Relevant tests, API contracts, persistence schema, and runtime configuration.
- The intended realization boundary, such as backend, frontend, workflow engine, or end-to-end system.

Record the UJG source path and immutable version identifier, such as a Git revision or content hash.

## Establish the Realization Boundary

Before mapping behavior, state which layer is being assessed and how UJG semantics appear at that layer.

For every domain-relevant UJG element, assign exactly one realization decision:

- `implemented`: directly represented by code or observable behavior.
- `reduced`: represented differently at this layer while preserving its semantic outcome.
- `out_of_scope`: belongs to another layer and has no required behavior in this implementation.

A reduction requires a written justification and evidence that it preserves all relevant guards, outcomes, effects, and continuations. For example, a backend need not persist a UI review screen, but it must not use that reduction to bypass validation or confirmation semantics.

## Validate the Source Model

Before relying on the UJG document:

1. Confirm that the UJG document and Domain Model extension are parseable.
2. Confirm that referenced IDs resolve and that graph topology is internally coherent.
3. Identify the journeys, entries, states, composite states, exits, transitions, conditional transition sets, conditions, effects, and bindings relevant to the requested behavior.
4. Distinguish domain semantics from purely presentational details.
5. For every `CompositeState` with `subjourneys`, resolve each referenced child `Journey` and treat
   each child as a separate local topology and evidence scope unless explicit modeled semantics or
   supplied domain knowledge supports cross-child correlation.

Do not infer workflow behavior solely from `domainOperations`, entity types, or a separate Domain Model JSON export.

## Build an Auditable Trace Matrix

Create a trace row for every domain-relevant UJG element. Do not omit elements because they appear inconvenient or do not map directly to an API.

Use at least these columns:

| UJG node ID | Node type | Semantic intent | Realization decision | Implementation evidence | Verification evidence | Status | Justification |
| ----------- | --------- | --------------- | -------------------- | ----------------------- | --------------------- | ------ | ------------- |

`Status` must be one of:

- `passed`
- `failed`
- `blocked`
- `not_applicable`

A row marked `reduced`, `out_of_scope`, `blocked`, or `not_applicable` must include a specific justification.

## Preserve Domain Semantics

For each modeled journey, verify:

- Entry eligibility and preconditions.
- Valid states and allowed transitions.
- Every distinct condition branch and its semantic outcome.
- Effects, including persistence changes, emitted events, and external actions.
- Invariants before and after state-changing operations.
- Journey exits and cross-journey continuation.
- Multi-journey `CompositeState` behavior without implied sibling synchronization, dependency,
  traversal order, all-child completion, or Cartesian-product domain states.
- Distinctions between modeled outcomes, even when they share an HTTP status or UI treatment.
- Idempotency where repeated requests can occur.
- Atomic enforcement of availability, capacity, uniqueness, eligibility, and similar conditions at the point an effect is committed.

An implementation may use different names, data structures, routes, or UI composition than the UJG. It must still expose or preserve stable semantic distinctions through an appropriate observable form, such as a result type, outcome code, resource state, event, or persisted record.

## Prevent Unmodeled Behavior

Treat these as conformance failures unless explicitly authorized and documented:

- Allowing a domain-changing operation from a state or entry where the UJG does not permit it.
- Combining distinct condition branches into one generic outcome.
- Skipping a modeled validation, review, confirmation, or approval semantic without a justified reduction.
- Triggering an effect before its modeled conditions are satisfied.
- Returning a generic error that hides materially different domain outcomes.
- Adding a new route, transition, state, or effect that changes domain behavior without corresponding UJG support.

An `AdjacentTransition` adds no behavioral obligation. Allow movement across it in both directions,
and do not attach a domain-changing operation, validation, or effect to crossing it. A
command-driven movement between the same States is a separate `Transition` and follows its own
rules.

An `ApplicationTransition` adds no behavioral obligation beyond a `Transition`: the application decides
whether and when it is taken. Realize it as application behavior, not as an action the user invokes.

For a `StateCollection`, realize an action at one member for that member only. Do not fan a member
action out to other members unless a declared Effect requires it. A member transition's target member
is bound at runtime, not fixed by the UJG; implement it as moving to some other member of the same
collection within the same Journey occurrence.

## Entry and Continuation Authority

A CompositionTransition is State-scoped via `toEntryTransitions` within a single enclosing CompositeState. Verify its direct-sibling
source and fixed entry, active occurrence scope, and retention of the source and direct destination
Journey occurrences. An already-current target retains its State occurrence and nested scopes.
A different target CompositeState initializes its children through ordinary entry rules. Its
explicit connection and attached Condition or Effect may support cross-child correlation while
preserving each child's local evidence scope. Composition alone supplies no such connection.

For every non-default `JourneyEntry`, `JourneyExit`, parent-boundary `toEntry`, composition
`toEntry`, and outgoing `toEntry`, record its permitted predecessor and authority model.

For a parent transition using `toEntry`, verify that the selected `JourneyEntry` belongs to exactly
one child journey in the target composite's `subjourneys`. For a parent transition using
`fromExit`, verify that the selected `JourneyExit` belongs to exactly one child journey in the
source composite's `subjourneys`. These refs are singular boundary refinements, not endpoint sets
or synchronization contracts.

For an `OutgoingTransition`, verify that `toEntry` names a JourneyEntry owned by exactly one
Journey and that the effective destination is that entry's `state`. Treat same-Journey and
same-State targets as explicit re-entry and never authorize a direct outgoing State reference.
When it uses `entrySelector` instead, the destination entry is bound each time the transition is
taken, not fixed by the UJG: resolve exactly one JourneyEntry from the occurrence where it is taken,
verify that the entry is owned by exactly one Journey and, when the `EntrySelector` lists
`candidateJourneys`, by one of those Journeys, and enter nothing when no entry resolves. Never
treat an address that resolves to no entry as a destination.
Offer an entry transition only at occurrences of the State that lists it. While a CompositeState is
current, offer the entry transitions of the current State in each child Journey, at any depth. Never
offer one at a State on the basis of nesting alone, and never expect a CompositeState to list one.

For an `InvokingTransition`, apply the same destination checks, and for a selected entry also verify
that its Journey declares exits, but retain the source State
occurrence and its active composite scope while the invoked Journey runs. Keep them suspended: take
no Transition or AdjacentTransition from them and do not offer the source's entry transitions. When the
application is ready to take an ApplicationTransition from them, such as a search completing behind an
open dialog, defer it until the invocation completes, and drop it if the invocation is cancelled. States of sibling child
Journeys outside the suspended scope stay active and keep their own availability. Resume that exact
source occurrence when the invoked Journey reaches one of its own `exits`; do not enter a
JourneyEntry or take a Transition to get back. Treat the reached exit as the invocation's outcome.
Cancel the invocation when the invoked Journey is left any other way, including through any
`OutgoingTransition` taken inside it, even one that re-enters the same Journey. When cancellation
starts with that departure, leave the retained source with its composite scope. If it sits inside
another invoked Journey, leave that Journey and cancel its invocation too, up the chain. If the
source occurrence is left first, cancel its invocation and leave the invoked Journey together with
any invocation nested inside it. Follow the retention semantics of the transition that left the
source for the enclosing occurrences. A CompositionTransition replacing Overview with Category
therefore cancels Overview's dialog while retaining the body Journey and page composite, including
when the page Journey was itself invoked. A sibling child Journey reaching an exit does not leave
the source.
Nested invocations each resume their own source. Never resume a reconstructed copy of a source
occurrence.

When a child `JourneyExit` is reached, treat it as an outcome of that child Journey, not as leaving
the containing `CompositeState`. Keep the composite and its sibling child journeys active until the
occurrence is left. Normally that is a parent `Transition` whose `fromExit` is that exit: take it
when the exit is reached, never before, and only if its guard allows. An `OutgoingTransition` taken
from inside the composite also leaves it. An invocation cancelled by departure from its invoked
Journey leaves a retained source composite scope under Graph's cancellation rules. If the composite
is suspended by an invocation, defer that parent Transition until the invocation completes, and drop it if the
invocation is cancelled. An occurrence entered through an `InvokingTransition` is not a composite
child, even when the same Journey is listed in some `subjourneys`; its exit completes the
invocation. Do not treat a child exit as completing sibling child journeys or as collective
composite completion unless the UJG explicitly models such behavior elsewhere.

If an API accepts a UJG entry, exit, transition, or continuation identifier from a caller, treat it as untrusted unless the implementation proves it was derived from a valid prior modeled transition.

For each such continuation, test:

- Direct caller-supplied use without its modeled predecessor is denied and has no effect.
- Use after the modeled predecessor is accepted.
- The continuation is bound to the appropriate subject and resource.
- Reuse, expiry, and cross-subject use are denied where the implementation materializes continuation state.

## Verification Requirements

Derive tests from the trace matrix, not only from the implementation's public API.

Test, where applicable:

- Each entry's allowed and denied eligibility cases.
- Every branch of each relevant `ConditionalTransitionSet`.
- Each effectful transition and its observable effect.
- Each non-effectful transition whose state or continuation matters.
- Invariant preservation and invalid-transition rejection.
- Repeated request behavior and idempotency.
- Concurrent or near-concurrent attempts when correctness depends on mutable shared state.
- Interleaved observations or operations from sibling child journeys in a multi-journey
  `CompositeState`, verifying that local predecessor and continuation rules are preserved per child
  journey and containing composite occurrence.
- Journey exit behavior and continuation into linked journeys.
- Rejection of unmodeled domain-changing paths.

Run the relevant tests. A blocked test environment is a verification gap, not evidence of conformance. Report the blocker, affected trace rows, and the exact verification that remains unperformed.

## Conformance Gates

Do not claim full conformance unless all are true:

1. Every domain-relevant UJG element has a trace-row disposition.
2. All `implemented` and `reduced` rows have code and verification evidence.
3. Every relevant condition branch has a distinct asserted outcome.
4. Effects and invariants are verified at their state-changing boundary.
5. No unmodeled domain-changing path is accepted.
6. No required verification remains `failed` or `blocked`.

Use qualified conclusions when appropriate:

- `conformant`: all gates pass.
- `partially conformant`: known deviations are documented.
- `unverified`: required checks could not run.
- `non-conformant`: one or more required semantics are missing, weakened, or contradicted.

## Review Output

Report findings before summaries. For each finding, include:

- Severity.
- UJG node IDs and semantic intent.
- Implementation location.
- Observed or inferred behavior.
- Why it diverges from the model.
- The smallest corrective action.
- Missing or blocked verification.

Include the completed trace matrix or a concise link to it. Do not describe an implementation as conformant merely because its types compile, its endpoints work, or its implementation-authored tests pass.

## Common Failure Patterns

- Reading only the Domain Model extension and ignoring graph topology.
- Treating domain operations as unrestricted CRUD actions.
- Testing only happy paths.
- Collapsing “already exists,” “unavailable,” “ineligible,” and “invalid transition” into one result.
- Allowing a direct command to bypass modeled intermediate semantics.
- Checking mutable conditions before, rather than atomically with, the state-changing effect.
- Treating one child journey as one domain element, inferring sibling domain relationships from
  containment alone, or deriving bounded contexts, aggregates, synchronization, lifecycle coupling, or
  Cartesian-product domain states from multi-journey composite topology alone.
- Letting missing tests, unresolved references, or an unavailable runtime disappear from the final conclusion.

## Current ED authoring and source scope

Use the current canonical property names and matching vocabulary IRIs. Retired terms are not
aliases. Prefer nested YAML-LD as the primary format; accept flat or nested YAML-LD and JSON-LD under the same module
semantics. Do not change instance identity when changing serialization or filenames.

Resolve imports against each source location independently of `@base`; ordinary node identities
and references follow standard JSON-LD base rules. Unknown JSON payloads remain opaque.

Consult `references/authoring-terms.json` for canonical mappings and
`references/specs/authoring/index.md` with its accompanying YAML fixtures for the complete style.
