export const CLE_STOCKAGE = 'gestit.etat.v1';
export const VERSION = 1;

export function uid() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function etatInitial() {
  return {
    version: VERSION,
    profil: { salaireMensuelCents: 0, budgetDepensesMensuelCents: 0 },
    categories: [
      { id: 'nourriture', nom: 'Nourriture', budgetMensuelCents: 0 },
      { id: 'essence', nom: 'Essence & transport', budgetMensuelCents: 0 },
      { id: 'loisirs', nom: 'Loisirs', budgetMensuelCents: 0 },
      { id: 'logement', nom: 'Logement', budgetMensuelCents: 0 },
      { id: 'sante', nom: 'Santé', budgetMensuelCents: 0 },
      { id: 'autres', nom: 'Autres', budgetMensuelCents: 0 },
    ],
    depenses: [],
    pea: { liquiditesCents: 0, versementMensuelCents: 0, lignes: [] },
    salariales: [],
    autres: [],
    objectifs: [],
    versements: [],
    snapshots: [],
    preferences: { theme: 'auto' },
  };
}

function nombreEntier(valeur, defaut = 0) {
  const nombre = Number(valeur);
  return Number.isFinite(nombre) ? Math.round(nombre) : defaut;
}

function texte(valeur, defaut = '') {
  return typeof valeur === 'string' ? valeur : defaut;
}

function dateISO(valeur, defaut = '') {
  const chain = texte(valeur, defaut);
  return /^\d{4}-\d{2}-\d{2}/.test(chain) ? chain.slice(0, 10) : defaut;
}

export function normaliser(brut) {
  if (brut === null || typeof brut !== 'object' || Array.isArray(brut)) {
    throw new Error('Format de sauvegarde invalide.');
  }
  const base = etatInitial();
  const etat = {
    version: VERSION,
    profil: {
      salaireMensuelCents: nombreEntier(brut.profil?.salaireMensuelCents),
      budgetDepensesMensuelCents: nombreEntier(brut.profil?.budgetDepensesMensuelCents),
    },
    categories: Array.isArray(brut.categories) && brut.categories.length > 0
      ? brut.categories
          .filter((c) => c && typeof c === 'object' && texte(c.nom) !== '')
          .map((c) => ({
            id: texte(c.id) || uid(),
            nom: texte(c.nom),
            budgetMensuelCents: nombreEntier(c.budgetMensuelCents),
          }))
      : base.categories,
    depenses: Array.isArray(brut.depenses)
      ? brut.depenses
          .filter((d) => d && nombreEntier(d.montantCents) !== 0 && dateISO(d.date))
          .map((d) => ({
            id: texte(d.id) || uid(),
            date: dateISO(d.date),
            montantCents: nombreEntier(d.montantCents),
            categorieId: d.categorieId ? texte(d.categorieId) : null,
            note: texte(d.note),
          }))
      : [],
    pea: {
      liquiditesCents: nombreEntier(brut.pea?.liquiditesCents),
      versementMensuelCents: nombreEntier(brut.pea?.versementMensuelCents),
      lignes: Array.isArray(brut.pea?.lignes)
        ? brut.pea.lignes
            .filter((l) => l && nombreEntier(l.quantiteMicro) > 0)
            .map((l) => ({
              id: texte(l.id) || uid(),
              nom: texte(l.nom, 'Sans nom'),
              isin: texte(l.isin),
              symbole: texte(l.symbole).toUpperCase(),
              quantiteMicro: nombreEntier(l.quantiteMicro),
              prixAchatCents: nombreEntier(l.prixAchatCents),
              dateAchat: dateISO(l.dateAchat),
              prixActuelCents: l.prixActuelCents == null ? null : nombreEntier(l.prixActuelCents),
              datePrixManuel: l.prixActuelCents == null ? null : dateISO(l.datePrixManuel, new Date().toISOString()),
            }))
        : [],
    },
    salariales: Array.isArray(brut.salariales)
      ? brut.salariales
          .filter((s) => s && typeof s === 'object')
          .map((s) => ({
            id: texte(s.id) || uid(),
            entreprise: texte(s.entreprise, 'Sans nom'),
            nbPartsMicro: nombreEntier(s.nbPartsMicro),
            totalVerseCents: nombreEntier(s.totalVerseCents),
            abondementCents: nombreEntier(s.abondementCents),
            valeurActuelleCents: nombreEntier(s.valeurActuelleCents),
            dateValeur: dateISO(s.dateValeur),
          }))
      : [],
    autres: Array.isArray(brut.autres)
      ? brut.autres
          .filter((a) => a && typeof a === 'object')
          .map((a) => ({
            id: texte(a.id) || uid(),
            nom: texte(a.nom, 'Sans nom'),
            montantCents: nombreEntier(a.montantCents),
            versementMensuelCents: nombreEntier(a.versementMensuelCents),
          }))
      : [],
    objectifs: Array.isArray(brut.objectifs)
      ? brut.objectifs
          .filter((o) => o && typeof o === 'object')
          .map((o) => ({
            id: texte(o.id) || uid(),
            nom: texte(o.nom, 'Sans nom'),
            montantViseCents: nombreEntier(o.montantViseCents),
            montantMisDeCoteCents: nombreEntier(o.montantMisDeCoteCents),
            dateSouhaite: /^\d{4}-\d{2}/.test(texte(o.dateSouhaite)) ? texte(o.dateSouhaite).slice(0, 7) : '',
          }))
      : [],
    versements: Array.isArray(brut.versements)
      ? brut.versements
          .filter((v) => v && dateISO(v.date))
          .map((v) => ({
            id: texte(v.id) || uid(),
            date: dateISO(v.date),
            montantCents: nombreEntier(v.montantCents),
            source: texte(v.source, 'epargne'),
            refId: texte(v.refId),
          }))
      : [],
    snapshots: Array.isArray(brut.snapshots)
      ? brut.snapshots
          .filter((s) => s && /^\d{4}-\d{2}$/.test(texte(s.mois)))
          .map((s) => ({ mois: texte(s.mois), patrimoineCents: nombreEntier(s.patrimoineCents) }))
      : [],
    preferences: { theme: ['auto', 'clair', 'sombre'].includes(brut.preferences?.theme) ? brut.preferences.theme : 'auto' },
  };
  return etat;
}

export function charger() {
  if (typeof localStorage === 'undefined') return etatInitial();
  try {
    const brut = localStorage.getItem(CLE_STOCKAGE);
    if (!brut) return etatInitial();
    return normaliser(JSON.parse(brut));
  } catch {
    return etatInitial();
  }
}

export function sauvegarder(etat) {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(CLE_STOCKAGE, JSON.stringify(etat));
}

export function exporter(etat) {
  return JSON.stringify(
    { application: 'GestIT', version: VERSION, exporteLe: new Date().toISOString(), etat },
    null,
    2,
  );
}

export function importer(texteJSON) {
  const objet = JSON.parse(texteJSON);
  if (objet && typeof objet === 'object' && objet.etat) return normaliser(objet.etat);
  return normaliser(objet);
}
