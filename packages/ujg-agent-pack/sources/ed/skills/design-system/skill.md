# UJG ED Design System Modeling

## Source of truth
Use the active Editor's Draft unless the user explicitly requests a dated snapshot.
Primary module:

```text
https://ujg.specs.openuji.org/ed/modules/design-system
```
Prefer current ED repository source and normative artifacts over deployed prose, cached skills, examples, or older snapshots:

```text
specs/ed/modules/design-system/design-system.ttl
specs/ed/modules/design-system/design-system.context.jsonld
specs/ed/modules/design-system/design-system.shape.ttl
```
When reasoning depends on Graph, Surface, Conditions, Command, Localization, Data Contract, Observability, or another module, consult that module's current ED source or skill.
Generate only active-ED terms unless the user explicitly requests an extension.

## Layer ownership
Use this dependency direction:

```text
State / CompositeState / Command
          ↑ graphNode
        Surface
          ↑ materializedSurface
  SurfaceMaterialization
      ├── component
      └── template
             └── slotBindings
Transition / CompositionTransition / OutgoingTransition / InvokingTransition
          └── command → Command
any addressable UJG node
          └── ujgl10n:copy → ujgl10n:MessageMeta
Theme
          └── tokenSources
```
Responsibilities:
- Graph defines intended experience topology and progression.
- Command identifies intentional invocation semantics; it does not define progression.
- Surface identifies stable visible materialization boundaries.
- Design System materializes Surfaces using reusable presentation artifacts.
- Localization owns localized copy metadata.
- Surface identifies concrete occurrences through SurfaceInstance; Observability defines recognition contracts.
Design System MUST NOT define or alter graph topology, command resolution, state activation, transition validity, condition evaluation, effect execution, localization semantics, entry/exit semantics, composite containment, runtime occurrence identity, runtime lifecycle, or domain-data iteration.
If correct Design System modeling appears to require any of these, report an upstream/module-boundary problem instead of encoding it in Design System.

## Active Design System vocabulary
Classes:

```text
Theme
TokenSource
Component
Template
Slot
SurfaceMaterialization
SlotBinding
```
Properties:

```text
tokenSources
source
materializedSurface
component
template
slotBindings
slots
slot
targetSurface
```
Do not invent or restore stale Design System terms such as `SurfaceRealization`, `componentRefs`, `templateRefs`, `surfaceRealizationRefs`, `surfaceMaterializationRefs`, `themeRef`, `variant`, `props`, `route`, `url`, `intent`, repeat/collection terms, or instance-key terms.
`Command` / `command` belong to Graph. `ujgl10n:copy` / `ujgl10n:MessageMeta` belong to Localization.
Use Core `extensions` only when the user explicitly requests private, non-interoperable implementation metadata.
Compose only contexts whose terms are actually used. If Localization terms already occur, preserve and use the existing Localization context and resources; do not duplicate them.

## Core binding invariant
Graph nodes MUST NOT point directly to Design System artifacts.
Correct:

```text
State / CompositeState / Command
          <- Surface.graphNode
Surface
          <- SurfaceMaterialization.materializedSurface
SurfaceMaterialization
          -> Component | Template
```
For visible affordances under Command semantics:

```text
Surface.graphNode -> Command
Transition.command -> Command
```
Design System artifacts never replace Surface as the semantic materialization boundary.

## Command boundary
Treat Command as the semantic identity of an intentional invocation.
A Command:
- identifies what is invoked;
- does not define `from`, `to`, condition, effect, or execution order;
- MAY be referenced by several Transitions;
- MAY be referenced by Transitions from different source States;
- MAY be shared by conditional alternatives;
- does not itself select which Transition occurs.
Transition topology remains authoritative for progression.
Do not copy source States, targets, conditions, or Transition lists onto Command merely to simplify Design System generation.
An ApplicationTransition never has `command`, because the application takes it. A structural Transition need not have one when no intentional invocation exists.

## Localization boundary
Localization is optional but authoritative when present.
`ujgl10n:copy` MAY attach any addressable UJG node to an `ujgl10n:MessageMeta`. Do not move, duplicate, or replace valid existing Localization resources merely to simplify Design System modeling.
When user-facing copy is already modeled through Localization:
- treat the copy as localized content, not as evidence for Component or Template identity;
- preserve existing `copy` attachment unless the task explicitly asks to redesign Localization;
- do not create state-named Components merely to carry different strings;
- do not duplicate MessageMetas in Design System artifacts.
When user-facing copy is required but Localization is absent, report or add Localization according to the active Localization module rather than encoding copy identity into Design System node identity.
Different or context-specific copy alone is insufficient evidence for distinct Surface, Component, or Template identity.

## Required review order
Review in this order:

```text
Graph topology
→ Command / command usage
→ conditional and boundary transitions
→ existing Localization / copy attachments
→ Surface candidate validity
→ Surface.graphNode alignment
→ occurrence ownership
→ required visible composition
→ SurfaceMaterialization
→ Template / Slot / SlotBinding structure
→ presentation artifact reuse after factoring out copy
→ Theme / TokenSource
```
Do not repair Graph, Command, Surface, or Localization ambiguity using Components, Templates, Slots, or extra Surfaces.

## Surface selection
Do not create a Surface mechanically for every Graph node or Command.

### State and CompositeState candidates
Create a Surface only when the node represents an independently meaningful visible experienced element requiring stable materialization, composition, identity, or observation.
A State existing does not imply a Surface.
Distinct States MAY have distinct Surfaces while reusing the same Design System artifacts.
Reusing a Component or Template MUST NOT be interpreted as collapsing Graph/Surface identity.

### Command candidates
For a visible invocation, first identify its Command.
Create a Command-backed Surface when requirements establish a distinct stable visible affordance for that Command.
Correct:

```text
visible affordance
      ↓
Surface
      ↓ graphNode
Command
      ↑ command
Transition(s)
```
Default to one affordance Surface per Command. Reuse that Surface wherever the same Command is materialized.
Do not create additional Surfaces for the same Command merely because of different owning States, placement, labels, localized copy, or conditional outcomes.
Multiple Surfaces MAY reference the same Command only when requirements establish independently meaningful visible materialization identities beyond copy or presentation context.
A Command label alone is not evidence of a control.
Do not create one Surface per Transition when several Transitions are outcomes of the same Command.
Do not suppress a Command-backed Surface merely because several conditional Transitions reference that Command.
Multiple Surfaces MAY point to the same Command when requirements establish distinct stable visible materializations or contexts. Different wording alone is not sufficient if Localization already accounts for that difference.
If a required visible control has no independently justified Surface identity, keep it inside the materializing Component or implementation-specific template internals rather than composing it with SlotBinding.

### Transition candidates
Transitions represent progression outcomes, not affordance identity when Command is available.
A Surface whose `graphNode` targets a Transition, ApplicationTransition, AdjacentTransition, CompositionTransition, OutgoingTransition, or InvokingTransition is invalid under this model.
When correcting such a Surface:
- retarget it to the justified Command representing the actual invocation; or
- remove it if no independently visible invocation exists.
Do not mint a Command merely to preserve a mechanically generated Transition Surface.

## Structural continuation
Transitions involving `JourneyExit`, `fromExit`, `JourneyEntry`, `toEntry`, or parent/child continuation require special care.
A visible invocation may occur inside a child Journey while a parent Transition only continues the resulting outcome.
Model:

```text
local visible interaction
    → Command
    → local Transition
    → JourneyExit
parent structural continuation
    → fromExit
    → next parent State
```
Do not give the parent continuation another Command or Surface unless a separate intentional visible invocation genuinely occurs there.
The affordance Surface points to the Command for the actual local experienced interaction, not to a Transition that merely continues its result elsewhere.

## Conditional transitions
A `ConditionalTransitionSet` groups guarded `Transition`, `CompositionTransition`,
`OutgoingTransition`, or `InvokingTransition` nodes with the same source State: the `from` State of
a `Transition`, or the State that lists an entry transition in `toEntryTransitions`. Derive its
alternatives separately at each concrete source occurrence using Graph availability. A set may mix
these classes and may include composition transitions owned by different composites that reuse that
source State. It does not define separate user actions.
If several conditional Transitions are alternative outcomes of one invocation, they SHOULD reference the same Command:

```text
Surface
   ↓
Command
   ├── Transition A + Condition A
   └── Transition B + Condition B
```
Do not create branch Surfaces for the individual outcome Transitions.
Do not create separate Commands merely because conditions or targets differ.
The same Command MAY be referenced by equivalent retry/correction Transitions from another source State when the intentional invocation is the same.
Do not infer a shared Command from `ConditionalTransitionSet` membership alone.
Separate user choices MAY have separate Commands and separate Command-backed Surfaces.
Autonomous condition-driven progression may remain Command-free.

## Occurrence ownership
Before composing a child Surface, determine the nearest visible Graph node occurrence that owns that child affordance.
Compose the child Surface inside the materialization of that owning Surface.
Do not skip an occurrence-owning visible boundary and bind its child affordance directly into an ancestor or aggregate Surface.
Rule:

> Compose an affordance where its concrete occurrence belongs.
Apply this to repeated, nested, item-scoped, row-scoped, card-scoped, message-scoped, or similar interactions.

## Multiple State occurrences
Concrete occurrence multiplicity is Graph semantics.
Design System MUST NOT restate it using collection, repetition, cardinality, data-source, or instance-key vocabulary.
If a State has stable visible occurrences:

```text
one authored State
one stable Surface
one SurfaceMaterialization
many concrete runtime occurrences
```
Do not generate one Surface, Component, Template, SlotBinding, Command, or materialization per runtime/domain occurrence.
A `targetSurface` to a Surface composes the stable Surface definition; it does not constrain occurrence count.
If a Command-backed child Surface belongs to each occurrence:
- keep one authored Command;
- keep one Command-backed Surface;
- compose it into the State's Surface materialization;
- let occurrence context determine the concrete invocation.
When Graph already models a repeated visible item boundary, preserve:

```text
aggregate Surface
    → item Surface
item Surface
    → item content Component
    → item-local Command Surface
```
Do not erase that boundary with an opaque collection Component.

## Required visible composition
Design System MUST preserve enough visible composition for a strict downstream implementation to derive required UI structure without inventing controls or child Surfaces.
A direct Component materialization is appropriate only when its internal composition does not need to be derivable from the UJG model.
Do not collapse a Template-backed materialization into one opaque Component when doing so would hide:
- an independently modeled child Surface;
- a visible Command affordance whose presence is required;
- a reusable presentation region intentionally exposed by the model.
Before replacing a Template materialization with a direct Component, ask:

> Would a strict downstream implementation lose any required visible element if it only knew this Component identity?
If yes, keep the composition explicit.
Do not infer hidden controls from names such as `form`, `panel`, `card`, `review`, or `dialog`.
When a required visible affordance has a justified Command-backed Surface, compose it using `targetSurface`.
When slotted content must be explicit, model a Surface for that content first and target that Surface.
Purely internal component controls remain outside interoperable SlotBinding composition.
Conditional multiplicity MUST NOT push a justified Command Surface back into a naked Component.

## Presentation identity after copy is factored out
Component and Template identity represent reusable presentation structure, not Graph state, Surface identity, Command outcome, or localized wording.
Before creating or merging a Component/Template:
1. inspect existing Localization attached to the relevant nodes;
2. factor localized/state-specific copy out of the comparison;
3. compare the remaining reusable structure and composition contract.
Different copy, labels, validation messages, state-specific text, retained values, selection, enabled/disabled state, loading/availability state, or visual emphasis are insufficient by themselves to create a new Component/Template.
When generation is structure-only, visual treatment or action emphasis is also insufficient for Component identity. Do not create separate structural Components merely for roles such as `primary`, `secondary`, `destructive`, `success`, or `emphasized`. Ordinary button-like Command affordances SHOULD reuse one structural action-control Component unless requirements establish a genuine structural control difference, such as link versus button. Styling decisions that belong to a later design/token phase MUST NOT create Design System structure.
Conversely, do not merge artifacts merely because they are all “messages”, “cards”, or “status” views.
Create separate Components/Templates when requirements establish genuinely different reusable structures, such as different child Surface ownership, regions, interaction composition, or content structure after copy is factored out.
Distinct States and Surfaces MAY reuse the same Component/Template without losing their Graph/Surface identity or runtime observability semantics.
Do not use Design System artifact identity as a proxy for whether a State or Surface can be observed at runtime.
Do not create a separate Template merely because one materialization binds an additional state-specific region when the same reusable Template legitimately exposes that composition point.

## Forms and editable states
Apply the general Command, Localization, presentation-identity, and required-composition rules to forms.
When a surface represents structured data or a Command-backed surface submits explicit structured data, consult Data Contract rather than modeling schemas, payloads, props, loaders, or queries as Design System semantics.
Typing, editing, correcting, validation feedback, or retained values do not automatically require new Components, Templates, Commands, or Surfaces.
A distinct form-error State or Surface MAY remain when the error-visible experience is behaviorally or observably meaningful.
Do not collapse normal/error Graph States merely because they reuse the same presentation artifacts.
Do not create `*-error`, `*-invalid`, or `*-corrected` Components merely because the surrounding State differs.
If one visible submit/continue invocation resolves through conditional alternatives:

```text
Form / FormError
      ↓ visible submit
Command: submit-details
      ├── valid Transition
      └── invalid Transition
```
When that affordance has stable visible identity:
- use one shared Command;
- use one Command-backed Surface;
- reuse it across normal/error form materializations;
- compose it through `targetSurface`;
- do not create Surfaces for valid/invalid outcome Transitions.
Normal and error form Surfaces SHOULD reuse field Components, action Surface, and Template when only validation/runtime content differs.
An error State does not itself prove that a separate validation-feedback Component or feedback Slot exists. Default to the same structural form composition unless requirements establish a separately composed visible feedback region. Do not introduce a feedback Slot or ValidationFeedback/ValidationSummary-like Component merely because an error State exists. If validation can render inline within the shared fields Component, keep it as runtime presentation state there.
If validation copy is already localized, do not mint error-specific presentation artifacts merely to carry it.
If the submit control is required but intentionally has no independent Surface identity, keep it inside the materializing Component rather than composing it with SlotBinding.

## SurfaceMaterialization
Every `SurfaceMaterialization` MUST:
- reference exactly one Surface through `materializedSurface`;
- use exactly one of `component` or `template`.
Use `component` for direct materialization when no required child composition must remain explicit.
Use `template` when reusable or required visible composition through Slots must remain derivable.
Do not use both.
Use `slotBindings` only with `template`.
A retained Surface in a Design System-complete artifact should normally have an intended materialization.
An unmaterialized Surface is not a valid way to preserve a Surface that should have been removed.

## Component and Template selection
Use the smallest artifact that preserves reusable presentation structure and required visible composition.
Use `Component` when one addressable artifact directly materializes the Surface and no required internal composition needs to remain explicit.
Use `Template` when meaningful reusable composition points or required child Surfaces/controls must remain derivable.
Do not create a Template merely to wrap one Component.
Do not collapse a composed Surface into one Component when doing so hides independently modeled child Surfaces or required controls.
Component reuse and composition explicitness are independent:

```text
same Component identity
    does not imply
opaque direct Component materialization
```

## Template, Slot, and SlotBinding
A `Template` declares Slots through `slots`.
Slots represent reusable presentation positions.
Templates and Slots MUST NOT encode Graph nodes, traversal, Command resolution, runtime instances, localization loading, data binding, collection iteration, condition evaluation, or business logic.
Templates should not hard-code concrete Surface targets.
Concrete assembly belongs to a `SurfaceMaterialization` through SlotBindings.
A `SlotBinding` connects one declared `slot` to exactly one Surface target:

```text
targetSurface
```
Use `targetSurface` for elements with meaningful stable Surface identity, including visible Command-backed affordances.
The `slot` MUST be declared by the Template used by that SurfaceMaterialization.
SlotBindings compose presentation only. They MUST NOT imply Graph traversal, Command invocation, Transition selection, condition evaluation, form submission, execution order, runtime lifecycle, localization resolution, or data iteration.

## Theme and TokenSource
Use `TokenSource` for an addressable token source, package, manifest, or token set.
Every `TokenSource` MUST declare exactly one `source`.
Use `source` for the token source, package, manifest, or token set IRI reference. Relative `source` values resolve against the containing UJG document location, matching Core import resolution.
`Theme` identifies a Design System context through `tokenSources`.
Do not encode individual token values, aliases, CSS calculations, or inheritance here unless another active module defines them.
Do not use Theme as a Component, Template, SurfaceMaterialization, Command, Surface, or Localization registry.
Implementation resolvers MAY map stable IDs to framework Components, Storybook entries, source files, token files, or adapters outside interoperable Design System semantics.

## Generation procedure

### 1. Inspect semantics
Read relevant Journey, State/CompositeState, Transition/CompositionTransition/OutgoingTransition/InvokingTransition, JourneyEntry, JourneyExit, Command, Surface, `ConditionalTransitionSet`, and existing Localization nodes/attachments.

### 2. Resolve invocation identity
Group Transitions by Command; distinguish multi-outcome invocation, genuine user choices, structural progression, and ApplicationTransitions. Do not derive Commands from labels alone.

### 3. Inspect Localization before artifact identity
Identify existing `copy` / `MessageMeta` usage. Preserve valid existing localization. Factor copy differences out of Component/Template reuse decisions.

### 4. Filter and align Surfaces
Require stable visible meaning. Point affordance Surfaces to Command, not outcome Transitions. Do not suppress Command Surfaces because of conditional multiplicity. Allow multiple Surfaces per Command only when distinct visible materialization identity is justified beyond copy alone.

### 5. Resolve occurrence ownership
Compose each nested Surface within the nearest visible State/CompositeState occurrence that owns it. Preserve occurrence boundaries without per-instance vocabulary.

### 6. Identify required visible composition
List required child Surfaces. Preserve justified Command-backed affordances through `targetSurface`; do not hide them in opaque Components.

### 7. Derive reusable presentation artifacts
After factoring out localized/runtime/state-specific content, reuse Components/Templates where structure is the same. Do not merge artifacts whose reusable structures actually differ. Do not derive action Components from styling/emphasis roles or validation-feedback structure from error-state existence alone.

### 8. Materialize and compose
Give each retained Surface exactly one Component-backed or Template-backed materialization. Use `targetSurface` for stable child Surfaces. Keep component-only internals out of SlotBinding.

### 9. Add Theme/TokenSource when needed
Do not use Theme as a registry.

### 10. Validate
Validate vocabulary, references, cardinalities, Command usage, Localization preservation, Surface alignment, conditional handling, occurrence ownership, required visible composition, presentation identity, and Slot composition.
Report Graph, Command, Surface, Localization, Design System, expressivity, and mechanical validation problems separately.

## Validation checklist

### Graph / Command / Surface
- Visible affordance Surfaces point to Commands, not outcome Transitions.
- Multi-outcome Commands are neither split into branch Surfaces nor denied a Surface solely because of conditional outcomes.
- Structural Transitions and ApplicationTransitions do not acquire fake Commands or Surfaces.
- Parent continuation is not duplicated after a local child invocation.
- Multiple Surfaces for one Command are justified by independently meaningful visible identity, not owning State, placement, or copy alone.

### Conditional / occurrence semantics
- Conditional branches remain outcome Transitions, not separate affordances.
- Retry/correction Transitions reuse the same Command when the invocation is genuinely the same.
- Item-local Command Surfaces are composed within their owning occurrence.
- States with multiple concrete occurrences retain one authored Surface/materialization boundary.
- No per-runtime-occurrence Command/Design System nodes or repetition vocabulary were invented.

### Localization and presentation identity
- Existing valid `ujgl10n:copy` / `MessageMeta` resources were preserved rather than duplicated.
- User-facing copy was not used as evidence for Component/Template identity.
- Copy differences were factored out before reuse decisions.
- State-specific Components/Templates are justified by reusable structure after copy is factored out.
- Generic-looking artifacts were not merged merely because their labels are similar.
- Component/Template reuse was not used to collapse State/Surface identity or runtime observability semantics.
- Validation/error copy did not create duplicate form artifacts by itself.
- Primary/secondary/destructive or similar emphasis roles did not create Component identity without a genuine structural difference.
- A feedback Slot or validation-feedback Component exists only when requirements establish a separately composed visible feedback region.

### Required composition / materialization
- A strict implementation can derive every required visible child Surface and control.
- Direct Component materializations do not hide required controls or child Surfaces.
- Required Command-backed affordances use `targetSurface`.
- Every retained Surface has exactly one materialization using exactly one of `component` or `template`.
- `slotBindings` occur only on Template-backed materializations.
- Every bound Slot is declared by that Template and every SlotBinding has exactly one Surface target.
- SlotBindings compose presentation only; they do not invoke Commands, resolve Localization, or select Transitions.

### Modeling discipline
- Only active ED Design System terms are used.
- Every `TokenSource` has exactly one `source`.
- Graph nodes do not reference Design System artifacts.
- Command remains Graph invocation identity, not a Design System action type.
- Localization remains Localization, not Component identity.
- No `Intent`, action kinds, flags, Transition subtypes, props, routes, URLs, CSS, runtime events, domain iteration, or business logic were invented as interoperable Design System semantics.
- Upstream Graph/Command/Surface/Localization problems are reported rather than hidden by presentation modeling.
- Expressivity gaps are reported explicitly.

## Current ED authoring and source scope

Use the current canonical property names and matching vocabulary IRIs. Retired terms are not
aliases. Prefer nested YAML-LD as the primary format (embedding local `slots` under `Template`, `slotBindings` under `SurfaceMaterialization`, and local `tokenSources` under `Theme`, while keeping shared `Component` and `Template` definitions in `nodes` and keeping `materializedSurface`, `component`, `template`, `slot`, and `targetSurface` as IRI references); accept flat or nested YAML-LD and JSON-LD under the same module
semantics. Do not change instance identity when changing serialization or filenames.

Resolve imports against each source location independently of `@base`; ordinary node identities
and references follow standard JSON-LD base rules. Unknown JSON payloads remain opaque.

Consult `references/authoring-terms.json` for canonical mappings and
`references/specs/authoring/index.md` with its accompanying YAML fixtures for the complete style.
