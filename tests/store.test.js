import test from 'node:test';
import assert from 'node:assert/strict';
import { etatInitial, normaliser, exporter, importer } from '../src/js/store.js';

test('export puis import : la sauvegarde est restituée à l’identique', () => {
  const etat = etatInitial();
  etat.profil.salaireMensuelCents = 200000;
  etat.categories[0].budgetMensuelCents = 30000;
  etat.depenses.push({ id: 'd1', date: '2026-12-05', montantCents: 5000, categorieId: 'nourriture', note: 'courses' });
  etat.pea.liquiditesCents = 10000;
  etat.pea.lignes.push({
    id: 'l1', nom: 'LVMH', isin: 'FR0000121014', symbole: 'MC.PA',
    quantiteMicro: 10000000, prixAchatCents: 5000, dateAchat: '2026-01-15',
    prixActuelCents: null, datePrixManuel: null,
  });
  etat.salariales.push({
    id: 's1', entreprise: 'Mon entreprise', nbPartsMicro: 5000000,
    totalVerseCents: 10000, abondementCents: 2000, valeurActuelleCents: 12000, dateValeur: '2026-12-01',
  });
  etat.autres.push({ id: 'a1', nom: 'Livret A', montantCents: 5000, versementMensuelCents: 10000 });
  etat.objectifs.push({ id: 'o1', nom: 'Voyage', montantViseCents: 120000, montantMisDeCoteCents: 30000, dateSouhaite: '2027-06' });
  etat.versements.push({ id: 'v1', date: '2026-12-10', montantCents: 10000, source: 'epargne', refId: 'a1' });
  etat.snapshots.push({ mois: '2026-12', patrimoineCents: 117000 });
  const restaure = importer(exporter(etat));
  assert.deepEqual(restaure, etat);
});

test('import : un fichier invalide est refusé', () => {
  assert.throws(() => importer('pas du json'));
  assert.throws(() => importer('null'));
  assert.throws(() => normaliser(null));
});

test('import : un objet vide retombe sur l’état initial', () => {
  const etat = importer('{}');
  assert.equal(etat.categories.length, 6);
  assert.equal(etat.depenses.length, 0);
  assert.equal(etat.profil.salaireMensuelCents, 0);
});
