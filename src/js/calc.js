export function moisDe(dateISO) {
  return String(dateISO ?? '').slice(0, 7);
}

export function moisCourant(dateRef = new Date()) {
  const annee = dateRef.getFullYear();
  const mois = String(dateRef.getMonth() + 1).padStart(2, '0');
  return `${annee}-${mois}`;
}

export function totalDepensesMois(etat, mois) {
  return etat.depenses
    .filter((d) => moisDe(d.date) === mois)
    .reduce((somme, d) => somme + d.montantCents, 0);
}

export function totalVersementsMois(etat, mois) {
  return etat.versements
    .filter((v) => moisDe(v.date) === mois)
    .reduce((somme, v) => somme + v.montantCents, 0);
}

export function resteDisponible(etat, mois) {
  return etat.profil.salaireMensuelCents - totalDepensesMois(etat, mois) - totalVersementsMois(etat, mois);
}

export function suiviCategories(etat, mois) {
  const totaux = new Map();
  for (const d of etat.depenses) {
    if (moisDe(d.date) !== mois) continue;
    const cle = d.categorieId ?? 'sans-categorie';
    totaux.set(cle, (totaux.get(cle) ?? 0) + d.montantCents);
  }
  const lignes = etat.categories.map((c) => {
    const depenseCents = totaux.get(c.id) ?? 0;
    totaux.delete(c.id);
    return {
      categorieId: c.id,
      nom: c.nom,
      budgetCents: c.budgetMensuelCents,
      depenseCents,
      resteCents: c.budgetMensuelCents > 0 ? c.budgetMensuelCents - depenseCents : null,
    };
  });
  for (const [categorieId, depenseCents] of totaux) {
    lignes.push({ categorieId, nom: 'Sans catégorie', budgetCents: 0, depenseCents, resteCents: null });
  }
  return lignes.sort((a, b) => b.depenseCents - a.depenseCents);
}

export function lignePeaCalc(ligne, prixCourantCents = null) {
  const investiCents = Math.round((ligne.quantiteMicro * ligne.prixAchatCents) / 1e6);
  const estime = prixCourantCents == null;
  const prixUtiliseCents = estime ? ligne.prixAchatCents : prixCourantCents;
  const valeurCents = Math.round((ligne.quantiteMicro * prixUtiliseCents) / 1e6);
  const gainCents = valeurCents - investiCents;
  const gainPct = investiCents > 0 ? Math.round((gainCents / investiCents) * 1000) / 10 : 0;
  return { investiCents, valeurCents, gainCents, gainPct, prixUtiliseCents, estime };
}

export function totalPea(etat, fonctionPrix = () => null) {
  let investiCents = 0;
  let valeurLignesCents = 0;
  let gainCents = 0;
  for (const ligne of etat.pea.lignes) {
    const calcul = lignePeaCalc(ligne, fonctionPrix(ligne));
    investiCents += calcul.investiCents;
    valeurLignesCents += calcul.valeurCents;
    gainCents += calcul.gainCents;
  }
  const valeurCents = valeurLignesCents + etat.pea.liquiditesCents;
  const gainPct = investiCents > 0 ? Math.round((gainCents / investiCents) * 1000) / 10 : 0;
  return { investiCents, valeurCents, gainCents, gainPct };
}

export function infosSalariale(salariale) {
  const mesVersementsCents = salariale.totalVerseCents - salariale.abondementCents;
  const gainCents = salariale.valeurActuelleCents - salariale.totalVerseCents;
  const gainPct = salariale.totalVerseCents > 0
    ? Math.round((gainCents / salariale.totalVerseCents) * 1000) / 10
    : 0;
  return {
    mesVersementsCents,
    abondementCents: salariale.abondementCents,
    gainCents,
    gainPct,
  };
}

export function infosObjectif(objectif, dateRef = new Date()) {
  const resteCents = Math.max(0, objectif.montantViseCents - objectif.montantMisDeCoteCents);
  const [annee, mois] = String(objectif.dateSouhaite ?? '').slice(0, 7).split('-').map(Number);
  let moisRestants = 0;
  if (annee && mois) {
    moisRestants = (annee - dateRef.getFullYear()) * 12 + (mois - (dateRef.getMonth() + 1));
  }
  const dateDepassee = resteCents > 0 && moisRestants <= 0;
  const aEpargnerParMoisCents = resteCents === 0
    ? 0
    : Math.ceil(resteCents / Math.max(1, moisRestants));
  return {
    resteCents,
    moisRestants: Math.max(0, moisRestants),
    aEpargnerParMoisCents,
    dateDepassee,
  };
}

export function patrimoineTotal(etat, fonctionPrix = () => null) {
  const pea = totalPea(etat, fonctionPrix);
  const salariales = etat.salariales.reduce((s, x) => s + x.valeurActuelleCents, 0);
  const autres = etat.autres.reduce((s, x) => s + x.montantCents, 0);
  const objectifs = etat.objectifs.reduce((s, x) => s + x.montantMisDeCoteCents, 0);
  return pea.valeurCents + salariales + autres + objectifs;
}

export function snapshotCourant(etat, fonctionPrix = () => null, dateRef = new Date()) {
  return { mois: moisCourant(dateRef), patrimoineCents: patrimoineTotal(etat, fonctionPrix) };
}

export function snapshotsGraphique(snapshots, nb = 6) {
  return [...snapshots].sort((a, b) => a.mois.localeCompare(b.mois)).slice(-nb);
}
