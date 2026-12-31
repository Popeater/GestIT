import test from 'node:test';
import assert from 'node:assert/strict';
import { svgCourbe, barresCategories } from '../src/js/charts.js';

test('svgCourbe produit un graphique pour plusieurs points', () => {
  const svg = svgCourbe([
    { label: 'janv.', valeur: 100000 },
    { label: 'févr.', valeur: 125000 },
    { label: 'mars', valeur: 98000 },
  ]);
  assert.match(svg, /<svg/);
  assert.match(svg, /polyline/);
});

test('svgCourbe gère un point unique et l’absence de données', () => {
  assert.match(svgCourbe([{ label: 'janv.', valeur: 5000 }]), /<svg/);
  assert.match(svgCourbe([]), /Pas encore/);
});

test('barresCategories produit les barres et gère le cas vide', () => {
  const html = barresCategories([{ nom: 'Nourriture', depenseCents: 5000 }, { nom: 'Loisirs', depenseCents: 2000 }]);
  assert.match(html, /Nourriture/);
  assert.match(html, /barre-remplissage/);
  assert.match(barresCategories([{ nom: 'X', depenseCents: 0 }]), /Aucune dépense/);
});
