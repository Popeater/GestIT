import test from 'node:test';
import assert from 'node:assert/strict';
import { prixPour } from '../src/js/quotes.js';

const DATA = {
  source: 'test',
  maj: '2026-12-31T18:00:00.000Z',
  quotes: { 'MC.PA': { nom: 'LVMH', prixCents: 9999, date: '2026-12-31T16:00:00.000Z', differe: true } },
};

test('prixPour : la saisie manuelle a la priorité', () => {
  const prix = prixPour({ symbole: 'MC.PA', prixActuelCents: 1234, datePrixManuel: '2026-12-30' }, DATA);
  assert.equal(prix.prixCents, 1234);
  assert.equal(prix.manuel, true);
  assert.equal(prix.source, 'saisie manuelle');
});

test('prixPour : le cours automatique est utilisé sinon', () => {
  const prix = prixPour({ symbole: 'MC.PA', prixActuelCents: null }, DATA);
  assert.equal(prix.prixCents, 9999);
  assert.equal(prix.manuel, false);
  assert.equal(prix.differe, true);
});

test('prixPour : symbole inconnu sans saisie manuelle', () => {
  assert.equal(prixPour({ symbole: 'XXX.PA', prixActuelCents: null }, DATA), null);
});
