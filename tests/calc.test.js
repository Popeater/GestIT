import test from 'node:test';
import assert from 'node:assert/strict';
import {
  moisCourant, resteDisponible, totalDepensesMois, totalVersementsMois, suiviCategories,
  lignePeaCalc, totalPea, infosSalariale, infosObjectif, patrimoineTotal,
  snapshotCourant, snapshotsGraphique,
} from '../src/js/calc.js';
import { etatInitial } from '../src/js/store.js';

const DATE_REF = new Date(2026, 11, 31, 12, 0, 0);
const MOIS = '2026-12';

function etatTest() {
  const etat = etatInitial();
  etat.profil.salaireMensuelCents = 200000;
  etat.profil.budgetDepensesMensuelCents = 150000;
  return etat;
}

test('moisCourant produit un identifiant de mois', () => {
  assert.equal(moisCourant(DATE_REF), MOIS);
});

test('reste disponible = salaire - dépenses du mois - versements d’épargne du mois', () => {
  const etat = etatTest();
  etat.depenses.push(
    { id: 'd1', date: '2026-12-05', montantCents: 5000, categorieId: 'nourriture', note: '' },
    { id: 'd2', date: '2026-11-05', montantCents: 999900, categorieId: 'nourriture', note: '' },
  );
  etat.versements.push({ id: 'v1', date: '2026-12-10', montantCents: 10000, source: 'epargne', refId: 'a1' });
  assert.equal(totalDepensesMois(etat, MOIS), 5000);
  assert.equal(totalVersementsMois(etat, MOIS), 10000);
  assert.equal(resteDisponible(etat, MOIS), 185000);
});

test('suivi des catégories : reste par catégorie et hors budget', () => {
  const etat = etatTest();
  etat.categories[0].budgetMensuelCents = 20000;
  etat.depenses.push(
    { id: 'd1', date: '2026-12-05', montantCents: 5000, categorieId: 'nourriture', note: '' },
    { id: 'd2', date: '2026-12-06', montantCents: 3000, categorieId: 'nourriture', note: '' },
    { id: 'd3', date: '2026-12-07', montantCents: 4000, categorieId: 'essence', note: '' },
  );
  const suivi = suiviCategories(etat, MOIS);
  const nourriture = suivi.find((l) => l.categorieId === 'nourriture');
  const essence = suivi.find((l) => l.categorieId === 'essence');
  assert.equal(nourriture.depenseCents, 8000);
  assert.equal(nourriture.resteCents, 12000);
  assert.equal(essence.depenseCents, 4000);
  assert.equal(essence.resteCents, null);
});

test('ligne PEA : investi, valeur, gain en euros et en pourcentage', () => {
  const ligne = { quantiteMicro: 10000000, prixAchatCents: 5000 };
  const avecCours = lignePeaCalc(ligne, 6000);
  assert.equal(avecCours.investiCents, 50000);
  assert.equal(avecCours.valeurCents, 60000);
  assert.equal(avecCours.gainCents, 10000);
  assert.equal(avecCours.gainPct, 20);
  assert.equal(avecCours.estime, false);
  const sansCours = lignePeaCalc(ligne, null);
  assert.equal(sansCours.valeurCents, 50000);
  assert.equal(sansCours.gainCents, 0);
  assert.equal(sansCours.estime, true);
  const fraction = lignePeaCalc({ quantiteMicro: 500000, prixAchatCents: 10000 }, null);
  assert.equal(fraction.investiCents, 5000);
});

test('total PEA inclut les liquidités', () => {
  const etat = etatTest();
  etat.pea.liquiditesCents = 10000;
  etat.pea.lignes.push({ id: 'l1', quantiteMicro: 10000000, prixAchatCents: 5000 });
  const total = totalPea(etat, () => 6000);
  assert.equal(total.investiCents, 50000);
  assert.equal(total.valeurCents, 70000);
  assert.equal(total.gainCents, 10000);
  assert.equal(total.gainPct, 20);
});

test('épargne salariale : distinction versements / abondement et gain', () => {
  const infos = infosSalariale({ totalVerseCents: 10000, abondementCents: 2000, valeurActuelleCents: 12000 });
  assert.equal(infos.mesVersementsCents, 8000);
  assert.equal(infos.abondementCents, 2000);
  assert.equal(infos.gainCents, 2000);
  assert.equal(infos.gainPct, 20);
});

test('objectif : reste à épargner et mensualité arrondie au centime supérieur', () => {
  const infos = infosObjectif(
    { montantViseCents: 120000, montantMisDeCoteCents: 30000, dateSouhaite: '2027-06' },
    DATE_REF,
  );
  assert.equal(infos.resteCents, 90000);
  assert.equal(infos.moisRestants, 6);
  assert.equal(infos.aEpargnerParMoisCents, 15000);
  assert.equal(infos.dateDepassee, false);
  const arrondi = infosObjectif(
    { montantViseCents: 100, montantMisDeCoteCents: 0, dateSouhaite: '2027-03' },
    DATE_REF,
  );
  assert.equal(arrondi.moisRestants, 3);
  assert.equal(arrondi.aEpargnerParMoisCents, 34);
  const atteint = infosObjectif(
    { montantViseCents: 100, montantMisDeCoteCents: 100, dateSouhaite: '2027-03' },
    DATE_REF,
  );
  assert.equal(atteint.resteCents, 0);
  assert.equal(atteint.aEpargnerParMoisCents, 0);
  const passe = infosObjectif(
    { montantViseCents: 1000, montantMisDeCoteCents: 0, dateSouhaite: '2026-01' },
    DATE_REF,
  );
  assert.equal(passe.dateDepassee, true);
  assert.equal(passe.aEpargnerParMoisCents, 1000);
});

test('patrimoine total additionne tous les comptes', () => {
  const etat = etatTest();
  etat.pea.liquiditesCents = 10000;
  etat.pea.lignes.push({ id: 'l1', quantiteMicro: 10000000, prixAchatCents: 5000 });
  etat.salariales.push({ id: 's1', totalVerseCents: 10000, abondementCents: 2000, valeurActuelleCents: 12000 });
  etat.autres.push({ id: 'a1', montantCents: 5000 });
  etat.objectifs.push({ id: 'o1', montantViseCents: 120000, montantMisDeCoteCents: 30000, dateSouhaite: '2027-06' });
  assert.equal(patrimoineTotal(etat, () => 6000), 117000);
});

test('snapshots : un par mois, graphique limité et trié', () => {
  const etat = etatTest();
  const snapshot = snapshotCourant(etat, () => null, DATE_REF);
  assert.equal(snapshot.mois, MOIS);
  assert.equal(snapshot.patrimoineCents, 0);
  const snapshots = Array.from({ length: 8 }, (_, i) => ({
    mois: `2026-0${i + 1}`,
    patrimoineCents: (i + 1) * 1000,
  }));
  const graphique = snapshotsGraphique(snapshots, 6);
  assert.equal(graphique.length, 6);
  assert.equal(graphique[0].mois, '2026-03');
  assert.equal(graphique[5].mois, '2026-08');
});
