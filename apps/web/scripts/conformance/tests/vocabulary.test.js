import test from 'node:test';
import assert from 'node:assert/strict';
import jsonld from 'jsonld';
import { CORE, ED, loadCatalog, localDocumentLoader } from '../processor.js';
import { checkVocabulary } from '../vocabulary.js';

// This contract is intentionally independent of the context and catalog generators.
const expected = {
  core: 'imports nodes members extensions',
  graph:
    'label tags defaultEntry entries state states transitions exits from to fromExit toEntry command subjourneys toEntryTransitions memberState emptyState memberTransitions entrySelector candidateJourneys',
  surface: 'graphNode surface touchpoints journeys channel',
  'modules/artifact': 'name sourceTouchpoint targetTouchpoints',
  'modules/condition': 'condition conditionTransitions',
  'modules/data-contract': 'dataSchemaSource dataSurface dataSchema',
  'modules/design-system':
    'tokenSources source materializedSurface component template slotBindings slots slot targetSurface',
  'modules/effect': 'effect producedResources consumedResources',
  'modules/entry-binding': 'entry bindingValue',
  'modules/experience-annotation': 'painpointSteps severity description',
  'modules/l10n':
    'copy localeCode argumentNames defaultLocale fallbackLocales rtl messageMeta locale messageValue targetLocale',
  'modules/observability':
    'observeSurface observationEvent requiredInputModalityProfiles inputModalities locators collection surfaceInstanceResolver expectedMatchCount instanceKeyFeature role accessibleName accessibleDescription accessibleFeatures accessibleRelations contextLocators accessibleFeatureName accessibleFeatureValue accessibleRelationType targetLocator',
  'modules/operability':
    'materializationTransition materializationModality materializationSteps materializationStartLocator materializationSourceLocator materializationDestinationLocator materializationSourceState materializationDirection previousStep stepLocator stepMoveKind',
  'modules/scenario': 'scenario subject previous conditions',
};
const literalTerms = new Set(
  'label tags channel extensions bindingValue severity description localeCode argumentNames rtl messageValue expectedMatchCount role accessibleFeatureName accessibleFeatureValue accessibleRelationType nodes'.split(
    ' '
  )
);
const sets = new Set(
  'imports nodes members tags entries states transitions exits subjourneys toEntryTransitions memberState memberTransitions candidateJourneys touchpoints journeys targetTouchpoints conditionTransitions tokenSources slotBindings slots producedResources consumedResources painpointSteps argumentNames fallbackLocales requiredInputModalityProfiles inputModalities locators accessibleFeatures accessibleRelations contextLocators materializationSteps'.split(
    ' '
  )
);
const typed = {
  expectedMatchCount: 'nonNegativeInteger',
  severity: 'decimal',
  localeCode: 'language',
};

test('Operability adds only MutationStep and includes it in the existing step contracts', async () => {
  const catalog = await loadCatalog();
  const ns = ED + 'operability#';
  const rdf = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
  const rdfs = 'http://www.w3.org/2000/01/rdf-schema#';
  const owl = 'http://www.w3.org/2002/07/owl#';
  const steps = ['MoveStep', 'ActivationStep', 'ShortcutStep', 'MutationStep'];
  assert.deepEqual(
    [...catalog.classes].filter((iri) => iri.startsWith(ns)).sort(),
    [
      'TransitionMaterialization',
      'FallbackTransitionMaterialization',
      ...steps,
      'FocusMoveKind',
      'MoveKind',
      'MaterializationDirection',
    ]
      .map((name) => ns + name)
      .sort()
  );
  assert.equal(
    catalog.vocabulary.countQuads(ns + 'MutationStep', rdfs + 'subClassOf', CORE + 'Node'),
    1
  );
  for (const other of steps.slice(0, -1))
    assert.equal(
      catalog.vocabulary.countQuads(ns + 'MutationStep', owl + 'disjointWith', ns + other),
      1
    );

  const union = (property, relation) => {
    const root = catalog.vocabulary.getQuads(ns + property, rdfs + relation, null)[0].object;
    let list = catalog.vocabulary.getQuads(root, owl + 'unionOf', null)[0].object;
    const values = [];
    while (list.value !== rdf + 'nil') {
      values.push(catalog.vocabulary.getQuads(list, rdf + 'first', null)[0].object.value);
      list = catalog.vocabulary.getQuads(list, rdf + 'rest', null)[0].object;
    }
    return values.sort();
  };
  for (const [property, relation] of [
    ['materializationSteps', 'range'],
    ['previousStep', 'domain'],
    ['previousStep', 'range'],
    ['stepLocator', 'domain'],
  ])
    assert.deepEqual(union(property, relation), steps.map((name) => ns + name).sort());

  const [expanded] = await jsonld.expand(
    {
      '@context': [ED + 'core.context.jsonld', ED + 'operability.context.jsonld'],
      id: 'urn:mutation',
      type: 'MutationStep',
    },
    { documentLoader: localDocumentLoader }
  );
  assert.deepEqual(expanded['@type'], [ns + 'MutationStep']);
});

test('all canonical property names, IRIs, coercions, and containers match the independent contract', async () => {
  const catalog = await loadCatalog();
  const actual = await checkVocabulary();
  const all = [...catalog.contexts.values()]
    .map((d) => d['@context'])
    .filter((c) => !Array.isArray(c));
  assert.equal(
    actual.length,
    Object.values(expected).reduce((n, terms) => n + terms.split(' ').length, 0)
  );
  for (const [module, terms] of Object.entries(expected)) {
    const namespace = `${ED}${module.replace('modules/', '')}#`;
    assert.deepEqual(
      actual
        .filter((t) => t.module === module)
        .map((t) => t.term)
        .sort(),
      terms.split(' ').sort()
    );
    for (const term of terms.split(' ')) {
      const contract = actual.find((t) => t.module === module && t.term === term);
      assert.equal(contract.iri, namespace + term);
      assert.deepEqual(contract.container || [], sets.has(term) ? ['@set'] : [], term);
      let value = literalTerms.has(term) ? 'a value' : 'urn:target';
      if (term === 'nodes') value = { id: 'urn:target', type: 'Node' };
      if (term === 'extensions')
        value = { 'com.example': { id: 'opaque', stateRef: 'opaque key' } };
      if (term === 'rtl') value = true;
      if (term in typed) value = term === 'localeCode' ? 'en' : term === 'severity' ? 0.5 : 5;
      const [expanded] = await jsonld.expand({
        '@context': all,
        id: 'urn:subject',
        [term]: sets.has(term) ? [value] : value,
      });
      const result = expanded[namespace + term][0];
      if (!literalTerms.has(term) || term === 'nodes')
        assert.equal(result['@id'], 'urn:target', term);
      else {
        assert.deepEqual(result['@value'], value, term);
        if (term in typed)
          assert.equal(result['@type'], `http://www.w3.org/2001/XMLSchema#${typed[term]}`);
        if (term === 'extensions') assert.equal(result['@type'], '@json');
      }
    }
  }
});

test('the two Surface relationships and the two value properties remain unambiguous in either context order', async () => {
  const catalog = await loadCatalog();
  const contexts = [...catalog.contexts.values()]
    .map((d) => d['@context'])
    .filter((c) => !Array.isArray(c));
  const data = {
    id: 'urn:subject',
    surface: 'urn:instance-surface',
    materializedSurface: 'urn:materialized-surface',
    bindingValue: 'binding',
    messageValue: 'message',
  };
  const expand = (context) => jsonld.expand({ '@context': context, ...data });
  assert.deepEqual(await expand(contexts), await expand(contexts.toReversed()));
});
