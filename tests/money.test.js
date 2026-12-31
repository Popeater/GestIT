import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMontant, formatEuro, formatEuroInput, parseQuantite, formatQuantite } from '../src/js/money.js';

const normaliserEspaces = (s) => s.replace(/[\s\u202f]/g, ' ');

test('parseMontant convertit les euros en centimes sans erreur d’arrondi', () => {
  assert.equal(parseMontant('200'), 20000);
  assert.equal(parseMontant('200,50'), 20050);
  assert.equal(parseMontant('1 234,56'), 123456);
  assert.equal(parseMontant('1.234,56'), 123456);
  assert.equal(parseMontant('12.34'), 1234);
  assert.equal(parseMontant('-5,05'), -505);
  assert.equal(parseMontant('0,01'), 1);
  assert.equal(parseMontant(19.99), 1999);
});

test('parseMontant refuse les saisies invalides', () => {
  assert.equal(parseMontant(''), null);
  assert.equal(parseMontant('abc'), null);
  assert.equal(parseMontant('1.2.3'), null);
  assert.equal(parseMontant(null), null);
});

test('formatEuro affiche des euros lisibles', () => {
  assert.equal(formatEuro(20000), '200,00 €');
  assert.equal(formatEuro(-505), '-5,05 €');
  assert.equal(formatEuro(5), '0,05 €');
  assert.equal(normaliserEspaces(formatEuro(123456)), '1 234,56 €');
});

test('formatEuroInput produit une saisie modifiable', () => {
  assert.equal(formatEuroInput(20000), '200,00');
  assert.equal(formatEuroInput(5), '0,05');
  assert.equal(parseMontant(formatEuroInput(123456)), 123456);
});

test('parseQuantite et formatQuantite gèrent les fractions de parts', () => {
  assert.equal(parseQuantite('10'), 10000000);
  assert.equal(parseQuantite('2,5'), 2500000);
  assert.equal(parseQuantite('0,000001'), 1);
  assert.equal(parseQuantite('abc'), null);
  assert.equal(parseQuantite('-2'), null);
  assert.equal(formatQuantite(2500000), '2,5');
});
