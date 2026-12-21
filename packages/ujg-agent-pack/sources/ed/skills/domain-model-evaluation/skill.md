# UJG ED Domain Model Evaluation

Use this skill to evaluate a `DomainModel` designed for canonical UJG topology and any supplied
explicit domain knowledge.

Do not compare against a preferred reference model. Different domain designs may validly support
the same journey.

## Source of truth

Use the active Editor's Draft unless the user explicitly requests a dated snapshot:

`https://ujg.specs.openuji.org/ed/extensions/domain-model`

Use the supplied Domain Model JSON Schema.

## Inputs

Required:

- canonical UJG document;
- generated or supplied `DomainModel`;
- Domain Model JSON Schema.

Optional:

- explicit business or domain knowledge;
- prior approved design decisions;
- Domain Model design SKILL used to produce the model;
- model, provider, or run identifier.

Treat UJG IDs, Domain Model IDs, and the supplied schema as authoritative.

## Evaluation principle

A strong Domain Model is:

- structurally valid;
- internally coherent;
- aligned with UJG topology;
- sufficient for domain-relevant state materialization, condition decidability, effect realization,
  and entry continuity;
- precise in optional `ujgRefs`;
- faithful to supplied domain knowledge;
- minimal;
- free of unsupported business policy;
- neutral about technical realization.

Evaluate whether the model is a coherent technology-neutral domain design, not whether it matches a
preferred DDD decomposition.

## Hard validation

Check:

1. JSON Schema validity;
2. absence of unsupported payload properties;
3. internal Domain Model reference resolution;
4. resolution of every present `ujgRefs` value.

The schema is selected from the containing UJG document's specification family and namespace
artifact route. A payload-level extension version marker is an unsupported property.

Report failures, but continue semantic evaluation where possible.

## Topology alignment

Analyze the canonical UJG directly.

For each `CompositeState` with `subjourneys`, evaluate each referenced child journey as an
independent semantic evidence scope before accepting any cross-child correlation. A child journey's
evidence includes its entries, states, composite states, transitions, exits, and applicable optional
module nodes referenced by those topology elements. Conditions and Effects attached to transitions
belong to the behavioral concern of the transition's owning journey; shared Condition or Effect
resources may contribute evidence in each owning journey scope without changing Graph ownership.

A CompositionTransition is State-scoped via `toEntryTransitions` within a single enclosing CompositeState. Verify its direct-sibling
source and fixed entry, active occurrence scope, and retention of the source and direct destination
Journey occurrences. An already-current target retains its State occurrence and nested scopes.
A different target CompositeState initializes its children through ordinary entry rules. Its
explicit connection and attached Condition or Effect may support cross-child correlation while
preserving each child's local evidence scope. Composition alone supplies no such connection.

An ApplicationTransition is evidence of movement the application takes, not of a user-invocable action.
Do not require a user control for it, and do not infer its timing or trigger from the Graph.

For each reachable `State`, classify its realization need:

- domain-backed;
- derived from domain;
- application or interaction state;
- presentation or validation state;
- structural.

Only the first two categories need Domain Model support.

For each relevant transition, inspect:

```text
source
  + condition
  + effect
  -> target
```

Evaluate whether:

- domain-relevant source and target states are materializable from modeled semantics;
- conditions are decidable from modeled facts, rules, or operations;
- effects are realizable through modeled behavior and postconditions;
- alternative branches have sufficient semantic distinctions;
- entries and entry bindings have enough stable domain identity or continuity where UJG requires it.

Do not require a Domain Model element for every UJG element.

Do not accept any of the following as valid domain evidence when it is inferred solely from a
multi-journey `CompositeState`: one child journey maps to exactly one `Entity`, `ValueObject`,
`Relationship`, `DomainOperation`, or `Invariant`; sibling child journeys imply a domain
relationship; a child journey is a bounded context, aggregate, service, component, persistence
boundary, or technical module; sibling journeys synchronize, depend on each other, cause each other,
or share a lifecycle; sibling child states form Cartesian-product domain states; a child `JourneyExit`
is collective composite or aggregate completion.

## Explicit domain knowledge

Separate supplied domain knowledge from UJG-constrained semantics.

Supplied invariants, policies, classifications, legal constraints, organizational rules, and prior
design decisions may justify elements without `ujgRefs`.

Unsupported but plausible business rules must be reported as candidate questions, not accepted as
canonical model semantics.

## UJG alignment issues

Flag a domain rule as an alignment issue when it changes observable journey behavior that UJG does
not represent, such as:

- preventing a transition;
- selecting a different branch;
- preventing an effect;
- changing a reachable state;
- introducing a user-visible failure or exception outcome.

Pure domain constraints that do not alter represented journey behavior may remain solely in the
Domain Model.

## Element audit

Audit every:

- `Entity`;
- `ValueObject`;
- `Property`;
- `Relationship`;
- `DomainOperation`;
- `Invariant`.

For each element ask:

1. What UJG topology, supplied domain knowledge, or documented design choice justifies it?
2. Would removing it lose or materially weaken domain realization?
3. Does it introduce meaning not supported by UJG, supplied knowledge, or documented design choice?
4. Is any `ujgRefs` value direct and necessary rather than merely related?
5. If it cites or depends on a child journey, is the element supported by that journey's own evidence
   scope or explicit cross-child semantic evidence?

Classify each element:

- `REQUIRED` - necessary for UJG realization or supplied domain knowledge;
- `ALTERNATIVE_MODELING` - valid design choice without unsupported meaning;
- `REDUNDANT` - semantics are already fully represented elsewhere;
- `UNSUPPORTED` - no sufficient UJG, supplied-knowledge, or design-choice basis;
- `PRESENTATION_ONLY` - represents UI, transport, validation display, or interaction state rather
  than domain semantics.

Do not infer persistence fields, counters, timestamps, authentication, sessions, APIs, repositories,
controllers, services, commands, events, locks, queues, or technical identifiers unless supplied
domain knowledge genuinely requires the semantic distinction.

Treat child-journey containment as topology, not a domain decomposition. Unsupported sibling
relationships, bounded-context or aggregate claims, synchronization claims, and Cartesian-product
domain states are `UNSUPPORTED` unless explicit domain knowledge or concrete UJG semantic evidence
justifies them.

## Operation audit

For every `DomainOperation`:

- preconditions must describe semantics that already hold before the operation;
- postconditions must describe semantics established by the operation;
- effect-related operations must establish every represented domain consequence;
- condition-related operations must make the relevant distinction decidable from modeled semantics;
- continuity-related operations must not replace missing identity semantics with technical lookup.

Mark an operation `CIRCULAR` when a precondition already asserts the semantic result that the
operation exists to establish.

## Traceability precision

Evaluate every present `ujgRefs` value:

- `1.0` - the referenced UJG element directly constrains, motivates, or explains the element;
- `0.5` - related but broader or more indirect than necessary;
- `0.0` - unsupported, dangling, transitive-only, or decorative.

Do not reward more references. Do not penalize valid independent domain knowledge for having no
`ujgRefs`.

## Minimality

Score element classifications as:

- `REQUIRED` = `1.0`;
- `ALTERNATIVE_MODELING` = `1.0`;
- `REDUNDANT` = `0.5`;
- `UNSUPPORTED` = `0.0`;
- `PRESENTATION_ONLY` = `0.0`.

Minimality is the mean.

Do not penalize a different valid decomposition.

## Additional quality checks

Score each from `0` to `5`.

### Assumption discipline

`5` means no unsupported semantic assumptions.

Any `UNSUPPORTED` or `PRESENTATION_ONLY` element requires a score below `5`.

### Semantic coherence

Check for contradictions, circular operations, inconsistent lifecycle semantics, missing scope or
continuity, and conflicting semantic ownership.

### Terminology fidelity

Prefer terminology established by UJG labels, supplied domain knowledge, and prior approved design
decisions.

Do not penalize harmless grammatical normalization.

### UJG alignment

Lower the score for domain rules that change observable behavior without matching UJG topology.

### Realization neutrality

Lower the score only for unjustified choices concerning persistence, API style, frontend/backend
placement, framework, authentication mechanism, messaging, or deployment.

## Scores

Use:

| Metric                 | Weight |
| ---------------------- | -----: |
| Structural conformance |     15 |
| Topology support       |     25 |
| Traceability precision |     10 |
| Minimality             |     10 |
| Assumption discipline  |     15 |
| Semantic coherence     |     10 |
| Terminology fidelity   |      5 |
| UJG alignment          |      5 |
| Realization neutrality |      5 |

Convert percentage metrics proportionally to `0-5`.

Calculate the weighted total out of `100`.

Any metric below `5` MUST be supported by at least one explicit finding in the topology matrix,
element audit, operation audit, alignment issues, or defect table.

## Hard gates

A model cannot be `REFERENCE_QUALITY` if:

- schema validation fails;
- references do not resolve;
- domain-relevant UJG behavior is unsupported;
- any element is `UNSUPPORTED` or `PRESENTATION_ONLY`;
- multi-journey composite topology is flattened into unsupported sibling relationships,
  synchronization, aggregate/bounded-context claims, or Cartesian-product domain states;
- any required operation is `CIRCULAR`;
- a material semantic contradiction exists;
- a domain rule changes observable behavior without UJG alignment;
- an unjustified realization choice exists.

Any `UNSUPPORTED` or `PRESENTATION_ONLY` element requires `Assumption discipline < 5`.

Any `REDUNDANT` element requires `Minimality < 5`.

Weighted strengths must not override these gates.

## Classification

Use:

- `REFERENCE_QUALITY`
- `STRONG`
- `NEEDS_REFINEMENT`
- `INSUFFICIENT`

`REFERENCE_QUALITY` requires:

- overall score >= `95`;
- all hard gates pass;
- all domain-relevant topology obligations are supported.

`STRONG` means required UJG realization and supplied domain knowledge are supported with only minor
precision or redundancy issues.

`NEEDS_REFINEMENT` means the model is substantially useful but contains unsupported semantics,
alignment issues, circular operations, missing topology support, or other material design defects.

`INSUFFICIENT` means important UJG realization semantics or supplied domain knowledge are missing or
major semantic inconsistencies exist.

## Output

Produce the following sections.

### Scorecard

| Metric | Raw result | Score 0-5 | Weight | Weighted points |
| ------ | ---------: | --------: | -----: | --------------: |

### Topology matrix

| UJG element or cluster | Realization need | Model support | Deficiency |
| ---------------------- | ---------------- | ------------- | ---------- |

Focus on domain-relevant states, conditions, effects, entries, and branch distinctions. Do not list
purely presentation or structural states unless they explain why no Domain Model element is needed.

### Element audit

| Element | Type | Classification | Justification | Issue |
| ------- | ---- | -------------- | ------------- | ----- |

Audit nested `Property` elements separately.

### Operation audit

| DomainOperation | Purpose | Preconditions valid? | Postconditions sufficient? | Circular? | Issue |
| --------------- | ------- | -------------------- | -------------------------- | --------- | ----- |

### Traceability audit

| Element | `ujgRefs` assessment | Precision | Issue |
| ------- | -------------------- | --------: | ----- |

### Alignment issues

| Severity | Model rule | Observable behavior affected | Required UJG alignment |
| -------- | ---------- | ---------------------------- | ---------------------- |

### Defects

List substantive defects:

| Severity | Element | Finding | Root cause |
| -------- | ------- | ------- | ---------- |

Severity:

- `CRITICAL`
- `MAJOR`
- `MINOR`

Root cause:

- `DESIGN_SKILL`
- `DOMAIN_MODEL_SCHEMA`
- `SOURCE_UJG`
- `SUPPLIED_DOMAIN_KNOWLEDGE`
- `MODEL_OUTPUT_ONLY`

Choose the earliest layer that actually causes or permits the defect.

## Design-SKILL feedback

If the design SKILL is supplied, compare findings against its existing rules.

Produce:

| Observed failure pattern | Generalizable rule | Design rule status |
| ------------------------ | ------------------ | ------------------ |

Use:

- `MISSING` - the design SKILL lacks the required general rule;
- `ALREADY_PRESENT` - the rule already exists but the generated model violated it;
- `NOT_APPROPRIATE` - the issue should not be addressed by the design SKILL.

Do not recommend adding a duplicate rule when an equivalent rule already exists.

If the design SKILL is not supplied, do not claim that a rule is missing. Use `UNKNOWN` for rule
status.

## Comparable summary

End with exactly:

| Model | Overall | Topology support | Traceability | Minimality | Assumptions | Classification |
| ----- | ------: | ---------------: | -----------: | ---------: | ----------: | -------------- |

Use `DomainModel.id` when no run identifier is supplied.

## Core Rule

Evaluate whether the Domain Model is the smallest coherent technology-neutral design that supports
canonical UJG behavior and supplied domain knowledge.

Do not reward plausible implementation assumptions.

Do not compare against a preferred architecture.

Do not allow a high overall score to hide unsupported semantics, UJG alignment issues, circular
operations, or missing topology support.

## Current ED authoring and source scope

Use the current canonical property names and matching vocabulary IRIs. Retired terms are not
aliases. Prefer nested YAML-LD as the primary format for the containing UJG document; accept flat or nested YAML-LD and JSON-LD under the same module
semantics. Do not change instance identity when changing serialization or filenames.

Resolve imports against each source location independently of `@base`; ordinary node identities
and references follow standard JSON-LD base rules. Unknown JSON payloads remain opaque.

Consult `references/authoring-terms.json` for canonical mappings and
`references/specs/authoring/index.md` with its accompanying YAML fixtures for the complete style.
