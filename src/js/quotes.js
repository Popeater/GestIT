export const COURS_VIDES = { source: 'manuel', maj: null, quotes: {} };

export async function chargerCours(chemin = 'data/cours.json') {
  const reponse = await fetch(chemin, { cache: 'no-store' });
  if (!reponse.ok) throw new Error(`Cours indisponibles (HTTP ${reponse.status}).`);
  const data = await reponse.json();
  if (!data || typeof data !== 'object' || !data.quotes) throw new Error('Format de cours invalide.');
  return data;
}

export function prixPour(ligne, data) {
  if (ligne.prixActuelCents != null) {
    return {
      prixCents: ligne.prixActuelCents,
      date: ligne.datePrixManuel ?? null,
      differe: true,
      source: 'saisie manuelle',
      manuel: true,
    };
  }
  const entree = data?.quotes?.[ligne.symbole];
  if (entree && entree.prixCents != null) {
    return {
      prixCents: entree.prixCents,
      date: entree.date ?? data.maj ?? null,
      differe: entree.differe !== false,
      source: data.source ?? 'automatique',
      manuel: false,
    };
  }
  return null;
}

export async function fetchYahooDirect(symbole) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbole)}?range=1d&interval=1d`;
  const reponse = await fetch(url);
  if (!reponse.ok) throw new Error(`Yahoo HTTP ${reponse.status}`);
  const json = await reponse.json();
  const resultat = json?.chart?.result?.[0];
  const meta = resultat?.meta;
  if (!meta || meta.regularMarketPrice == null) throw new Error('Cours introuvable pour ce symbole.');
  const temps = meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : new Date().toISOString();
  const enDirect = meta.marketState === 'REGULAR'
    && Date.now() - meta.regularMarketTime * 1000 < 60 * 60 * 1000;
  return {
    prixCents: Math.round(meta.regularMarketPrice * 100),
    date: temps,
    differe: !enDirect,
    source: 'Yahoo Finance (direct, non officiel)',
  };
}
