import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Parser, Store } from 'n3';
import { stringify } from 'yaml';
import {
  ED,
  localDocumentLoader,
  loadCatalog,
  processClosure,
  validateDocument,
  validateShapesBatch,
} from '../processor.js';

const source = 'https://example.com/scenarios/main.yamlld';
const scenarioNamespace = `${ED}scenario#`;
const contexts = ['core', 'graph', 'scenario'].map((name) => `${ED}${name}.context.jsonld`);
const step = (id, scenario, subject, previous) => ({
  id,
  type: 'Step',
  scenario,
  subject,
  ...(previous ? { previous } : {}),
});
const find = (input, id) => input.nodes.find((node) => node.id === id);
const frame = (id) => ({
  id,
  type: 'CompositeState',
  label: id,
  subjourneys: [
    {
      id: `${id}:journey`,
      type: 'Journey',
      entries: [{ id: `${id}:entry`, type: 'JourneyEntry', state: `${id}:state` }],
      states: [{ id: `${id}:state`, type: 'State', label: `${id} form` }],
    },
  ],
});
const model = () => ({
  '@context': contexts,
  id: 'urn:document',
  type: 'UJGDocument',
  nodes: [
    {
      id: 'urn:journey',
      type: 'Journey',
      entries: [
        { id: 'urn:entry', type: 'JourneyEntry', state: 'urn:shipping' },
        { id: 'urn:payment-entry', type: 'JourneyEntry', state: 'urn:payment' },
      ],
      states: [frame('urn:shipping'), frame('urn:payment')],
    },
    { id: 'urn:checkout', type: 'Scenario' },
    step('urn:first', 'urn:checkout', 'urn:shipping'),
    step('urn:second', 'urn:checkout', 'urn:payment', 'urn:first'),
  ],
});
const reused = () => {
  const input = model();
  input.nodes.push(
    { id: 'urn:address', type: 'Scenario' },
    step('urn:address-first', 'urn:address', 'urn:shipping'),
    step('urn:address-second', 'urn:address', 'urn:payment', 'urn:address-first'),
    { id: 'urn:outer', type: 'Scenario' },
    step('urn:outer-first', 'urn:outer', 'urn:checkout')
  );
  find(input, 'urn:first').subject = 'urn:address';
  find(input, 'urn:second').subject = 'urn:address';
  return input;
};

test('Scenario accepts single Steps, repeated subjects, shared nested sequences, and either serialization order', async () => {
  const single = model();
  single.nodes.pop();
  const repeated = model();
  find(repeated, 'urn:second').subject = 'urn:shipping';
  const nested = reused();
  const reversed = structuredClone(nested);
  reversed.nodes.reverse();
  const inputs = [single, model(), repeated, nested, reversed];
  const closures = await Promise.all(
    inputs.flatMap((input) => [
      processClosure(JSON.stringify(input), { source }),
      processClosure(stringify(input), { source, format: 'yamlld' }),
    ])
  );
  const results = await validateShapesBatch(closures);
  for (const result of results) assert.equal(result.conforms, true, result.report);

  const graph = new Store(new Parser().parse(closures[4].rdf));
  assert.equal(graph.countQuads('urn:first', `${scenarioNamespace}subject`, 'urn:shipping'), 1);
  assert.equal(graph.countQuads('urn:second', `${scenarioNamespace}subject`, 'urn:shipping'), 1);
  assert.equal(graph.countQuads('urn:second', `${scenarioNamespace}previous`, 'urn:first'), 1);
  for (const property of ['transitions', 'from', 'to', 'toEntry'])
    assert.equal(graph.countQuads(null, `${ED}graph#${property}`, null), 0);
});

test('Step cardinalities and reference types reject malformed values', async () => {
  const cases = [
    ['missing scenario', 'scenario', undefined],
    ['multiple scenarios', 'scenario', ['urn:checkout', 'urn:other']],
    ['non-Scenario container', 'scenario', 'urn:journey'],
    ['unresolved container', 'scenario', 'urn:missing'],
    ['missing subject', 'subject', undefined],
    ['multiple subjects', 'subject', ['urn:shipping', 'urn:payment']],
    ['plain State subject', 'subject', 'urn:shipping:state'],
    ['Journey subject', 'subject', 'urn:journey'],
    ['Surface subject', 'subject', 'urn:surface'],
    ['unresolved subject', 'subject', 'urn:missing'],
    ['literal subject', 'subject', { '@value': 'shipping' }],
    ['blank subject', 'subject', '_:missing'],
    ['multiple predecessors', 'previous', ['urn:first', 'urn:second']],
    ['non-Step predecessor', 'previous', 'urn:shipping'],
    ['unresolved predecessor', 'previous', 'urn:missing'],
    ['blank predecessor', 'previous', '_:missing'],
  ];
  const closures = await Promise.all(
    cases.map(async ([, property, value]) => {
      const input = model();
      input.nodes.push({ id: 'urn:surface', type: 'Surface', graphNode: 'urn:shipping' });
      input['@context'] = [...contexts, `${ED}surface.context.jsonld`];
      if (value === undefined) delete find(input, 'urn:second')[property];
      else find(input, 'urn:second')[property] = value;
      return processClosure(input, { source });
    })
  );
  const results = await validateShapesBatch(closures);
  results.forEach((result, index) => {
    const [label, property] = cases[index];
    assert.equal(result.conforms, false, label);
    assert.ok(
      result.diagnostics.some(
        (diagnostic) =>
          diagnostic.node === 'urn:second' &&
          diagnostic.property === `${scenarioNamespace}${property}`
      ),
      `${label}: ${result.report}`
    );
  });
});

test('Scenario requires a nonempty connected chain with one root and no branching or cycles', async () => {
  const cases = [
    ['empty Scenario', (input) => input.nodes.splice(2), 'at least one Step'],
    ['two roots', (input) => delete find(input, 'urn:second').previous, 'exactly one root'],
    ['no root', (input) => (find(input, 'urn:first').previous = 'urn:second'), 'exactly one root'],
    [
      'self predecessor',
      (input) => (find(input, 'urn:first').previous = 'urn:first'),
      'previous links must not form cycles',
    ],
    [
      'branch',
      (input) => input.nodes.push(step('urn:third', 'urn:checkout', 'urn:shipping', 'urn:first')),
      'more than one successor',
    ],
    [
      'disconnected cycle beside a valid root',
      (input) => {
        find(input, 'urn:second').previous = 'urn:third';
        input.nodes.push(step('urn:third', 'urn:checkout', 'urn:shipping', 'urn:second'));
      },
      'connected to the root',
    ],
    [
      'predecessor in another Scenario',
      (input) => {
        input.nodes.push(
          { id: 'urn:other', type: 'Scenario' },
          step('urn:other-first', 'urn:other', 'urn:shipping')
        );
        find(input, 'urn:second').previous = 'urn:other-first';
      },
      'same containing Scenario',
    ],
  ];
  const closures = await Promise.all(
    cases.map(async ([, mutate]) => {
      const input = model();
      mutate(input);
      return processClosure(input, { source });
    })
  );
  const results = await validateShapesBatch(closures);
  results.forEach((result, index) => {
    const [label, , message] = cases[index];
    assert.equal(result.conforms, false, label);
    assert.ok(
      result.diagnostics.some((diagnostic) => diagnostic.message.includes(message)),
      `${label}: ${result.report}`
    );
  });
});

test('recursive Scenario references reject direct and indirect cycles while allowing reuse', async () => {
  const direct = model();
  find(direct, 'urn:first').subject = 'urn:checkout';
  const indirect = reused();
  find(indirect, 'urn:address-first').subject = 'urn:checkout';
  const deep = reused();
  find(deep, 'urn:address-first').subject = 'urn:outer';
  const results = await validateShapesBatch(
    await Promise.all([direct, indirect, deep].map((input) => processClosure(input, { source })))
  );
  for (const result of results) {
    assert.equal(result.conforms, false);
    assert.ok(
      result.diagnostics.some((diagnostic) =>
        diagnostic.message.includes('Recursive Scenario references must not form cycles')
      ),
      result.report
    );
  }
});

test('Scenario membership and predecessor chains resolve across imports, including recursive references', async () => {
  const importedSource = 'https://example.com/scenarios/shared.yamlld';
  const local = model();
  const imported = {
    '@context': contexts,
    id: 'urn:shared-document',
    type: 'UJGDocument',
    nodes: local.nodes.splice(2),
  };
  // The container is local, while all its Steps are imported.
  local.nodes.push(imported.nodes.shift());
  local.imports = ['./shared.yamlld'];
  const options = {
    source,
    loadResource: async (url) => {
      assert.equal(url, importedSource);
      return { input: stringify(imported), format: 'yamlld' };
    },
  };
  const valid = await validateDocument(local, options);
  assert.equal(valid.conforms, true, valid.report);
  assert.equal(valid.closure.sources.length, 2);

  // Move only the second Step back locally; its predecessor remains imported.
  local.nodes.push(imported.nodes.pop());
  const splitChain = await validateDocument(local, options);
  assert.equal(splitChain.conforms, true, splitChain.report);

  imported.nodes.push(
    { id: 'urn:nested', type: 'Scenario' },
    step('urn:nested-first', 'urn:nested', 'urn:checkout')
  );
  find(local, 'urn:second').subject = 'urn:nested';
  const cyclic = await validateDocument(local, options);
  assert.equal(cyclic.conforms, false);
  assert.ok(cyclic.diagnostics.some((d) => d.message.includes('Recursive Scenario references')));
});

test('pain points attach to Scenario Steps with either kind of subject', async () => {
  const input = reused();
  input['@context'] = [...contexts, `${ED}experience-annotation.context.jsonld`];
  input.nodes.push({
    id: 'urn:pain',
    type: 'PainPoint',
    painpointSteps: ['urn:first', 'urn:address-first'],
    severity: 0.7,
  });
  const valid = await validateDocument(input, { source });
  assert.equal(valid.conforms, true, valid.report);

  find(input, 'urn:pain').painpointSteps = ['urn:address'];
  const invalid = await validateDocument(input, { source });
  assert.equal(invalid.conforms, false);
  assert.ok(invalid.diagnostics.some((d) => d.property.endsWith('#painpointSteps')));
});

test('Scenario and Step definitions require explicit IRIs', async () => {
  for (const id of ['urn:checkout', 'urn:first']) {
    for (const identity of [undefined, '_:anonymous']) {
      const input = model();
      const target = find(input, id);
      if (identity === undefined) delete target.id;
      else target.id = identity;
      const result = await validateDocument(input, { source });
      assert.equal(result.conforms, false, `${id}: ${identity}`);
      assert.ok(result.diagnostics.some((d) => d.message.includes('IRI')));
    }
  }
});

test('the published Scenario shape validates RDF without ontology prefix bindings', async () => {
  const cyclic = model();
  find(cyclic, 'urn:first').previous = 'urn:second';
  const catalog = await loadCatalog();
  const { shape } = catalog.modules.get('modules/scenario');
  const requests = await Promise.all(
    [model(), cyclic].map(async (input) => ({
      rdf: (await processClosure(input, { source })).rdf,
      sources: [],
      ontologies: [],
      shapes: [shape],
    }))
  );
  const python =
    process.env.UJG_SHACL_PYTHON || fileURLToPath(new URL('../.venv/bin/python', import.meta.url));
  const [valid, invalid] = JSON.parse(
    execFileSync(python, [fileURLToPath(new URL('../shacl.py', import.meta.url))], {
      input: JSON.stringify(requests),
      encoding: 'utf8',
    })
  );
  assert.equal(valid.conforms, true, valid.report);
  assert.equal(invalid.conforms, false);
  assert.ok(
    invalid.diagnostics.some((d) => d.message.includes('previous links must not form cycles'))
  );
});

test('the ED publishes Scenario independently of Mapping and retires Phase context mappings', async () => {
  const catalog = await loadCatalog();
  assert.deepEqual(catalog.modules.get('modules/scenario').deps, ['graph']);
  assert.equal(catalog.modules.has('modules/phase'), false);
  assert.equal(catalog.modules.get('mapping').deps.includes('modules/scenario'), false);
  assert.deepEqual(catalog.modules.get('modules/experience-annotation').deps, ['modules/scenario']);
  assert.equal(catalog.contexts.has(`${ED}phase.context.jsonld`), false);
  assert.equal(catalog.classes.has(`${scenarioNamespace}Step`), true);
  await assert.rejects(
    localDocumentLoader(`${ED}phase.context.jsonld`),
    /No local context registered/
  );
});
