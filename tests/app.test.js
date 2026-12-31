import test from 'node:test';
import assert from 'node:assert/strict';

test('le module principal de l’application se charge sans erreur', async () => {
  const module = await import('../src/js/app.js');
  assert.ok(module);
});

test('chaque écran se rend sans erreur avec un état vide', async () => {
  const app = await import('../src/js/app.js');
  for (const nom of ['vueAccueil', 'vueDepenses', 'vueEpargne', 'vueObjectifs', 'vueReglages']) {
    const html = app[nom]();
    assert.equal(typeof html, 'string');
    assert.ok(html.length > 100, `${nom} doit produire du HTML`);
  }
});
