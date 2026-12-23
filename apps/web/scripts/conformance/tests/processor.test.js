import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Parser, Store } from 'n3';
import { stringify } from 'yaml';
import {
  CORE,
  ED,
  ED_ROOT,
  interpretDocument,
  parseYaml,
  processClosure,
  validateDocument,
  validateShapesBatch,
  loadCatalog,
} from '../processor.js';

const source = 'https://example.com/package/main.yamlld';
const coreContext = ED + 'core.context.jsonld';
const graphContext = [coreContext, ED + 'graph.context.jsonld'];
const doc = (nodes = [], rest = {}) => ({
  '@context': coreContext,
  id: 'urn:document',
  type: 'UJGDocument',
  nodes,
  ...rest,
});
const node = (id) => ({ id, type: 'Node' });
const tripleSet = (rdf) =>
  new Set(
    new Parser({ format: 'N-Quads' })
      .parse(rdf)
      .map((q) => `${q.subject.value} ${q.predicate.value} ${q.object.value}`)
  );

const nested = () =>
  doc(
    [
      {
        id: 'urn:journey',
        type: 'Journey',
        label: 'Checkout',
        entries: [{ id: 'urn:entry', type: 'JourneyEntry', state: 'urn:cart' }],
        defaultEntry: 'urn:entry',
        states: [
          { id: 'urn:cart', type: 'State', label: 'Cart' },
          { id: 'urn:pay', type: 'State', label: 'Payment' },
        ],
        transitions: [{ id: 'urn:continue', type: 'Transition', from: 'urn:cart', to: 'urn:pay' }],
      },
    ],
    { '@context': graphContext }
  );

test('ObservableCondition validates locator and optional collection references and cannot guard a transition', async () => {
  const example = parseYaml(
    await readFile(join(ED_ROOT, 'modules/observability/examples/example-14.yamlld'), 'utf8')
  );
  const find = (input, id) => input.nodes.find((entry) => entry.id === id);
  const adapterLocator = {
    id: '#AdapterLocator',
    type: 'CustomLocator',
    extensions: { 'com.example': { marker: 'rename-option' } },
  };
  const withCustomLocator = structuredClone(example);
  withCustomLocator.nodes.push(adapterLocator);
  find(withCustomLocator, '#RenameCondition').locators.push('#AdapterLocator');

  const customWithContext = structuredClone(example);
  customWithContext.nodes.push({ ...adapterLocator, contextLocators: ['#RenameLocator'] });
  find(customWithContext, '#RenameCondition').locators.push('#AdapterLocator');
  const accessibleWithCustomContext = structuredClone(example);
  accessibleWithCustomContext.nodes.push(adapterLocator);
  find(accessibleWithCustomContext, '#RenameLocator').contextLocators = ['#AdapterLocator'];
  const accessibleWithBadContext = structuredClone(example);
  find(accessibleWithBadContext, '#RenameLocator').contextLocators = ['#FileExperience'];
  const customWithBadContext = structuredClone(example);
  customWithBadContext.nodes.push({ ...adapterLocator, contextLocators: ['#FileExperience'] });
  find(customWithBadContext, '#RenameCondition').locators.push('#AdapterLocator');

  const guarded = (condition) => {
    const input = structuredClone(example);
    const journey = find(input, '#OptionsJourney');
    journey.states.push({ id: '#Other', type: 'State', label: 'Other' });
    journey.transitions = [
      { id: '#Guarded', type: 'Transition', from: '#FileExperience', to: '#Other', condition },
    ];
    input.nodes.push({ id: '#PlainCondition', type: 'Condition' });
    return input;
  };
  const plainGuard = guarded('#PlainCondition');
  const observableGuard = guarded('#RenameCondition');

  const withoutCollection = structuredClone(example);
  delete find(withoutCollection, '#RenameCondition').collection;
  const unresolvedCollection = structuredClone(example);
  find(unresolvedCollection, '#RenameCondition').collection = '#UnknownCollection';
  const wrongCollectionType = structuredClone(example);
  find(wrongCollectionType, '#RenameCondition').collection = '#FileExperience';
  const twoCollections = structuredClone(example);
  twoCollections.nodes.push({
    id: '#OtherCollection',
    type: 'StateCollection',
    memberState: '#FileExperience',
  });
  find(twoCollections, '#RenameCondition').collection = ['#OptionsCollection', '#OtherCollection'];

  const wrongLocatorType = structuredClone(example);
  find(wrongLocatorType, '#RenameLocator').type = 'Condition';
  const missingLocators = structuredClone(example);
  delete find(missingLocators, '#RenameCondition').locators;

  const inputs = [
    example,
    withCustomLocator,
    customWithContext,
    accessibleWithCustomContext,
    accessibleWithBadContext,
    customWithBadContext,
    wrongLocatorType,
    missingLocators,
    plainGuard,
    observableGuard,
    withoutCollection,
    unresolvedCollection,
    wrongCollectionType,
    twoCollections,
  ];
  const closures = await Promise.all(
    inputs.map((input) =>
      processClosure(input, { source: 'https://example.com/ujg/observability/options' })
    )
  );
  const outcomes = await validateShapesBatch(closures);
  assert.deepEqual(
    outcomes.map((result) => result.conforms),
    [true, true, true, true, false, false, false, false, true, false, true, false, false, false],
    outcomes.map((result) => result.report).join('\n')
  );
  for (const index of [4, 5])
    assert.ok(outcomes[index].diagnostics.some((d) => d.property.endsWith('#contextLocators')));
  for (const index of [6, 7])
    assert.ok(outcomes[index].diagnostics.some((d) => d.property.endsWith('#locators')));
  assert.match(outcomes[9].report, /must not be the condition of a transition/);
  for (const index of [11, 12, 13])
    assert.ok(outcomes[index].diagnostics.some((d) => d.property.endsWith('#collection')));

  const catalog = await loadCatalog();
  assert.ok(catalog.modules.get('modules/observability').deps.includes('modules/condition'));
  assert.ok(!catalog.modules.get('modules/condition').deps.includes('modules/observability'));
  assert.ok(!catalog.modules.get('modules/scenario').deps.includes('modules/observability'));
});

test('nested RDF and source membership match an independently specified graph', async () => {
  const result = await interpretDocument(nested(), { source });
  const expected = await readFile(new URL('./checkout.expected.nt', import.meta.url), 'utf8');
  assert.deepEqual(tripleSet(result.rdf), tripleSet(expected));
  assert.deepEqual(result.members, [
    'urn:cart',
    'urn:continue',
    'urn:entry',
    'urn:journey',
    'urn:pay',
  ]);
  assert.equal(
    new Store(new Parser().parse(result.rdf)).countQuads(null, `${CORE}members`, null),
    0
  );
});

test('flat and nested forms have the same domain data and effective membership in both formats', async () => {
  const n = nested();
  const journey = n.nodes[0];
  const flat = structuredClone(n);
  flat.nodes = [
    {
      ...journey,
      entries: ['urn:entry'],
      states: ['urn:cart', 'urn:pay'],
      transitions: ['urn:continue'],
    },
    ...journey.entries,
    ...journey.states,
    ...journey.transitions,
  ];
  const results = await Promise.all(
    [n, flat].flatMap((input) => [
      interpretDocument(JSON.stringify(input), { source }),
      interpretDocument(stringify(input), { source, format: 'yamlld' }),
    ])
  );
  const domain = (result) =>
    new Set([...tripleSet(result.rdf)].filter((t) => !t.includes(` ${CORE}nodes `)));
  for (const result of results) {
    assert.deepEqual(domain(result), domain(results[0]));
    assert.deepEqual(result.members, results[0].members);
  }
  assert.notDeepEqual(tripleSet(results[0].rdf), tripleSet(results[2].rdf));
  const outcomes = await validateShapesBatch(
    await Promise.all([n, flat].map((input) => processClosure(input, { source })))
  );
  assert.ok(
    outcomes.every((r) => r.conforms),
    outcomes.map((r) => r.report).join('\n')
  );
});

test('canonical materializations support fallbacks with different modalities and start locators', async () => {
  const context = [
    coreContext,
    ED + 'graph.context.jsonld',
    ED + 'observability.context.jsonld',
    ED + 'operability.context.jsonld',
  ];
  const make = () => {
    const input = nested();
    input['@context'] = context;
    input.nodes.push(
      {
        id: 'urn:primary',
        type: 'TransitionMaterialization',
        materializationTransition: 'urn:continue',
        materializationModality: 'ujgobservability:keyboard',
        materializationSteps: [{ id: 'urn:primary-step', type: 'ActivationStep' }],
      },
      {
        id: 'urn:fallback',
        type: 'FallbackTransitionMaterialization',
        materializationTransition: 'urn:continue',
        materializationModality: 'ujgobservability:pointer',
        materializationSteps: [{ id: 'urn:fallback-step', type: 'ActivationStep' }],
      },
      {
        id: 'urn:second-fallback',
        type: 'FallbackTransitionMaterialization',
        materializationTransition: 'urn:continue',
        materializationModality: 'ujgobservability:keyboard',
        materializationSteps: [{ id: 'urn:second-fallback-step', type: 'ShortcutStep' }],
      }
    );
    return input;
  };
  const valid = make();
  const withoutFallback = make();
  withoutFallback.nodes.splice(2);
  const orphanFallback = make();
  orphanFallback.nodes.splice(1, 1);
  const duplicatePrimary = make();
  duplicatePrimary.nodes.push({
    ...structuredClone(duplicatePrimary.nodes[1]),
    id: 'urn:other-primary',
    materializationSteps: [{ id: 'urn:other-primary-step', type: 'ActivationStep' }],
  });
  const dualTyped = make();
  dualTyped.nodes[2].type = ['TransitionMaterialization', 'FallbackTransitionMaterialization'];
  const withStarts = (canonicalStart, fallbackStart) => {
    const input = make();
    input.nodes.push(
      { id: 'urn:start-a', type: 'AccessibleLocator', role: 'button' },
      { id: 'urn:start-b', type: 'AccessibleLocator', role: 'button' }
    );
    if (canonicalStart) input.nodes[1].materializationStartLocator = canonicalStart;
    if (fallbackStart) {
      input.nodes[2].materializationStartLocator = fallbackStart;
      input.nodes[3].materializationStartLocator = fallbackStart;
    }
    return input;
  };

  const outcomes = await validateShapesBatch(
    await Promise.all(
      [
        valid,
        withoutFallback,
        orphanFallback,
        duplicatePrimary,
        dualTyped,
        withStarts(undefined, 'urn:start-a'),
        withStarts('urn:start-a'),
        withStarts('urn:start-a', 'urn:start-b'),
      ].map((input) => processClosure(input, { source }))
    )
  );
  assert.deepEqual(
    outcomes.map((result) => result.conforms),
    [true, true, false, false, false, true, true, true],
    outcomes.map((result) => result.report).join('\n')
  );
  assert.match(outcomes[2].report, /requires a TransitionMaterialization/);
  assert.match(outcomes[3].report, /at most one TransitionMaterialization/);
  assert.match(outcomes[4].report, /must not be both/);
});

test('AdjacentTransition canonical uniqueness and fallback correspondence distinguish directions', async () => {
  const make = () => {
    const input = nested();
    input['@context'] = [
      coreContext,
      ED + 'graph.context.jsonld',
      ED + 'observability.context.jsonld',
      ED + 'operability.context.jsonld',
    ];
    input.nodes[0].transitions[0].type = 'AdjacentTransition';
    const materialization = (id, type, direction) => ({
      id,
      type,
      materializationTransition: 'urn:continue',
      materializationDirection: `ujgoperability:${direction}`,
      materializationModality: 'ujgobservability:keyboard',
      materializationSteps: [{ id: `${id}-step`, type: 'ActivationStep' }],
    });
    input.nodes.push(
      materialization('urn:forward', 'TransitionMaterialization', 'forward'),
      materialization('urn:backward', 'TransitionMaterialization', 'backward'),
      {
        ...materialization(
          'urn:backward-fallback',
          'FallbackTransitionMaterialization',
          'backward'
        ),
        materializationModality: 'ujgobservability:pointer',
        materializationStartLocator: 'urn:start',
      },
      {
        ...materialization('urn:forward-fallback', 'FallbackTransitionMaterialization', 'forward'),
        materializationModality: 'ujgobservability:pointer',
        materializationStartLocator: 'urn:start',
      },
      { id: 'urn:start', type: 'AccessibleLocator', role: 'button' }
    );
    return input;
  };
  const valid = make();
  const duplicateDirection = make();
  duplicateDirection.nodes[2].materializationDirection = 'ujgoperability:forward';
  const orphanDirection = make();
  orphanDirection.nodes.splice(2, 1);
  const outcomes = await validateShapesBatch(
    await Promise.all(
      [valid, duplicateDirection, orphanDirection].map((input) => processClosure(input, { source }))
    )
  );
  assert.deepEqual(
    outcomes.map((result) => result.conforms),
    [true, false, false],
    outcomes.map((result) => result.report).join('\n')
  );
  assert.match(outcomes[1].report, /at most one TransitionMaterialization/);
  assert.match(outcomes[2].report, /same direction/);
});

test('canonical uniqueness distinguishes modality and start references in each direction', async () => {
  const cases = [
    {
      name: 'different modalities',
      second: { materializationModality: 'ujgobservability:pointer' },
    },
    {
      name: 'different locator references with identical descriptions',
      first: { materializationStartLocator: 'urn:start-a' },
      second: { materializationStartLocator: 'urn:start-b' },
    },
    { name: 'omitted and declared start', second: { materializationStartLocator: 'urn:start-a' } },
    { name: 'declared and omitted start', first: { materializationStartLocator: 'urn:start-a' } },
    {
      name: 'same declared start',
      first: { materializationStartLocator: 'urn:start-a' },
      second: { materializationStartLocator: 'urn:start-a' },
      conforms: false,
    },
    { name: 'same omitted start', conforms: false },
  ];
  const inputs = [undefined, 'forward', 'backward'].flatMap((direction) =>
    cases.map(({ name, first, second, conforms = true }) => {
      const input = nested();
      input['@context'] = [
        ...graphContext,
        ED + 'observability.context.jsonld',
        ED + 'operability.context.jsonld',
      ];
      if (direction) input.nodes[0].transitions[0].type = 'AdjacentTransition';
      input.nodes.push(
        { id: 'urn:start-a', type: 'AccessibleLocator', role: 'button' },
        { id: 'urn:start-b', type: 'AccessibleLocator', role: 'button' },
        ...[first, second].map((properties, index) => ({
          id: `urn:canonical:${index}`,
          type: 'TransitionMaterialization',
          materializationTransition: 'urn:continue',
          materializationModality: 'ujgobservability:keyboard',
          ...(direction && { materializationDirection: `ujgoperability:${direction}` }),
          materializationSteps: [{ id: `urn:step:${index}`, type: 'ActivationStep' }],
          ...properties,
        }))
      );
      return { input, conforms, name: `${direction || 'Transition'}: ${name}` };
    })
  );
  const otherTransition = structuredClone(inputs[5].input);
  otherTransition.nodes[0].transitions.push({
    id: 'urn:return',
    type: 'Transition',
    from: 'urn:pay',
    to: 'urn:cart',
  });
  otherTransition.nodes.at(-1).materializationTransition = 'urn:return';
  inputs.push({ input: otherTransition, conforms: true, name: 'different transition references' });

  const outcomes = await validateShapesBatch(
    await Promise.all(inputs.map(({ input }) => processClosure(input, { source })))
  );
  outcomes.forEach((result, index) => {
    assert.equal(
      result.conforms,
      inputs[index].conforms,
      `${inputs[index].name}\n${result.report}`
    );
    if (!inputs[index].conforms)
      assert.match(result.report, /at most one TransitionMaterialization/);
  });
});

test('canonical uniqueness and fallback correspondence compare source State references', async () => {
  const make = (kind) => {
    const input = nested();
    input['@context'] = [
      ...graphContext,
      ED + 'observability.context.jsonld',
      ED + 'operability.context.jsonld',
    ];
    const journey = input.nodes[0];
    if (kind === 'entry') {
      journey.transitions[0].id = 'urn:local-transition';
      for (const state of journey.states) state.toEntryTransitions = ['urn:continue'];
      input.nodes.push(
        { id: 'urn:continue', type: 'OutgoingTransition', toEntry: 'urn:target-entry' },
        {
          id: 'urn:target-journey',
          type: 'Journey',
          label: 'Target',
          entries: [{ id: 'urn:target-entry', type: 'JourneyEntry', state: 'urn:target' }],
          defaultEntry: 'urn:target-entry',
          states: [{ id: 'urn:target', type: 'State', label: 'Target' }],
        }
      );
      return { input, states: ['urn:cart', 'urn:pay'] };
    }
    journey.states = journey.states.map((state) => ({
      ...state,
      type: 'CompositeState',
      subjourneys: [
        {
          id: `${state.id}:journey`,
          type: 'Journey',
          label: `${state.label} details`,
          entries: [{ id: `${state.id}:entry`, type: 'JourneyEntry', state: `${state.id}:a` }],
          defaultEntry: `${state.id}:entry`,
          states: ['a', 'b'].map((suffix) => ({
            id: `${state.id}:${suffix}`,
            type: 'State',
            label: suffix,
          })),
          transitions: [
            {
              id: `${state.id}:transition`,
              type: 'Transition',
              from: `${state.id}:a`,
              to: `${state.id}:b`,
            },
          ],
        },
      ],
    }));
    if (kind !== 'Transition') journey.transitions[0].type = 'AdjacentTransition';
    const sourceState = kind === 'backward' ? 'urn:pay' : 'urn:cart';
    return { input, states: [`${sourceState}:a`, `${sourceState}:b`] };
  };
  // Distinct references remain distinct even when the general materialization also applies.
  const cases = [
    { name: 'distinct canonical contexts', canonicals: [0, 1, undefined], conforms: true },
    { name: 'duplicate canonical context', canonicals: [0, 0], conforms: false },
    { name: 'matching fallback', canonicals: [0], fallback: 0, conforms: true },
    { name: 'different source State', canonicals: [0], fallback: 1, conforms: false },
    {
      name: 'omitted canonical source State',
      canonicals: [undefined],
      fallback: 0,
      conforms: false,
    },
    {
      name: 'omitted fallback source State',
      canonicals: [0],
      fallback: undefined,
      conforms: false,
    },
  ];
  const inputs = ['entry', 'Transition', 'forward', 'backward'].flatMap((kind) =>
    cases.map((scenario) => {
      const { input, states } = make(kind);
      const materialization = (id, type, state) => ({
        id,
        type,
        materializationTransition: 'urn:continue',
        materializationModality: 'ujgobservability:keyboard',
        materializationSteps: [{ id: `${id}:step`, type: 'ActivationStep' }],
        ...(state !== undefined && { materializationSourceState: states[state] }),
        ...(['forward', 'backward'].includes(kind) && {
          materializationDirection: `ujgoperability:${kind}`,
        }),
      });
      input.nodes.push(
        ...scenario.canonicals.map((state, index) =>
          materialization(`urn:canonical:${index}`, 'TransitionMaterialization', state)
        )
      );
      if ('fallback' in scenario)
        input.nodes.push(
          materialization('urn:fallback', 'FallbackTransitionMaterialization', scenario.fallback)
        );
      return { ...scenario, input, name: `${kind}: ${scenario.name}`, kind };
    })
  );
  const outcomes = await validateShapesBatch(
    await Promise.all(inputs.map(({ input }) => processClosure(input, { source })))
  );
  outcomes.forEach((result, index) => {
    const scenario = inputs[index];
    assert.equal(result.conforms, scenario.conforms, `${scenario.name}\n${result.report}`);
    if (!scenario.conforms) {
      assert.match(
        result.report,
        'fallback' in scenario
          ? /requires a TransitionMaterialization/
          : /at most one TransitionMaterialization/
      );
      if ('fallback' in scenario && ['forward', 'backward'].includes(scenario.kind)) {
        assert.match(result.report, /same direction, materializationSourceState/);
      }
    }
  });
});

test('canonical uniqueness and fallback correspondence include the endpoint locators', async () => {
  const locator = (id) => ({ id, type: 'AccessibleLocator', role: 'tabpanel' });
  const materialization = (id, type, source, destination, direction) => ({
    id,
    type,
    materializationTransition: 'urn:continue',
    materializationModality: 'ujgobservability:keyboard',
    materializationSteps: [{ id: `${id}-step`, type: 'ActivationStep' }],
    ...(source && { materializationSourceLocator: source }),
    ...(destination && { materializationDestinationLocator: destination }),
    ...(direction && { materializationDirection: `ujgoperability:${direction}` }),
  });
  const canonical = (id, ...rest) => materialization(id, 'TransitionMaterialization', ...rest);
  const fallback = (id, ...rest) =>
    materialization(id, 'FallbackTransitionMaterialization', ...rest);
  const make = (materializations, transitionType = 'Transition') => {
    const input = nested();
    input['@context'] = [
      coreContext,
      ED + 'graph.context.jsonld',
      ED + 'observability.context.jsonld',
      ED + 'operability.context.jsonld',
    ];
    input.nodes[0].transitions[0].type = transitionType;
    input.nodes.push(locator('urn:a'), locator('urn:b'), locator('urn:c'), ...materializations);
    return input;
  };

  const inputs = [
    // Each combination of references, including omitted ones, is its own canonical slot.
    make([
      canonical('urn:general'),
      fallback('urn:general-fallback'),
      canonical('urn:a-b', 'urn:a', 'urn:b'),
      fallback('urn:a-b-fallback', 'urn:a', 'urn:b'),
      canonical('urn:a-c', 'urn:a', 'urn:c'),
      canonical('urn:a-any', 'urn:a'),
      canonical('urn:any-b', undefined, 'urn:b'),
    ]),
    make([canonical('urn:one', 'urn:a', 'urn:b'), canonical('urn:two', 'urn:a', 'urn:b')]),
    make([canonical('urn:one', 'urn:a'), canonical('urn:two', 'urn:a')]),
    make([canonical('urn:general'), fallback('urn:restricted', 'urn:a', 'urn:b')]),
    make([canonical('urn:restricted', 'urn:a', 'urn:b'), fallback('urn:general')]),
    make([canonical('urn:source-only', 'urn:a'), fallback('urn:both', 'urn:a', 'urn:b')]),
    make(
      [
        canonical('urn:forward', 'urn:a', 'urn:b', 'forward'),
        canonical('urn:backward', undefined, undefined, 'backward'),
        fallback('urn:wrong-direction', 'urn:a', 'urn:b', 'backward'),
      ],
      'AdjacentTransition'
    ),
  ];
  const differentTransition = make([canonical('urn:primary'), fallback('urn:other-transition')]);
  differentTransition.nodes[0].transitions.push({
    id: 'urn:return',
    type: 'Transition',
    from: 'urn:pay',
    to: 'urn:cart',
  });
  differentTransition.nodes.at(-1).materializationTransition = 'urn:return';
  inputs.push(differentTransition);
  const outcomes = await validateShapesBatch(
    await Promise.all(inputs.map((input) => processClosure(input, { source })))
  );
  assert.deepEqual(
    outcomes.map((result) => result.conforms),
    [true, false, false, false, false, false, false, false],
    outcomes.map((result) => result.report).join('\n')
  );
  for (const index of [1, 2])
    assert.match(outcomes[index].report, /at most one TransitionMaterialization/);
  for (const index of [3, 4, 5, 7])
    assert.match(outcomes[index].report, /requires a TransitionMaterialization/);
  assert.match(outcomes[6].report, /same direction/);
});

test('movements from or to a collection member require the matching endpoint locators', async () => {
  const locator = (id) => ({ id, type: 'AccessibleLocator', role: 'tabpanel' });
  const step = (id) => [{ id: `${id}-step`, type: 'ActivationStep' }];
  // Vertices: #row is the member (a CompositeState with a nested journey); #list is not a member.
  const make = (transition, endpoints = {}, extra = {}) => {
    const id = 'urn:materialization';
    const entryTransition = transition.type === 'InvokingTransition';
    return {
      '@context': [
        coreContext,
        ED + 'graph.context.jsonld',
        ED + 'observability.context.jsonld',
        ED + 'operability.context.jsonld',
      ],
      id: 'urn:document',
      type: 'UJGDocument',
      nodes: [
        {
          id: 'urn:journey',
          type: 'Journey',
          label: 'Mail',
          entries: [{ id: 'urn:entry', type: 'JourneyEntry', state: 'urn:list' }],
          defaultEntry: 'urn:entry',
          states: [
            {
              id: 'urn:list',
              type: 'State',
              label: 'List',
              ...(extra.listedByList && { toEntryTransitions: ['urn:move'] }),
            },
            'urn:row',
          ],
          transitions: [
            {
              id: 'urn:open-row',
              type: 'Transition',
              from: 'urn:list',
              to: 'urn:row',
              command: { id: 'urn:open-command', type: 'Command', label: 'Open row' },
            },
            ...(entryTransition || extra.member || extra.nested ? [] : ['urn:move']),
          ],
        },
        {
          id: 'urn:row',
          type: 'CompositeState',
          label: 'Row',
          subjourneys: [
            {
              id: 'urn:row-journey',
              type: 'Journey',
              label: 'Row details',
              entries: [{ id: 'urn:row-entry', type: 'JourneyEntry', state: 'urn:closed' }],
              defaultEntry: 'urn:row-entry',
              states: [
                {
                  id: 'urn:closed',
                  type: 'State',
                  label: 'Closed',
                  ...(entryTransition && { toEntryTransitions: ['urn:move'] }),
                },
                { id: 'urn:open', type: 'State', label: 'Open' },
              ],
              transitions: [
                { id: 'urn:expand', type: 'Transition', from: 'urn:closed', to: 'urn:open' },
                ...(extra.nested ? ['urn:move'] : []),
              ],
            },
          ],
        },
        {
          id: 'urn:rows',
          type: 'StateCollection',
          label: 'Rows',
          memberState: 'urn:row',
          memberTransitions: [
            { id: 'urn:neighbors', type: 'AdjacentTransition', from: 'urn:row', to: 'urn:row' },
            ...(extra.member ? ['urn:move'] : []),
          ],
        },
        {
          id: 'urn:help-journey',
          type: 'Journey',
          label: 'Help',
          entries: [{ id: 'urn:help-entry', type: 'JourneyEntry', state: 'urn:help' }],
          defaultEntry: 'urn:help-entry',
          states: [{ id: 'urn:help', type: 'State', label: 'Help' }],
          exits: [{ id: 'urn:help-exit', type: 'JourneyExit', label: 'Closed' }],
          transitions: [
            { id: 'urn:close', type: 'Transition', from: 'urn:help', to: 'urn:help-exit' },
          ],
        },
        { id: 'urn:move', ...transition },
        locator('urn:a'),
        locator('urn:b'),
        {
          id,
          type: 'TransitionMaterialization',
          materializationTransition: 'urn:move',
          materializationModality: 'ujgobservability:keyboard',
          materializationSteps: step(id),
          ...(endpoints.source && { materializationSourceLocator: 'urn:a' }),
          ...(endpoints.destination && { materializationDestinationLocator: 'urn:b' }),
          ...(endpoints.direction && {
            materializationDirection: `ujgoperability:${endpoints.direction}`,
          }),
          ...(endpoints.sourceState && { materializationSourceState: endpoints.sourceState }),
        },
      ],
    };
  };
  const transition = (from, to) => ({ type: 'Transition', from, to });
  const neighbors = (from, to) => ({ type: 'AdjacentTransition', from, to });
  const invoke = { type: 'InvokingTransition', toEntry: 'urn:help-entry' };
  const both = { source: true, destination: true };
  const member = { member: true };

  const cases = [
    // Member movement: both ends are members.
    [true, make(neighbors('urn:row', 'urn:row'), { ...both, direction: 'forward' }, member)],
    [false, make(neighbors('urn:row', 'urn:row'), { source: true, direction: 'forward' }, member)],
    [
      false,
      make(neighbors('urn:row', 'urn:row'), { destination: true, direction: 'backward' }, member),
    ],
    // Entering needs the destination, leaving needs the source.
    [true, make(transition('urn:list', 'urn:row'), { destination: true })],
    [false, make(transition('urn:list', 'urn:row'), { source: true })],
    [true, make(transition('urn:row', 'urn:list'), { source: true })],
    [false, make(transition('urn:row', 'urn:list'), { destination: true })],
    // Direction decides which vertex is the source.
    [true, make(neighbors('urn:row', 'urn:list'), { destination: true, direction: 'backward' })],
    [false, make(neighbors('urn:row', 'urn:list'), { source: true, direction: 'backward' })],
    // Movement inside a composite member depends on the member.
    [true, make(transition('urn:closed', 'urn:open'), both, { nested: true })],
    [false, make(transition('urn:closed', 'urn:open'), {}, { nested: true })],
    // Entry transitions start at the listing State, or at the named source State.
    [true, make(invoke, { source: true })],
    [false, make(invoke)],
    [false, make(invoke, {}, { listedByList: true })],
    [true, make(invoke, { sourceState: 'urn:list' }, { listedByList: true })],
  ];
  const outcomes = await validateShapesBatch(
    await Promise.all(cases.map(([, input]) => processClosure(input, { source })))
  );
  assert.deepEqual(
    outcomes.map((result) => result.conforms),
    cases.map(([expected]) => expected),
    outcomes.map((result, index) => `${index}: ${result.report}`).join('\n')
  );
});

test('reference-only roots, index metadata, and opaque JSON never create membership', async () => {
  const input = doc([
    { id: 'urn:external' },
    { id: 'urn:indexed', '@index': 'tag' },
    { ...node('urn:local'), extensions: { 'com.example': { id: 'urn:hidden', type: 'State' } } },
  ]);
  assert.deepEqual((await interpretDocument(input, { source })).members, ['urn:local']);
});

test('graph and included wrappers are traversed; definitions under reverse properties retain their provenance', async () => {
  const input = {
    '@context': [coreContext, { link: { '@id': 'https://example.com/link', '@type': '@id' } }],
    '@graph': [
      doc([], { '@context': undefined }),
      {
        ...node('urn:a'),
        '@included': [node('urn:included')],
        '@reverse': { link: { id: 'urn:referenced' } },
      },
    ],
  };
  delete input['@graph'][0]['@context'];
  const result = await interpretDocument(input, { source });
  assert.deepEqual(result.members, ['urn:a', 'urn:included']);
  assert.ok(result.rdf.includes('<urn:referenced> <https://example.com/link> <urn:a>'));
});

test('empty assertions and reference-only nodes with context do not define nodes', async () => {
  const input = doc([{ id: 'urn:empty', extensions: null }]);
  // Core requires extension objects, including when a JSON-LD processor would discard null.
  await assert.rejects(interpretDocument(input, { source }), /extensions/);
  const empty = doc([{ id: 'urn:empty', '@type': [], '@context': {} }]);
  assert.deepEqual((await interpretDocument(empty, { source })).members, []);
});

test('source imports are normalized independently from semantic @base', async () => {
  const input = doc([node('#local')], {
    '@context': [coreContext, { '@base': 'https://identity.example/flow/' }],
    id: '',
    imports: ['./shared.jsonld', { id: '../common.yamlld' }],
  });
  const result = await interpretDocument(input, { source });
  assert.equal(result.id, 'https://identity.example/flow/');
  assert.deepEqual(result.members, ['https://identity.example/flow/#local']);
  assert.deepEqual(result.imports.sort(), [
    'https://example.com/common.yamlld',
    'https://example.com/package/shared.jsonld',
  ]);
  assert.ok(result.rdf.includes('<https://example.com/package/shared.jsonld>'));
});

test('external artifacts remain references with each module’s declared resolution base', async () => {
  const input = doc(
    [
      { id: 'urn:tokens', type: 'TokenSource', source: { id: './tokens.json' } },
      { id: 'urn:schema', type: 'DataSchema', dataSchemaSource: './schema.json' },
    ],
    {
      '@context': [
        coreContext,
        ED + 'design-system.context.jsonld',
        ED + 'data-contract.context.jsonld',
        { '@base': 'https://identity.example/' },
      ],
    }
  );
  const result = await interpretDocument(input, { source });
  assert.ok(result.rdf.includes('<https://example.com/package/tokens.json>'));
  assert.ok(result.rdf.includes('<https://identity.example/schema.json>'));
  assert.deepEqual(result.members, ['urn:schema', 'urn:tokens']);
  for (const [index, property] of [
    [0, 'source'],
    [1, 'dataSchemaSource'],
  ]) {
    const invalid = structuredClone(input);
    invalid.nodes[index][property] = { id: 'urn:external', type: 'Node' };
    await assert.rejects(interpretDocument(invalid, { source }), /only IRI references/);
  }
  const expandedImport = doc([], { [CORE + 'imports']: [{ '@id': './shared.jsonld' }] });
  assert.deepEqual((await interpretDocument(expandedImport, { source })).imports, [
    'https://example.com/package/shared.jsonld',
  ]);
});

test('file imports preserve byte validation and determine format from the URL path', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'ujg-import-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const location = pathToFileURL(join(directory, 'root.yamlld')).href;
  await writeFile(join(directory, 'shared.jsonld'), JSON.stringify(doc([node('urn:local')])));
  const result = await processClosure(doc([], { imports: ['./shared.jsonld?version=1'] }), {
    source: location,
  });
  assert.deepEqual(result.sources[1].members, ['urn:local']);
  await writeFile(join(directory, 'bad.yamlld'), new Uint8Array([0xff]));
  await assert.rejects(
    processClosure(doc([], { imports: ['./bad.yamlld'] }), { source: location }),
    /UTF-8/
  );
  await assert.rejects(
    processClosure(doc([], { imports: ['./unknown.txt'] }), { source: location }),
    /Cannot determine serialization/
  );
});

test('mixed recursive imports terminate cycles and keep references out of local membership', async () => {
  const importedSource = 'https://example.com/package/shared.jsonld';
  let calls = 0;
  const root = doc([{ id: 'urn:imported' }], { imports: ['./shared.jsonld'] });
  const imported = doc([node('urn:imported')], { id: 'urn:shared', imports: ['./main.yamlld'] });
  const result = await processClosure(stringify(root), {
    source,
    format: 'yamlld',
    loadResource: async (url) => {
      calls++;
      assert.equal(url, importedSource);
      return { input: JSON.stringify(imported), format: 'jsonld' };
    },
  });
  assert.equal(calls, 1);
  assert.equal(result.sources.length, 2);
  assert.deepEqual(result.sources[0].members, []);
  assert.deepEqual(result.sources[1].members, ['urn:imported']);
});

test('missing imports and unsupported imported formats produce incomplete results', async () => {
  const root = doc([], { imports: ['shared.yamlld'] });
  const missing = await validateDocument(root, { source });
  assert.equal(missing.incomplete, true);
  assert.equal(missing.diagnostics[0].stage, 'imports');
  const unsupported = await validateDocument(root, {
    source,
    formats: ['jsonld'],
    loadResource: async () => ({ input: stringify(doc()), format: 'yamlld' }),
  });
  assert.equal(unsupported.incomplete, true);
  assert.equal(unsupported.diagnostics[0].stage, 'capability');
});

test('authored inventory errors survive processing and cannot be repaired by membership derivation', async () => {
  for (const input of [
    doc(['urn:literal']),
    doc([{ type: 'Node' }]),
    doc([{ id: '_:blank', type: 'Node' }]),
    doc([], { members: ['urn:forged'] }),
  ]) {
    const result = await validateDocument(input, { source });
    assert.equal(result.conforms, false);
    assert.notEqual(result.diagnostics[0].stage, 'shacl');
  }
});

test('exactly one authored document root is required before ontology/import composition', async () => {
  await assert.rejects(
    interpretDocument({ '@context': coreContext, ...node('urn:only-node') }, { source }),
    /exactly one/
  );
  await assert.rejects(
    interpretDocument([doc(), doc([], { id: 'urn:second' })], { source }),
    /exactly one/
  );
});

test('retired compact names and RDF property IRIs have no current vocabulary interpretation', async () => {
  await assert.rejects(
    interpretDocument(doc([{ id: 'urn:s', type: 'Node', stateRef: 'urn:target' }]), { source }),
    /Unmapped compact property/
  );
  await assert.rejects(
    interpretDocument(
      doc([{ id: 'urn:s', type: 'Node', [ED + 'graph#stateRef']: { id: 'urn:target' } }]),
      { source }
    ),
    /Undeclared UJG term/
  );
  await assert.rejects(
    interpretDocument(
      doc([{ id: 'urn:journey', type: 'Journey', defaultExit: 'urn:exit' }], {
        '@context': graphContext,
      }),
      { source }
    ),
    /Unmapped compact property/
  );
});

test('YAML aliases resolve by value without introducing identity or order', async () => {
  const yaml = `"@context": ${coreContext}\nid: urn:document\ntype: UJGDocument\nnodes:\n  - id: &same urn:shared\n    type: Node\n  - id: *same\n`;
  const result = await interpretDocument(yaml, { source, format: 'yamlld' });
  assert.deepEqual(result.members, ['urn:shared']);
  assert.equal(parseYaml('date: 2026-11-27\nflag: yes\n').date, '2026-11-27');
  assert.equal(parseYaml('flag: yes\n').flag, 'yes');
});

test('invalid YAML streams, cycles, keys, tags, scalars, and duplicate keys are rejected', () => {
  for (const invalid of [
    '',
    'a: 1\n---\nb: 2',
    'a: &a { b: *a }',
    'true: value',
    'a: .nan',
    'a: !!timestamp 2026-11-27',
    'a: 1\na: 2',
  ])
    assert.throws(() => parseYaml(invalid), undefined, invalid);
});

test('StateCollection membership is checked in one source scope, even with repeated document IDs', async () => {
  const state = { id: 'urn:member', type: 'State', label: 'Rows' };
  const move = { id: 'urn:move', type: 'Transition', from: 'urn:member', to: 'urn:member' };
  const collection = {
    id: 'urn:collection',
    type: 'StateCollection',
    memberState: 'urn:member',
    memberTransitions: ['urn:move'],
  };
  const journey = {
    id: 'urn:journey',
    type: 'Journey',
    states: ['urn:member'],
    entries: [{ id: 'urn:entry', type: 'JourneyEntry', state: 'urn:member' }],
  };
  const local = doc([state, move, collection, journey], { '@context': graphContext });
  const split = doc([move, collection], { '@context': graphContext, imports: ['shared.jsonld'] });
  const other = doc([state, journey], { '@context': graphContext }); // same semantic document id, separate source
  const closures = [
    await processClosure(local, { source }),
    await processClosure(split, {
      source,
      loadResource: async () => ({ input: other, format: 'jsonld' }),
    }),
  ];
  const [yes, no] = await validateShapesBatch(closures);
  assert.equal(yes.conforms, true, yes.report);
  assert.equal(no.conforms, false);
  assert.match(no.report, /effective membership/);
});

test('only a StateCollection may declare emptyState', async () => {
  const rows = { id: 'urn:rows', type: 'State', label: 'Rows' };
  const empty = { id: 'urn:empty', type: 'State', label: 'Empty' };
  const journey = {
    id: 'urn:journey',
    type: 'Journey',
    states: ['urn:rows', 'urn:empty'],
    entries: [{ id: 'urn:entry', type: 'JourneyEntry', state: 'urn:collection' }],
  };
  const move = { id: 'urn:next', type: 'AdjacentTransition', from: 'urn:collection', to: 'urn:collection' };
  const collection = {
    id: 'urn:collection',
    type: 'StateCollection',
    memberState: ['urn:rows'],
    emptyState: 'urn:empty',
    memberTransitions: ['urn:next'],
  };
  const misplaced = { ...rows, emptyState: 'urn:empty' };
  const valid = doc([rows, empty, journey, move, collection], { '@context': graphContext });
  const invalid = doc([misplaced, empty, journey, move, collection], { '@context': graphContext });
  const closures = [
    await processClosure(valid, { source }),
    await processClosure(invalid, { source }),
  ];
  const [yes, no] = await validateShapesBatch(closures);
  assert.equal(yes.conforms, true, yes.report);
  assert.equal(no.conforms, false);
  assert.match(no.report, /Only a StateCollection declares emptyState/);
});

test('compatible partial definitions merge, while module cardinality conflicts fail SHACL', async () => {
  const input = nested();
  input.nodes.push({ id: 'urn:cart', label: 'A different label' });
  const result = await validateDocument(input, { source });
  assert.equal(result.conforms, false);
  assert.equal(result.diagnostics[0].stage, 'shacl');
});

test('all active modules compose under the same semantic mapping', async () => {
  const catalog = await loadCatalog();
  const contexts = [...catalog.contexts.keys()].filter((url) => !url.endsWith('/context.jsonld'));
  const result = await interpretDocument(doc([node('urn:local')], { '@context': contexts }), {
    source,
  });
  assert.deepEqual(result.members, ['urn:local']);
});

test('invalid embedded node types remain module validation failures', async () => {
  const input = nested();
  input.nodes[0].states[0].type = 'Command';
  const result = await validateDocument(input, { source });
  assert.equal(result.conforms, false);
  assert.equal(result.diagnostics[0].stage, 'shacl');
});

test('redirect aliases share one retrieved source without changing its semantic base', async () => {
  const root = doc([], { imports: ['alias.jsonld', 'final.jsonld'] });
  let calls = 0;
  const result = await processClosure(root, {
    source,
    loadResource: async (url) => {
      calls++;
      assert.equal(url, 'https://example.com/package/alias.jsonld');
      return {
        source: 'https://example.com/package/final.jsonld',
        format: 'jsonld',
        input: doc([node('#local')], {
          '@context': [coreContext, { '@base': 'https://semantic.example/' }],
          id: 'urn:redirected',
        }),
      };
    },
  });
  assert.equal(calls, 1);
  assert.equal(result.sources.length, 2);
  assert.equal(result.sources[1].source, 'https://example.com/package/final.jsonld');
  assert.deepEqual(result.sources[1].members, ['https://semantic.example/#local']);
});

test('invalid UTF-8 and document-only properties on modeled nodes are source failures', async () => {
  await assert.rejects(
    interpretDocument(new Uint8Array([0xff]), { source, format: 'yamlld' }),
    /UTF-8/
  );
  await assert.rejects(
    interpretDocument(doc([{ ...node('urn:bad'), imports: ['#other'] }]), { source }),
    /UJGDocument root/
  );
});

test('declared Domain Model extensions are schema-checked even under graph wrappers', async () => {
  const payload = {
    '@context': coreContext,
    '@graph': [
      doc([], {
        '@context': undefined,
        extensions: { 'org.openuji.domain-model': { id: 'urn:incomplete' } },
      }),
    ],
  };
  delete payload['@graph'][0]['@context'];
  const result = await validateDocument(payload, { source, modules: ['extensions/domain-model'] });
  assert.equal(result.conforms, false);
  assert.equal(result.diagnostics[0].stage, 'extension');
});

// ApplicationTransition: an application-driven specialization of Transition.
const GRAPH = 'https://ujg.specs.openuji.org/ed/ns/graph#';
const appStates = ['urn:form', 'urn:pending', 'urn:results', 'urn:error'];
const appDoc = (transitions, { nodes = [], context = graphContext, journey = {}, states } = {}) => {
  // List only the States the Journey uses, so its unused-State warning stays quiet.
  const used = new Set(['urn:form']);
  for (const t of transitions) for (const v of [t.from, t.to]) if (appStates.includes(v)) used.add(v);
  return doc(
    [
      {
        id: 'urn:journey',
        type: 'Journey',
        label: 'Search',
        entries: [{ id: 'urn:entry', type: 'JourneyEntry', state: 'urn:form' }],
        defaultEntry: 'urn:entry',
        states: states ?? appStates.filter((id) => used.has(id)),
        transitions: transitions.map((t) => t.id),
        ...journey,
      },
      ...appStates.map((id) => ({ id, type: 'State', label: id.slice(4) })),
      ...transitions,
      ...nodes,
    ],
    { '@context': context }
  );
};
const appStep = (id, from, to, rest = {}) => ({
  id,
  type: 'ApplicationTransition',
  from,
  to,
  ...rest,
});
const userStep = (id, from, to) => ({
  id,
  type: 'Transition',
  from,
  to,
  command: { id: `${id}:command`, type: 'Command', label: id },
});
const appOutcomes = async (inputs) =>
  validateShapesBatch(await Promise.all(inputs.map((input) => processClosure(input, { source }))));

test('ApplicationTransition validates as a directed Transition without a redundant Transition type', async () => {
  const search = [
    userStep('urn:search', 'urn:form', 'urn:pending'),
    appStep('urn:completed', 'urn:pending', 'urn:results'),
    appStep('urn:failed', 'urn:pending', 'urn:error'),
    userStep('urn:retry', 'urn:error', 'urn:pending'),
  ];
  const expiring = appDoc(
    [
      appStep('urn:expires', 'urn:pending', 'urn:form'),
      userStep('urn:undo', 'urn:pending', 'urn:results'),
    ]
  );
  const outcomes = await appOutcomes([
    appDoc([appStep('urn:completed', 'urn:pending', 'urn:results')]),
    appDoc(search),
    expiring,
  ]);
  outcomes.forEach((result) => assert.equal(result.conforms, true, result.report));
  // The document types the node only as ApplicationTransition, and validation still treats it as a Transition.
  const types = tripleSet((await interpretDocument(appDoc(search.slice(1, 2)), { source })).rdf);
  const type = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
  assert.ok(types.has(`urn:completed ${type} ${GRAPH}ApplicationTransition`));
  assert.ok(!types.has(`urn:completed ${type} ${GRAPH}Transition`));
});

test('ApplicationTransition may enter a CompositeState, with or without selecting a child entry', async () => {
  const nodes = [
    {
      id: 'urn:composite',
      type: 'CompositeState',
      label: 'Results',
      subjourneys: ['urn:list'],
    },
    {
      id: 'urn:list',
      type: 'Journey',
      label: 'List',
      entries: [
        { id: 'urn:list-entry', type: 'JourneyEntry', state: 'urn:row' },
        { id: 'urn:other-entry', type: 'JourneyEntry', state: 'urn:other-row' },
      ],
      defaultEntry: 'urn:list-entry',
      states: ['urn:row', 'urn:other-row'],
      transitions: ['urn:row-to-other'],
    },
    { id: 'urn:row', type: 'State', label: 'Row' },
    { id: 'urn:other-row', type: 'State', label: 'Other row' },
    { id: 'urn:row-to-other', type: 'Transition', from: 'urn:row', to: 'urn:other-row' },
  ];
  const make = (rest = {}) =>
    appDoc([appStep('urn:completed', 'urn:pending', 'urn:composite', rest)], {
      nodes,
      states: ['urn:form', 'urn:pending', 'urn:composite'],
    });
  const outcomes = await appOutcomes([
    make(),
    make({ toEntry: 'urn:other-entry' }),
    make({ toEntry: 'urn:missing-entry' }),
  ]);
  assert.equal(outcomes[0].conforms, true, outcomes[0].report);
  assert.equal(outcomes[1].conforms, true, outcomes[1].report);
  assert.equal(outcomes[2].conforms, false);
  assert.match(outcomes[2].report, /toEntry of a parent transition/);
});

test('ApplicationTransition declares no command and no fromExit', async () => {
  const withCommand = appDoc([
    appStep('urn:completed', 'urn:pending', 'urn:results', {
      command: { id: 'urn:command', type: 'Command', label: 'Finish' },
    }),
  ]);
  const withExit = appDoc([appStep('urn:completed', 'urn:pending', 'urn:results', { fromExit: 'urn:exit' })], {
    nodes: [{ id: 'urn:exit', type: 'JourneyExit', label: 'Done' }],
    journey: { exits: ['urn:exit'] },
  });
  const [command, exit] = await appOutcomes([withCommand, withExit]);
  assert.equal(command.conforms, false);
  assert.match(command.report, /An ApplicationTransition must not declare command/);
  assert.equal(exit.conforms, false);
  assert.match(exit.report, /An ApplicationTransition must not declare fromExit/);
});

test('ApplicationTransition keeps the endpoint constraints of Transition', async () => {
  const exit = { id: 'urn:exit', type: 'JourneyExit', label: 'Done' };
  const collection = {
    id: 'urn:collection',
    type: 'StateCollection',
    memberState: ['urn:results'],
    memberTransitions: [
      {
        id: 'urn:next',
        type: 'AdjacentTransition',
        from: 'urn:collection',
        to: 'urn:collection',
      },
    ],
  };
  const [missingTo, exitSource, collectionTarget, exitTarget] = await appOutcomes([
    appDoc([{ id: 'urn:completed', type: 'ApplicationTransition', from: 'urn:pending' }]),
    appDoc([appStep('urn:completed', 'urn:exit', 'urn:results')], {
      nodes: [exit],
      journey: { exits: ['urn:exit'] },
    }),
    appDoc([appStep('urn:completed', 'urn:pending', 'urn:collection')], { nodes: [collection] }),
    appDoc([appStep('urn:completed', 'urn:pending', 'urn:exit')], {
      nodes: [exit],
      journey: { exits: ['urn:exit'] },
    }),
  ]);
  assert.equal(missingTo.conforms, false);
  assert.match(missingTo.report, /Less than 1 values on .*ujggraph:to|ns\/graph#to/);
  assert.equal(exitSource.conforms, false);
  assert.match(exitSource.report, /from value that references a JourneyExit|LocalVertex|StateOrCollectionLikeShape/);
  assert.equal(collectionTarget.conforms, false);
  assert.match(collectionTarget.report, /StateCollection can be the from or to value only/);
  // Ending a Journey is an ordinary Transition destination, so it stays valid.
  assert.equal(exitTarget.conforms, true, exitTarget.report);
});

test('ApplicationTransition cannot also be typed as another Graph class', async () => {
  const collection = (type) => ({
    id: 'urn:other',
    type: ['StateCollection', type],
    memberState: ['urn:results'],
    memberTransitions: [{ id: 'urn:next', type: 'AdjacentTransition', from: 'urn:other', to: 'urn:other' }],
  });
  const selector = { id: 'urn:selector', type: ['EntrySelector', 'ApplicationTransition'] };
  const adjacent = {
    id: 'urn:border',
    type: ['AdjacentTransition', 'ApplicationTransition'],
    from: 'urn:form',
    to: 'urn:pending',
  };
  const [asCollection, asSelector, asAdjacent] = await appOutcomes([
    appDoc([], { nodes: [collection('ApplicationTransition')] }),
    appDoc([], { nodes: [selector] }),
    appDoc([adjacent]),
  ]);
  assert.equal(asCollection.conforms, false);
  assert.match(asCollection.report, /StateCollection must not also be typed/);
  assert.equal(asSelector.conforms, false);
  assert.match(asSelector.report, /EntrySelector must not also be typed/);
  assert.equal(asAdjacent.conforms, false);
  assert.match(asAdjacent.report, /AdjacentTransition must not also be typed/);
});

test('an ApplicationTransition never raises the duplicate-adjacency warning', async () => {
  const border = { id: 'urn:border', type: 'AdjacentTransition', from: 'urn:form', to: 'urn:pending' };
  const duplicate = /connects the same two vertices as this AdjacentTransition/;
  const outcomes = await appOutcomes([
    // Control: a plain Transition across the same border is still reported.
    appDoc([border, { id: 'urn:plain', type: 'Transition', from: 'urn:form', to: 'urn:pending' }]),
    appDoc([border, appStep('urn:application', 'urn:form', 'urn:pending')]),
    appDoc([border, appStep('urn:application', 'urn:pending', 'urn:form')]),
    appDoc([
      border,
      { id: 'urn:both', type: ['Transition', 'ApplicationTransition'], from: 'urn:form', to: 'urn:pending' },
    ]),
  ]);
  assert.match(outcomes[0].report, duplicate);
  for (const result of outcomes.slice(1)) {
    assert.doesNotMatch(result.report, duplicate);
    assert.equal(result.conforms, true, result.report);
  }
});

test('Condition and Effect treat an ApplicationTransition as a Transition', async () => {
  const context = [
    ...graphContext,
    ED + 'condition.context.jsonld',
    ED + 'effect.context.jsonld',
  ];
  const nodes = [
    { id: 'urn:condition', type: 'Condition', label: 'Upload finished' },
    { id: 'urn:effect', type: 'Effect', label: 'Stores the result' },
  ];
  const make = (rest) =>
    appDoc([appStep('urn:completed', 'urn:pending', 'urn:results', rest)], { nodes, context });
  const outcomes = await appOutcomes([
    make({ condition: 'urn:condition', effect: 'urn:effect' }),
    make({ condition: 'urn:effect' }),
    make({ effect: 'urn:condition' }),
  ]);
  assert.equal(outcomes[0].conforms, true, outcomes[0].report);
  assert.equal(outcomes[1].conforms, false);
  assert.equal(outcomes[2].conforms, false);
});

test('a materialization cannot reference an ApplicationTransition', async () => {
  const context = [
    ...graphContext,
    ED + 'observability.context.jsonld',
    ED + 'operability.context.jsonld',
  ];
  const steps = (id) => [{ id: `${id}-step`, type: 'ActivationStep' }];
  const make = (extra) =>
    appDoc(
      [
        userStep('urn:search', 'urn:form', 'urn:pending'),
        appStep('urn:completed', 'urn:pending', 'urn:results'),
      ],
      {
        context,
        nodes: [
          {
            id: 'urn:primary',
            type: 'TransitionMaterialization',
            materializationTransition: 'urn:search',
            materializationModality: 'ujgobservability:keyboard',
            materializationSteps: steps('urn:primary'),
          },
          ...extra,
        ],
      }
    );
  const canonical = (transition) => ({
    id: 'urn:application-canonical',
    type: 'TransitionMaterialization',
    materializationTransition: transition,
    materializationModality: 'ujgobservability:keyboard',
    materializationSteps: steps('urn:application-canonical'),
  });
  const fallback = (transition) => ({
    id: 'urn:application-fallback',
    type: 'FallbackTransitionMaterialization',
    materializationTransition: transition,
    materializationModality: 'ujgobservability:pointer',
    materializationSteps: steps('urn:application-fallback'),
  });
  const outcomes = await appOutcomes([
    make([]),
    make([canonical('urn:completed')]),
    make([canonical('urn:search'), fallback('urn:completed')]),
  ]);
  // The user's transition into Pending is materialized; the application-driven one is not targeted.
  assert.equal(outcomes[0].conforms, true, outcomes[0].report);
  const message = /cannot target it/;
  for (const result of outcomes.slice(1)) {
    assert.equal(result.conforms, false);
    assert.match(result.report, message);
  }
});
