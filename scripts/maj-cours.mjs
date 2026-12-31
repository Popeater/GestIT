import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const VALEURS = [
  { symbole: 'MC.PA', nom: 'LVMH' },
  { symbole: 'OR.PA', nom: "L'Oréal" },
  { symbole: 'AIR.PA', nom: 'Airbus' },
  { symbole: 'RMS.PA', nom: 'Hermès' },
  { symbole: 'TTE.PA', nom: 'TotalEnergies' },
  { symbole: 'SAN.PA', nom: 'Sanofi' },
  { symbole: 'AI.PA', nom: 'Air Liquide' },
  { symbole: 'SU.PA', nom: 'Schneider Electric' },
  { symbole: 'EL.PA', nom: 'EssilorLuxottica' },
  { symbole: 'BN.PA', nom: 'Danone' },
  { symbole: 'KER.PA', nom: 'Kering' },
  { symbole: 'RI.PA', nom: 'Pernod Ricard' },
  { symbole: 'BNP.PA', nom: 'BNP Paribas' },
  { symbole: 'ACA.PA', nom: 'Crédit Agricole' },
  { symbole: 'GLE.PA', nom: 'Société Générale' },
  { symbole: 'CS.PA', nom: 'AXA' },
  { symbole: 'PUB.PA', nom: 'Publicis' },
  { symbole: 'CAP.PA', nom: 'Capgemini' },
  { symbole: 'CA.PA', nom: 'Carrefour' },
  { symbole: 'VIV.PA', nom: 'Vivendi' },
  { symbole: 'TEP.PA', nom: 'Teleperformance' },
  { symbole: 'WLN.PA', nom: 'Worldline' },
  { symbole: 'EDEN.PA', nom: 'Edenred' },
  { symbole: 'LR.PA', nom: 'Legrand' },
  { symbole: 'HO.PA', nom: 'Thales' },
  { symbole: 'SAF.PA', nom: 'Safran' },
  { symbole: 'DSY.PA', nom: 'Dassault Systèmes' },
  { symbole: 'VIE.PA', nom: 'Veolia' },
  { symbole: 'ENGI.PA', nom: 'Engie' },
  { symbole: 'EDF.PA', nom: 'EDF' },
  { symbole: 'RNO.PA', nom: 'Renault' },
  { symbole: 'ORA.PA', nom: 'Orange' },
  { symbole: 'EN.PA', nom: 'Bouygues' },
  { symbole: 'DG.PA', nom: 'Vinci' },
  { symbole: 'FIA.PA', nom: 'Eiffage' },
  { symbole: 'SW.PA', nom: 'Sodexo' },
];

const FICHIER = fileURLToPath(new URL('../data/cours.json', import.meta.url));

async function fetchYahoo(valeur) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(valeur.symbole)}?range=1d&interval=1d`;
  const reponse = await fetch(url, { headers: { 'User-Agent': 'GestIT/1.0 (mise a jour des cours)' } });
  if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
  const json = await reponse.json();
  const meta = json?.chart?.result?.[0]?.meta;
  if (!meta || meta.regularMarketPrice == null) throw new Error('cours introuvable');
  const temps = meta.regularMarketTime
    ? new Date(meta.regularMarketTime * 1000).toISOString()
    : new Date().toISOString();
  const enDirect = meta.marketState === 'REGULAR'
    && Date.now() - meta.regularMarketTime * 1000 < 60 * 60 * 1000;
  return {
    prixCents: Math.round(meta.regularMarketPrice * 100),
    date: temps,
    differe: !enDirect,
  };
}

let existant = { source: 'manuel', maj: null, quotes: {} };
try {
  existant = JSON.parse(fs.readFileSync(FICHIER, 'utf8'));
} catch {
  console.log('Aucun fichier de cours existant, création.');
}

const quotes = { ...(existant.quotes ?? {}) };
let succes = 0;
let echecs = 0;

for (const valeur of VALEURS) {
  try {
    const cours = await fetchYahoo(valeur);
    quotes[valeur.symbole] = { nom: valeur.nom, ...cours };
    succes += 1;
    console.log(`OK ${valeur.symbole} ${valeur.nom} : ${(cours.prixCents / 100).toFixed(2)} €`);
  } catch (err) {
    echecs += 1;
    console.error(`ECHEC ${valeur.symbole} : ${err.message}`);
  }
  await new Promise((resolve) => setTimeout(resolve, 300));
}

if (succes === 0) {
  console.error('Aucun cours récupéré : le fichier de cours n’est pas modifié.');
  process.exit(1);
}

const data = {
  source: 'Yahoo Finance (non officiel, via GitHub Actions)',
  maj: new Date().toISOString(),
  quotes,
};
fs.writeFileSync(FICHIER, `${JSON.stringify(data, null, 2)}\n`);
console.log(`${succes} cours mis à jour, ${echecs} en échec.`);
