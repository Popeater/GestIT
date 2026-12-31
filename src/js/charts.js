import { formatEuro } from './money.js';

function echapper(texte) {
  return String(texte).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

export function svgCourbe(points) {
  if (!points || points.length === 0) {
    return '<p class="vide">Pas encore d’historique. Reviens le mois prochain pour voir la courbe se construire.</p>';
  }
  const largeur = 320;
  const hauteur = 180;
  const margeX = 30;
  const margeHaut = 26;
  const margeBas = 30;
  const valeurs = points.map((p) => p.valeur);
  let min = Math.min(...valeurs);
  let max = Math.max(...valeurs);
  if (min === max) {
    min = Math.max(0, min - 10000);
    max = max + 10000;
  }
  const marge = (max - min) * 0.15;
  min -= marge;
  max += marge;
  const x = (i) => points.length === 1
    ? largeur / 2
    : margeX + (i * (largeur - 2 * margeX)) / (points.length - 1);
  const y = (v) => margeHaut + ((max - v) / (max - min)) * (hauteur - margeHaut - margeBas);
  const coordonnees = points.map((p, i) => `${x(i).toFixed(1)},${y(p.valeur).toFixed(1)}`).join(' ');
  const aire = `${x(0).toFixed(1)},${hauteur - margeBas} ${coordonnees} ${x(points.length - 1).toFixed(1)},${hauteur - margeBas}`;
  const pointsSvg = points.map((p, i) => (
    `<circle cx="${x(i).toFixed(1)}" cy="${y(p.valeur).toFixed(1)}" r="3.5" class="point" />`
  )).join('');
  const dernier = points[points.length - 1];
  const etiquettesX = points.map((p, i) => (
    (i === 0 || i === points.length - 1 || points.length <= 4)
      ? `<text x="${x(i).toFixed(1)}" y="${hauteur - 8}" class="etiquette" text-anchor="middle">${echapper(p.label)}</text>`
      : ''
  )).join('');
  return `
  <svg viewBox="0 0 ${largeur} ${hauteur}" class="courbe" role="img" aria-label="Évolution du patrimoine">
    <text x="${margeX}" y="14" class="etiquette" text-anchor="start">max ${echapper(formatEuro(max))}</text>
    <text x="${largeur - margeX}" y="14" class="etiquette" text-anchor="end">${echapper(formatEuro(dernier.valeur))}</text>
    <polygon points="${aire}" class="aire" />
    <polyline points="${coordonnees}" class="ligne" />
    ${pointsSvg}
    ${etiquettesX}
  </svg>`;
}

export function barresCategories(lignes) {
  const avecDepense = lignes.filter((l) => l.depenseCents > 0);
  if (avecDepense.length === 0) return '<p class="vide">Aucune dépense ce mois-ci.</p>';
  const max = Math.max(...avecDepense.map((l) => l.depenseCents));
  return avecDepense.map((l) => `
    <div class="barre-ligne">
      <div class="barre-label">${echapper(l.nom)}</div>
      <div class="barre-piste"><div class="barre-remplissage" style="width:${Math.max(2, Math.round((l.depenseCents / max) * 100))}%"></div></div>
      <div class="barre-valeur">${echapper(formatEuro(l.depenseCents))}</div>
    </div>`).join('');
}
