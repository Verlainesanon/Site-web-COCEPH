const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

async function chargerBlocs() {
  const chemin = path.join(__dirname, '..', '..', 'public', 'js', 'blocks.js');
  return import('file://' + chemin.replace(/\\/g, '/'));
}

test('rendreBloc echappe le texte pour un bloc texte', async () => {
  const { rendreBloc } = await chargerBlocs();
  const html = rendreBloc({ block_type: 'texte', niveau: 'titre', content_fr: '<script>alert(1)</script>' }, 'fr');
  assert.ok(!html.includes('<script>'));
  assert.match(html, /&lt;script&gt;/);
});

test('rendreBloc titre utilise une balise h2, paragraphe une balise p', async () => {
  const { rendreBloc } = await chargerBlocs();
  assert.match(rendreBloc({ block_type: 'texte', niveau: 'titre', content_fr: 'Titre' }, 'fr'), /<h2[^>]*>Titre<\/h2>/);
  assert.match(rendreBloc({ block_type: 'texte', niveau: 'paragraphe', content_fr: 'Texte' }, 'fr'), /<p[^>]*>Texte<\/p>/);
});

test('rendreBloc image sans URL ne produit rien', async () => {
  const { rendreBloc } = await chargerBlocs();
  assert.strictEqual(rendreBloc({ block_type: 'image', image_url: '' }, 'fr'), '');
});

test('rendreBloc image avec URL produit une balise img', async () => {
  const { rendreBloc } = await chargerBlocs();
  assert.match(rendreBloc({ block_type: 'image', image_url: '/images/test.jpg' }, 'fr'), /<img[^>]+src="\/images\/test\.jpg"/);
});

test('rendreBloc image_legende combine image et legende', async () => {
  const { rendreBloc } = await chargerBlocs();
  const html = rendreBloc({ block_type: 'image_legende', image_url: '/images/x.jpg', content_fr: 'Ma legende' }, 'fr');
  assert.match(html, /<img/);
  assert.match(html, /Ma legende/);
});

test('rendreBloc citation inclut attribution quand fournie', async () => {
  const { rendreBloc } = await chargerBlocs();
  const html = rendreBloc({ block_type: 'citation', content_fr: 'Une citation', source_note: 'Jean Dupont' }, 'fr');
  assert.match(html, /Une citation/);
  assert.match(html, /Jean Dupont/);
});

test('rendreBloc retombe sur le francais si la langue demandee est absente', async () => {
  const { rendreBloc } = await chargerBlocs();
  const html = rendreBloc({ block_type: 'texte', niveau: 'paragraphe', content_fr: 'Version FR', content_en: '' }, 'en');
  assert.match(html, /Version FR/);
});

test('un type de bloc inconnu ne produit rien plutot que de planter', async () => {
  const { rendreBloc } = await chargerBlocs();
  assert.strictEqual(rendreBloc({ block_type: 'inconnu' }, 'fr'), '');
});
