import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Parser } from 'n3';
import {
  CORE,
  ED,
  ROOT,
  interpretDocument,
  parseYaml,
  processClosure,
  validateShapesBatch,
} from '../processor.js';

const source = 'https://example.com/ujg/examples/graph/example-25.yamlld';
const graph = ED + 'graph#';
const example = parseYaml(
  await readFile(join(ROOT, 'specs/ed/graph/examples/example-25.yamlld'), 'utf8')
);
const make = () => structuredClone(example);
const page = (input) => input.nodes[0].states[0];
const transition = (input) => page(input).compositionTransitions[0];
const state = (id) => ({ id, type: 'State', label: id });
const entry = (id, target) => ({ id, type: 'JourneyEntry', state: target });
const journey = (id) => ({
  id,
  type: 'Journey',
  entries: [entry(id + ':entry', id + ':state')],
  states: [state(id + ':state')],
});
const triples = (rdf) =>
  new Set(
    new Parser({ format: 'N-Quads' })
      .parse(rdf)
      .filter((quad) => quad.predicate.value !== CORE + 'nodes')
      .map((quad) => `${quad.subject.value} ${quad.predicate.value} ${quad.object.value}`)
  );
const validateInputs = async (inputs) =>
  validateShapesBatch(await Promise.all(inputs.map((input) => processClosure(input, { source }))));

function nestedDestination(input) {
  input.nodes[2].states[1] = {
    id: 'urn:state:category',
    type: 'CompositeState',
    label: 'Category',
    subjourneys: [journey('urn:journey:details')],
  };
}

test('composition ownership and fixed endpoints survive flat and nested authoring', async () => {
  const nested = make();
  const flat = make();
  for (const composite of flat.nodes[0].states.filter((node) => node.compositionTransitions)) {
    const connections = composite.compositionTransitions;
    composite.compositionTransitions = connections.map((node) => node.id);
    flat.nodes.push(...connections);
  }
  const [a, b] = await Promise.all(
    [nested, flat].map((input) => interpretDocument(input, { source }))
  );
  assert.deepEqual(triples(a.rdf), triples(b.rdf));
  assert.deepEqual(a.members, b.members);
  assert.ok(a.members.includes('urn:ct:open-category'));
  for (const expected of [
    `urn:state:page ${graph}compositionTransitions urn:ct:open-category`,
    `urn:ct:open-category ${graph}from urn:state:header`,
    `urn:ct:open-category ${graph}toEntry urn:entry:category`,
  ]) {
    assert.ok(triples(a.rdf).has(expected), expected);
  }
  const outcomes = await validateInputs([nested, flat]);
  assert.ok(
    outcomes.every((result) => result.conforms),
    outcomes.map((r) => r.report).join('\n')
  );
});

test('direct siblings allow reused Journeys, optional Commands, and nested destination composites', async () => {
  const withoutCommand = make();
  delete transition(withoutCommand).command;
  transition(withoutCommand).label = 'Show category';
  const nested = make();
  nestedDestination(nested);
  const outcomes = await validateInputs([make(), withoutCommand, nested]);
  assert.ok(
    outcomes.every((result) => result.conforms),
    outcomes.map((r) => r.report).join('\n')
  );
});

test('a composition can connect an imported child Journey through its explicit owner', async () => {
  const input = make();
  const [header] = input.nodes.splice(1, 1);
  input.imports = ['./header.jsonld'];
  const imported = {
    '@context': input['@context'],
    id: 'urn:document:header',
    type: 'UJGDocument',
    nodes: [header],
  };
  const closure = await processClosure(input, {
    source,
    loadResource: async (url) => {
      assert.equal(url, 'https://example.com/ujg/examples/graph/header.jsonld');
      return { input: JSON.stringify(imported), format: 'jsonld' };
    },
  });
  const [result] = await validateShapesBatch([closure]);
  assert.equal(result.conforms, true, result.report);
});

test('composition ownership, sibling boundaries, and placement reject malformed graphs', async () => {
  const cases = [
    ['orphan transition', (input) => input.nodes.push(page(input).compositionTransitions.shift())],
    [
      'two composite owners',
      (input) => input.nodes[0].states[1].compositionTransitions.push(transition(input).id),
    ],
    [
      'same Journey target',
      (input) => {
        transition(input).toEntry = 'urn:entry:header';
      },
    ],
    [
      'cross-composite target',
      (input) => {
        const foreign = journey('urn:journey:foreign');
        input.nodes.push(foreign, {
          id: 'urn:state:foreign-page',
          type: 'CompositeState',
          label: 'Foreign page',
          subjourneys: [foreign.id],
        });
        transition(input).toEntry = foreign.entries[0].id;
      },
    ],
    [
      'descendant source',
      (input) => {
        nestedDestination(input);
        transition(input).from = 'urn:journey:details:state';
      },
    ],
    [
      'descendant entry',
      (input) => {
        nestedDestination(input);
        transition(input).toEntry = 'urn:journey:details:entry';
      },
    ],
    [
      'CompositeState source',
      (input) => {
        transition(input).from = 'urn:state:page';
      },
    ],
    [
      'missing source',
      (input) => {
        delete transition(input).from;
      },
    ],
    [
      'missing entry',
      (input) => {
        delete transition(input).toEntry;
      },
    ],
    [
      'multiple sources',
      (input) => {
        transition(input).from = ['urn:state:header', 'urn:state:overview'];
      },
    ],
    [
      'multiple entries',
      (input) => {
        transition(input).toEntry = ['urn:entry:category', 'urn:entry:overview'];
      },
    ],
    [
      'invalid Command',
      (input) => {
        transition(input).command = 'urn:state:header';
      },
    ],
    [
      'multiple Commands',
      (input) => {
        transition(input).command = ['urn:command:open-category', 'urn:command:open-overview'];
      },
    ],
    [
      'non-string label',
      (input) => {
        transition(input).label = 42;
      },
    ],
    [
      'Journey transition membership',
      (input) => input.nodes[0].transitions.push(transition(input).id),
    ],
    [
      'State entry transition membership',
      (input) => {
        input.nodes[1].states[0].entryTransitions = [transition(input).id];
      },
    ],
    [
      'collection member transition membership',
      (input) =>
        input.nodes.push({
          id: 'urn:collection',
          type: 'StateCollection',
          memberState: 'urn:state:header',
          memberTransitions: [transition(input).id],
        }),
    ],
    [
      'non-composite owner',
      (input) => {
        input.nodes[1].states[0].compositionTransitions = [transition(input).id];
      },
    ],
    [
      'wrong owned class',
      (input) => page(input).compositionTransitions.push('urn:transition:leave-page'),
    ],
    [
      'dual transition types',
      (input) => {
        transition(input).type = ['CompositionTransition', 'Transition'];
        transition(input).to = 'urn:state:category';
      },
    ],
    [
      'forbidden to',
      (input) => {
        transition(input).to = 'urn:state:category';
      },
    ],
    [
      'forbidden fromExit',
      (input) => {
        transition(input).fromExit = 'urn:exit';
      },
    ],
    [
      'forbidden entrySelector',
      (input) => {
        transition(input).entrySelector = 'urn:selector';
      },
    ],
    [
      'forbidden entryTransitions',
      (input) => {
        transition(input).entryTransitions = ['urn:outgoing'];
      },
    ],
  ];
  const inputs = cases.map(([, change]) => {
    const input = make();
    change(input);
    return input;
  });
  const outcomes = await validateInputs(inputs);
  outcomes.forEach((result, index) => assert.equal(result.conforms, false, cases[index][0]));
});

test('Mapping accepts CompositionTransition explanations with existing cardinality', async () => {
  const input = parseYaml(
    await readFile(join(ROOT, 'specs/ed/mapping/examples/example-06.yamlld'), 'utf8')
  );
  const invalid = structuredClone(input);
  const category = invalid.nodes
    .find((node) => node.type === 'JourneyMapping')
    .mappedSteps.find((step) => step.explainedByTransition);
  category.explainedByTransition = ['urn:ct:open-category', 'urn:ct:open-overview'];
  const [validResult, invalidResult] = await validateInputs([input, invalid]);
  assert.equal(validResult.conforms, true, validResult.report);
  assert.equal(invalidResult.conforms, false);
});

test('Conditions, Effects, Operability, and Metrics accept the new transition class', async () => {
  const input = make();
  input['@context'].push(
    ...['condition', 'effect', 'observability', 'operability', 'metrics'].map(
      (module) => ED + module + '.context.jsonld'
    )
  );
  const [category, overview] = page(input).compositionTransitions;
  category.condition = 'urn:condition:category';
  overview.condition = 'urn:condition:overview';
  category.effect = 'urn:effect:select-category';
  input.nodes.push(
    { id: 'urn:condition:category', type: 'Condition' },
    { id: 'urn:condition:overview', type: 'Condition' },
    { id: 'urn:effect:select-category', type: 'Effect' },
    {
      id: 'urn:branch',
      type: 'ConditionalTransitionSet',
      conditionTransitions: [category.id, overview.id],
    },
    {
      id: 'urn:materialization',
      type: 'TransitionMaterialization',
      materializationTransition: category.id,
      materializationModality: 'ujgobservability:keyboard',
      materializationSteps: [{ id: 'urn:activate', type: 'ActivationStep' }],
    },
    {
      id: 'urn:metric',
      type: 'MetricObservation',
      metricSubject: category.id,
      metricKey: 'transitionTraversalCount',
      metricUnit: 'count',
      metricValue: 1,
    }
  );
  const doubleGuard = structuredClone(input);
  transition(doubleGuard).condition = ['urn:condition:category', 'urn:condition:overview'];
  const invalidEffect = structuredClone(input);
  transition(invalidEffect).effect = 'urn:state:header';
  const overrideSource = structuredClone(input);
  overrideSource.nodes.find(
    (node) => node.type === 'TransitionMaterialization'
  ).materializationSourceState = 'urn:state:header';
  const wrongBranch = structuredClone(input);
  wrongBranch.nodes
    .find((node) => node.id === 'urn:branch')
    .conditionTransitions.push('urn:transition:leave-page');
  const outcomes = await validateInputs([
    input,
    doubleGuard,
    invalidEffect,
    overrideSource,
    wrongBranch,
  ]);
  assert.equal(outcomes[0].conforms, true, outcomes[0].report);
  outcomes
    .slice(1)
    .forEach((result, index) =>
      assert.equal(result.conforms, false, `invalid extension case ${index}`)
    );
});
