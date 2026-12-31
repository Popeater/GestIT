import {
  parseMontant, formatEuro, formatEuroInput, parseQuantite, formatQuantite,
  formatPourcentage, formatDate, formatDateHeure,
} from './money.js';
import {
  moisCourant, moisDe, totalDepensesMois, resteDisponible, suiviCategories,
  lignePeaCalc, totalPea, infosSalariale, infosObjectif, snapshotCourant, snapshotsGraphique,
} from './calc.js';
import { charger, sauvegarder, exporter, importer, etatInitial, uid } from './store.js';
import { chargerCours, prixPour, fetchYahooDirect, COURS_VIDES } from './quotes.js';
import { svgCourbe, barresCategories } from './charts.js';

const VUES = [
  { id: 'accueil', label: 'Accueil', icone: '🏠' },
  { id: 'depenses', label: 'Dépenses', icone: '🧾' },
  { id: 'epargne', label: 'Épargne', icone: '💼' },
  { id: 'objectifs', label: 'Objectifs', icone: '🎯' },
  { id: 'reglages', label: 'Réglages', icone: '⚙️' },
];

let etat = charger();
let coursData = COURS_VIDES;
let moisSelection = moisCourant();

function h(texte) {
  return String(texte ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function aujourdhui() {
  const maintenant = new Date();
  const mois = String(maintenant.getMonth() + 1).padStart(2, '0');
  const jour = String(maintenant.getDate()).padStart(2, '0');
  return `${maintenant.getFullYear()}-${mois}-${jour}`;
}

function moisFr(mois) {
  if (!/^\d{4}-\d{2}$/.test(mois)) return mois;
  return new Date(`${mois}-01T12:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
}

function decalerMois(mois, delta) {
  const [annee, numero] = mois.split('-').map(Number);
  const date = new Date(annee, numero - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function toast(texte) {
  const elite = document.createElement('div');
  elite.className = 'toast';
  elite.textContent = texte;
  document.body.appendChild(elite);
  setTimeout(() => elite.remove(), 3500);
}

function fonctionPrix(ligne) {
  const prix = prixPour(ligne, coursData);
  return prix ? prix.prixCents : null;
}

function majEtRendre() {
  const snapshot = snapshotCourant(etat, fonctionPrix);
  const index = etat.snapshots.findIndex((s) => s.mois === snapshot.mois);
  if (index >= 0) etat.snapshots[index] = snapshot;
  else etat.snapshots.push(snapshot);
  sauvegarder(etat);
  rendre();
}

function vueCourante() {
  const hash = location.hash.replace('#/', '') || 'accueil';
  return VUES.some((v) => v.id === hash) ? hash : 'accueil';
}

function rendreNav(active) {
  document.getElementById('nav-bas').innerHTML = VUES.map((v) => `
    <a class="nav-item ${v.id === active ? 'actif' : ''}" href="#/${v.id}">
      <span class="nav-icone" aria-hidden="true">${v.icone}</span>
      <span>${v.label}</span>
    </a>`).join('');
}

function rendre() {
  const vue = vueCourante();
  const rendus = { accueil: vueAccueil, depenses: vueDepenses, epargne: vueEpargne, objectifs: vueObjectifs, reglages: vueReglages };
  document.getElementById('app').innerHTML = rendus[vue]();
  rendreNav(vue);
}

function blocMontant(label, valeur, classe = '') {
  return `<div class="bloc-montant"><div class="label">${h(label)}</div><div class="valeur ${classe}">${h(valeur)}</div></div>`;
}

function pistePourcentage(part, total) {
  if (total <= 0) return '';
  const pct = Math.min(100, Math.max(0, Math.round((part / total) * 100)));
  return `<div class="piste"><div class="remplissage ${part > total ? 'negatif' : ''}" style="width:${pct}%"></div></div>`;
}

function vueAccueil() {
  const mois = moisCourant();
  const depenses = totalDepensesMois(etat, mois);
  const epargne = etat.versements.filter((v) => moisDe(v.date) === mois).reduce((s, v) => s + v.montantCents, 0);
  const reste = resteDisponible(etat, mois);
  const budget = etat.profil.budgetDepensesMensuelCents;
  const patrimoine = snapshotCourant(etat, fonctionPrix).patrimoineCents;
  const points = snapshotsGraphique(etat.snapshots, 6).map((s) => ({
    label: new Date(`${s.mois}-01T12:00:00`).toLocaleDateString('fr-FR', { month: 'short' }),
    valeur: s.patrimoineCents,
  }));
  return `
  <header class="entete"><h1>GestIT</h1><p class="texte-doux">${h(moisFr(mois))}</p></header>
  <section class="carte carte-principal">
    <h2>Ce mois-ci</h2>
    <div class="grille-2">
      ${blocMontant('Salaire', formatEuro(etat.profil.salaireMensuelCents))}
      ${blocMontant('Dépenses', formatEuro(depenses))}
      ${blocMontant('Épargne versée', formatEuro(epargne))}
      ${blocMontant('Reste disponible', formatEuro(reste), reste >= 0 ? 'positif' : 'negatif')}
    </div>
  </section>
  <section class="carte">
    <div class="ligne-titre"><h2>Patrimoine total</h2><span class="montant">${h(formatEuro(patrimoine))}</span></div>
    ${svgCourbe(points)}
    <p class="aide">Épargne et objectifs uniquement. Le reste disponible du mois n’est pas inclus.</p>
  </section>
  <section class="carte">
    <div class="ligne-titre"><h2>Dépenses par catégorie</h2><span class="texte-doux">${budget > 0 ? `budget ${h(formatEuro(budget))}` : 'sans budget global'}</span></div>
    ${budget > 0 ? `<p>Reste sur le budget global : <strong class="${budget - depenses >= 0 ? 'positif' : 'negatif'}">${h(formatEuro(budget - depenses))}</strong></p>${pistePourcentage(depenses, budget)}` : ''}
    ${barresCategories(suiviCategories(etat, mois))}
  </section>`;
}

function nomCategorie(id) {
  const categorie = etat.categories.find((c) => c.id === id);
  return categorie ? categorie.nom : 'Sans catégorie';
}

function vueDepenses() {
  const depenses = totalDepensesMois(etat, moisSelection);
  const budget = etat.profil.budgetDepensesMensuelCents;
  const suivi = suiviCategories(etat, moisSelection);
  const duMois = etat.depenses
    .filter((d) => moisDe(d.date) === moisSelection)
    .sort((a, b) => b.date.localeCompare(a.date));
  const dateDefaut = moisSelection === moisCourant() ? aujourdhui() : `${moisSelection}-01`;
  return `
  <header class="entete"><h1>Dépenses</h1></header>
  <div class="mois-nav">
    <button class="btn btn-petit btn-secondaire" data-action="mois-prev" aria-label="Mois précédent">←</button>
    <strong>${h(moisFr(moisSelection))}</strong>
    <button class="btn btn-petit btn-secondaire" data-action="mois-suiv" aria-label="Mois suivant">→</button>
  </div>
  <section class="carte">
    <div class="ligne-titre"><h2>Budget global</h2><span>${h(formatEuro(depenses))} ${budget > 0 ? `/ ${h(formatEuro(budget))}` : ''}</span></div>
    ${budget > 0 ? `<p>Reste : <strong class="${budget - depenses >= 0 ? 'positif' : 'negatif'}">${h(formatEuro(budget - depenses))}</strong></p>${pistePourcentage(depenses, budget)}` : '<p class="aide">Définissez un budget global dans les Réglages.</p>'}
  </section>
  <section class="carte">
    <h2>Reste par catégorie</h2>
    ${suivi.map((l) => `
      <div class="ligne-item">
        <div>
          <strong>${h(l.nom)}</strong>
          <div class="aide">${h(formatEuro(l.depenseCents))} dépensés ${l.budgetCents > 0 ? `/ ${h(formatEuro(l.budgetCents))}` : '(hors budget)'}</div>
          ${l.budgetCents > 0 ? pistePourcentage(l.depenseCents, l.budgetCents) : ''}
          ${l.resteCents != null ? `<div class="aide">Reste : <span class="${l.resteCents >= 0 ? 'positif' : 'negatif'}">${h(formatEuro(l.resteCents))}</span></div>` : ''}
        </div>
        <div class="actions">
          <button class="btn btn-petit btn-secondaire" data-action="modifier-categorie" data-id="${h(l.categorieId)}">Modifier</button>
          ${etat.categories.some((c) => c.id === l.categorieId) ? `<button class="btn btn-petit btn-danger" data-action="supprimer-categorie" data-id="${h(l.categorieId)}">Suppr.</button>` : ''}
        </div>
      </div>`).join('')}
    <button class="btn btn-petit btn-secondaire" data-action="ajouter-categorie">+ Nouvelle catégorie</button>
  </section>
  <section class="carte">
    <h2>Ajouter une dépense</h2>
    <form data-form="depense">
      <label class="champ"><span>Montant (€)</span><input name="montant" inputmode="decimal" placeholder="ex. 12,50" required /></label>
      <label class="champ"><span>Catégorie</span><select name="categorieId">${etat.categories.map((c) => `<option value="${h(c.id)}">${h(c.nom)}</option>`).join('')}</select></label>
      <label class="champ"><span>Date</span><input type="date" name="date" value="${dateDefaut}" required /></label>
      <label class="champ"><span>Note (facultatif)</span><input name="note" placeholder="ex. courses" /></label>
      <button class="btn" type="submit">Ajouter la dépense</button>
    </form>
  </section>
  <section class="carte">
    <h2>Historique · ${h(moisFr(moisSelection))}</h2>
    ${duMois.length === 0 ? '<p class="vide">Aucune dépense ce mois-ci.</p>' : duMois.map((d) => `
      <div class="ligne-item">
        <div>
          <strong>${h(formatEuro(d.montantCents))}</strong>
          <div class="aide">${h(formatDate(d.date))} · ${h(nomCategorie(d.categorieId))}${d.note ? ` · ${h(d.note)}` : ''}</div>
        </div>
        <button class="btn btn-petit btn-danger" data-action="supprimer-depense" data-id="${h(d.id)}">Suppr.</button>
      </div>`).join('')}
  </section>`;
}

function badgePrix(ligne) {
  const prix = prixPour(ligne, coursData);
  if (!prix) return '<span class="badge">cours absent : prix d’achat utilisé</span>';
  const infos = [];
  if (prix.manuel) infos.push('saisie manuelle');
  else infos.push(h(prix.source));
  if (prix.date) infos.push(h(formatDateHeure(prix.date)));
  if (prix.differe) infos.push('différé');
  return `<span class="badge">${infos.join(' · ')}</span>`;
}

function vueEpargne() {
  const totalPeaCalc = totalPea(etat, fonctionPrix);
  return `
  <header class="entete"><h1>Épargne</h1></header>
  <section class="carte">
    <div class="ligne-titre"><h2>Cours de bourse</h2><button class="btn btn-petit btn-secondaire" data-action="actualiser-cours">Actualiser</button></div>
    <p class="aide">Dernière mise à jour automatique : ${h(coursData.maj ? formatDateHeure(coursData.maj) : 'jamais')} · source : ${h(coursData.source)}. Les cours gratuits sont souvent différés. En cas d’échec, saisissez le prix vous-même via « Prix manuel ».</p>
  </section>
  <section class="carte">
    <div class="ligne-titre"><h2>PEA</h2><span class="montant ${totalPeaCalc.gainCents >= 0 ? 'positif' : 'negatif'}">${h(formatEuro(totalPeaCalc.gainCents))} (${h(formatPourcentage(totalPeaCalc.gainPct))})</span></div>
    <div class="grille-2">
      ${blocMontant('Total investi', formatEuro(totalPeaCalc.investiCents))}
      ${blocMontant('Valeur actuelle', formatEuro(totalPeaCalc.valeurCents))}
      ${blocMontant('Liquidités', formatEuro(etat.pea.liquiditesCents))}
      ${blocMontant('Versement mensuel', formatEuro(etat.pea.versementMensuelCents))}
    </div>
    <button class="btn btn-petit" data-action="pea-versement">+ Versement</button>
    <button class="btn btn-petit btn-secondaire" data-action="pea-versement-mensuel">Modifier le versement mensuel</button>
    <button class="btn btn-petit btn-secondaire" data-action="pea-ligne-ajout">+ Ligne (titre ou ETF)</button>
    ${etat.pea.lignes.length === 0 ? '<p class="vide">Aucune ligne. Ajoutez vos titres avec quantité, prix d’achat et date.</p>' : etat.pea.lignes.map((l) => {
      const prix = prixPour(l, coursData);
      const calcul = lignePeaCalc(l, prix ? prix.prixCents : null);
      return `
      <div class="ligne-item">
        <div>
          <strong>${h(l.nom)}</strong> <span class="aide">${h(formatQuantite(l.quantiteMicro))} × ${h(formatEuro(calcul.prixUtiliseCents))}</span>
          <div class="aide">Investi ${h(formatEuro(calcul.investiCents))} · Valeur ${h(formatEuro(calcul.valeurCents))}</div>
          <div class="${calcul.gainCents >= 0 ? 'positif' : 'negatif'}">${h(formatEuro(calcul.gainCents))} (${h(formatPourcentage(calcul.gainPct))})</div>
          ${badgePrix(l)}
        </div>
        <div class="actions">
          <button class="btn btn-petit btn-secondaire" data-action="pea-prix-manuel" data-id="${h(l.id)}">Prix manuel</button>
          ${l.prixActuelCents != null ? `<button class="btn btn-petit btn-secondaire" data-action="pea-prix-auto" data-id="${h(l.id)}">Cours auto</button>` : ''}
          <button class="btn btn-petit btn-secondaire" data-action="pea-ligne-modifier" data-id="${h(l.id)}">Modifier</button>
          <button class="btn btn-petit btn-danger" data-action="pea-ligne-supprimer" data-id="${h(l.id)}">Suppr.</button>
        </div>
      </div>`;
    }).join('')}
  </section>
  <section class="carte">
    <div class="ligne-titre"><h2>Épargne salariale</h2><button class="btn btn-petit btn-secondaire" data-action="salariale-ajout">+ Ajouter</button></div>
    ${etat.salariales.length === 0 ? '<p class="vide">Aucun plan d’épargne salariale.</p>' : etat.salariales.map((s) => {
      const infos = infosSalariale(s);
      return `
      <div class="ligne-item">
        <div>
          <strong>${h(s.entreprise)}</strong>
          <div class="aide">${h(formatQuantite(s.nbPartsMicro))} parts · versé ${h(formatEuro(s.totalVerseCents))} (dont abondement ${h(formatEuro(infos.abondementCents))}, vos versements ${h(formatEuro(infos.mesVersementsCents))})</div>
          <div>Valeur actuelle : ${h(formatEuro(s.valeurActuelleCents))} ${s.dateValeur ? `<span class="aide">au ${h(formatDate(s.dateValeur))}</span>` : ''}</div>
          <div class="${infos.gainCents >= 0 ? 'positif' : 'negatif'}">Gain depuis le début : ${h(formatEuro(infos.gainCents))} (${h(formatPourcentage(infos.gainPct))})</div>
        </div>
        <div class="actions">
          <button class="btn btn-petit btn-secondaire" data-action="salariale-versement" data-id="${h(s.id)}">+ Versement</button>
          <button class="btn btn-petit btn-secondaire" data-action="salariale-modifier" data-id="${h(s.id)}">Modifier</button>
          <button class="btn btn-petit btn-danger" data-action="salariale-supprimer" data-id="${h(s.id)}">Suppr.</button>
        </div>
      </div>`;
    }).join('')}
  </section>
  <section class="carte">
    <div class="ligne-titre"><h2>Autres épargnes</h2><button class="btn btn-petit btn-secondaire" data-action="autre-ajout">+ Ajouter</button></div>
    ${etat.autres.length === 0 ? '<p class="vide">Livret A, LDDS, compte à terme… ajoutez vos autres épargnes.</p>' : etat.autres.map((a) => `
      <div class="ligne-item">
        <div>
          <strong>${h(a.nom)}</strong>
          <div class="aide">Montant ${h(formatEuro(a.montantCents))} · versement mensuel ${h(formatEuro(a.versementMensuelCents))}</div>
        </div>
        <div class="actions">
          <button class="btn btn-petit btn-secondaire" data-action="autre-versement" data-id="${h(a.id)}">+ Versement</button>
          <button class="btn btn-petit btn-secondaire" data-action="autre-modifier" data-id="${h(a.id)}">Modifier</button>
          <button class="btn btn-petit btn-danger" data-action="autre-supprimer" data-id="${h(a.id)}">Suppr.</button>
        </div>
      </div>`).join('')}
  </section>`;
}

function vueObjectifs() {
  const maintenant = new Date();
  return `
  <header class="entete">
    <h1>Objectifs</h1>
    <button class="btn btn-petit" data-action="objectif-ajout">+ Nouvel objectif</button>
  </header>
  ${etat.objectifs.length === 0 ? '<section class="carte"><p class="vide">Ex. voyage, projet, précaution… créez votre premier objectif.</p></section>' : etat.objectifs.map((o) => {
    const infos = infosObjectif(o, maintenant);
    const pct = o.montantViseCents > 0 ? Math.min(100, Math.round((o.montantMisDeCoteCents / o.montantViseCents) * 100)) : 0;
    return `
    <section class="carte">
      <div class="ligne-titre"><h2>${h(o.nom)}</h2><span class="montant">${pct} %</span></div>
      ${pistePourcentage(o.montantMisDeCoteCents, o.montantViseCents)}
      <p>Mis de côté : <strong>${h(formatEuro(o.montantMisDeCoteCents))}</strong> / ${h(formatEuro(o.montantViseCents))}</p>
      <p>Date souhaitée : ${h(o.dateSouhaite ? moisFr(o.dateSouhaite) : 'non définie')}</p>
      <p>Reste à épargner : <strong>${h(formatEuro(infos.resteCents))}</strong></p>
      ${infos.resteCents > 0 ? `<p>À épargner par mois : <strong>${h(formatEuro(infos.aEpargnerParMoisCents))}</strong>${infos.dateDepassee ? ' <span class="badge">date dépassée</span>' : ` <span class="aide">sur ${infos.moisRestants} mois</span>`}</p>` : '<p class="positif">Objectif atteint !</p>'}
      <button class="btn btn-petit" data-action="objectif-versement" data-id="${h(o.id)}">+ Versement</button>
      <button class="btn btn-petit btn-secondaire" data-action="objectif-modifier" data-id="${h(o.id)}">Modifier</button>
      <button class="btn btn-petit btn-danger" data-action="objectif-supprimer" data-id="${h(o.id)}">Suppr.</button>
    </section>`;
  }).join('')}`;
}

function vueReglages() {
  return `
  <header class="entete"><h1>Réglages</h1></header>
  <section class="carte">
    <h2>Salaire et budget</h2>
    <form data-form="profil">
      <label class="champ"><span>Salaire mensuel (€)</span><input name="salaire" inputmode="decimal" value="${h(formatEuroInput(etat.profil.salaireMensuelCents))}" /></label>
      <label class="champ"><span>Budget dépenses global mensuel (€)</span><input name="budget" inputmode="decimal" value="${h(formatEuroInput(etat.profil.budgetDepensesMensuelCents))}" /></label>
      <button class="btn" type="submit">Enregistrer</button>
    </form>
  </section>
  <section class="carte">
    <h2>Thème</h2>
    <div>
      ${['auto', 'clair', 'sombre'].map((t) => `<button class="btn btn-petit ${etat.preferences.theme === t ? '' : 'btn-secondaire'}" data-action="theme" data-valeur="${t}">${t === 'auto' ? 'Automatique' : t === 'clair' ? 'Clair' : 'Sombre'}</button>`).join('')}
    </div>
  </section>
  <section class="carte">
    <h2>Sauvegarde</h2>
    <p class="aide">Vos données sont stockées uniquement sur cet appareil (navigateur du téléphone). Exportez régulièrement un fichier de sauvegarde.</p>
    <button class="btn btn-petit" data-action="exporter">Exporter la sauvegarde (JSON)</button>
    <label class="btn btn-petit btn-secondaire" for="import-fichier">Importer une sauvegarde</label>
    <input type="file" id="import-fichier" accept="application/json,.json" hidden />
  </section>
  <section class="carte">
    <h2>Zone sensible</h2>
    <button class="btn btn-petit btn-danger" data-action="effacer">Effacer toutes les données</button>
  </section>
  <section class="carte">
    <h2>À propos</h2>
    <p class="aide">GestIT 1.0.0 · application web installable (PWA), sans compte et sans serveur de données. Les cours automatiques proviennent de services publics gratuits, non officiels et souvent différés.</p>
  </section>`;
}

function fermerModale() {
  const modale = document.getElementById('modale');
  modale.hidden = true;
  modale.innerHTML = '';
}

function erreurModale(texte) {
  const zone = document.querySelector('#modale [data-erreur]');
  if (zone) {
    zone.textContent = texte;
    zone.hidden = false;
  }
  return false;
}

function champHtml(champ, valeur) {
  const requis = champ.requis ? ' required' : '';
  const aide = champ.aide ? `<p class="aide">${h(champ.aide)}</p>` : '';
  let controle = '';
  if (champ.type === 'select') {
    controle = `<select name="${h(champ.nom)}"${requis}>${(champ.options ?? []).map((o) => `<option value="${h(o.value)}" ${String(o.value) === String(valeur ?? '') ? 'selected' : ''}>${h(o.label)}</option>`).join('')}</select>`;
  } else if (champ.type === 'montant') {
    controle = `<input name="${h(champ.nom)}" inputmode="decimal" placeholder="0,00" value="${valeur == null ? '' : h(formatEuroInput(valeur))}"${requis} />`;
  } else if (champ.type === 'quantite') {
    controle = `<input name="${h(champ.nom)}" inputmode="decimal" placeholder="ex. 10 ou 2,5" value="${valeur == null ? '' : h(formatQuantite(valeur))}"${requis} />`;
  } else if (champ.type === 'date') {
    controle = `<input type="date" name="${h(champ.nom)}" value="${h(valeur ?? '')}"${requis} />`;
  } else if (champ.type === 'mois') {
    controle = `<input type="month" name="${h(champ.nom)}" value="${h(valeur ?? '')}"${requis} />`;
  } else if (champ.liste) {
    controle = `<input name="${h(champ.nom)}" list="liste-${h(champ.nom)}" value="${h(valeur ?? '')}"${requis} /><datalist id="liste-${h(champ.nom)}">${champ.liste.map((o) => `<option value="${h(o.value)}">${h(o.label)}</option>`).join('')}</datalist>`;
  } else {
    controle = `<input name="${h(champ.nom)}" value="${h(valeur ?? '')}"${requis} />`;
  }
  return `<label class="champ"><span>${h(champ.label)}</span>${controle}</label>${aide}`;
}

function ouvrirModale({ titre, champs, valeurs = {}, surSoumettre }) {
  const modale = document.getElementById('modale');
  modale.innerHTML = `
    <div class="modale-boite" role="dialog" aria-modal="true" aria-label="${h(titre)}">
      <h2>${h(titre)}</h2>
      <form data-form="modale">
        ${champs.map((c) => champHtml(c, valeurs[c.nom])).join('')}
        <p class="erreur" data-erreur hidden></p>
        <button class="btn" type="submit">Enregistrer</button>
        <button class="btn btn-secondaire" type="button" data-action="fermer-modale">Annuler</button>
      </form>
    </div>`;
  modale.hidden = false;
  modale._surSoumettre = (form) => {
    const donnees = new FormData(form);
    const resultat = {};
    for (const champ of champs) {
      const brut = donnees.get(champ.nom);
      if (champ.type === 'montant') {
        const valeur = brut == null || String(brut).trim() === '' ? 0 : parseMontant(brut);
        if (valeur == null) return erreurModale(`Montant invalide pour « ${champ.label} ».`);
        resultat[champ.nom] = valeur;
      } else if (champ.type === 'quantite') {
        const valeur = parseQuantite(brut);
        if (valeur == null || (champ.requis && valeur <= 0)) return erreurModale(`Quantité invalide pour « ${champ.label} ».`);
        resultat[champ.nom] = valeur;
      } else {
        const valeur = typeof brut === 'string' ? brut.trim() : brut;
        if (champ.requis && !valeur) return erreurModale(`Champ requis : ${champ.label}.`);
        resultat[champ.nom] = valeur;
      }
    }
    const suite = surSoumettre(resultat);
    if (suite instanceof Promise) {
      return suite.then((r) => { if (r !== false) fermerModale(); });
    }
    if (suite !== false) fermerModale();
    return true;
  };
}

function modaleVersement(titre, surValider) {
  ouvrirModale({
    titre,
    champs: [
      { nom: 'montantCents', label: 'Montant du versement (€)', type: 'montant', requis: true },
      { nom: 'date', label: 'Date', type: 'date', requis: true },
    ],
    valeurs: { date: aujourdhui() },
    surSoumettre: (v) => {
      if (v.montantCents <= 0) return erreurModale('Le montant doit être supérieur à zéro.');
      surValider(v);
      return true;
    },
  });
}

function enregistrerVersement(source, refId, montantCents, date) {
  etat.versements.push({ id: uid(), date, montantCents, source, refId });
}

function modaleCategorie(categorie = null) {
  ouvrirModale({
    titre: categorie ? 'Modifier la catégorie' : 'Nouvelle catégorie',
    champs: [
      { nom: 'nom', label: 'Nom', type: 'texte', requis: true },
      { nom: 'budgetMensuelCents', label: 'Budget mensuel (€)', type: 'montant', aide: '0 = pas de budget pour cette catégorie.' },
    ],
    valeurs: categorie ?? { nom: '', budgetMensuelCents: 0 },
    surSoumettre: (v) => {
      if (!v.nom) return erreurModale('Le nom est requis.');
      if (categorie) {
        categorie.nom = v.nom;
        categorie.budgetMensuelCents = v.budgetMensuelCents;
      } else {
        etat.categories.push({ id: uid(), nom: v.nom, budgetMensuelCents: v.budgetMensuelCents });
      }
      majEtRendre();
      return true;
    },
  });
}

function modaleLignePea(ligne = null) {
  const symboles = Object.entries(coursData.quotes ?? {}).map(([value, q]) => ({ value, label: q.nom ? `${q.nom} (${value})` : value }));
  ouvrirModale({
    titre: ligne ? 'Modifier la ligne PEA' : 'Nouvelle ligne PEA',
    champs: [
      { nom: 'nom', label: 'Nom', type: 'texte', requis: true, aide: 'ex. LVMH, ETF MSCI World…' },
      { nom: 'isin', label: 'Code ISIN (facultatif)', type: 'texte', aide: 'ex. FR0000121014' },
      { nom: 'symbole', label: 'Symbole bourse (facultatif)', type: 'texte', liste: symboles, aide: 'ex. MC.PA pour LVMH sur Euronext Paris. Permet de récupérer le cours automatiquement.' },
      { nom: 'quantiteMicro', label: 'Quantité', type: 'quantite', requis: true },
      { nom: 'prixAchatCents', label: 'Prix d’achat unitaire (€)', type: 'montant', requis: true },
      { nom: 'dateAchat', label: 'Date d’achat', type: 'date' },
      { nom: 'prixActuelCents', label: 'Prix actuel (€, facultatif)', type: 'montant', aide: 'Laissez vide pour utiliser le cours automatique.' },
    ],
    valeurs: ligne ?? { nom: '', isin: '', symbole: '', quantiteMicro: null, prixAchatCents: null, dateAchat: aujourdhui(), prixActuelCents: null },
    surSoumettre: (v) => {
      if (ligne) {
        const prixPrecedent = ligne.prixActuelCents;
        Object.assign(ligne, v);
        ligne.symbole = v.symbole.toUpperCase();
        if (v.prixActuelCents <= 0) {
          ligne.prixActuelCents = null;
          ligne.datePrixManuel = null;
        } else if (prixPrecedent !== v.prixActuelCents) {
          ligne.datePrixManuel = aujourdhui();
        }
      } else {
        etat.pea.lignes.push({
          id: uid(), nom: v.nom, isin: v.isin, symbole: v.symbole.toUpperCase(),
          quantiteMicro: v.quantiteMicro, prixAchatCents: v.prixAchatCents, dateAchat: v.dateAchat,
          prixActuelCents: v.prixActuelCents > 0 ? v.prixActuelCents : null,
          datePrixManuel: v.prixActuelCents > 0 ? aujourdhui() : null,
        });
      }
      majEtRendre();
      return true;
    },
  });
}

function modaleSalariale(salariale = null) {
  ouvrirModale({
    titre: salariale ? 'Modifier l’épargne salariale' : 'Nouvelle épargne salariale',
    champs: [
      { nom: 'entreprise', label: 'Nom de l’entreprise', type: 'texte', requis: true },
      { nom: 'nbPartsMicro', label: 'Nombre de parts ou d’actions', type: 'quantite' },
      { nom: 'totalVerseCents', label: 'Total versé (€)', type: 'montant', aide: 'Vos versements + l’abondement de l’employeur.' },
      { nom: 'abondementCents', label: 'Dont abondement employer (€)', type: 'montant' },
      { nom: 'valeurActuelleCents', label: 'Valeur actuelle (€)', type: 'montant', aide: 'Saisie manuelle, faute de cours public.' },
      { nom: 'dateValeur', label: 'Date de cette valeur', type: 'date' },
    ],
    valeurs: salariale ?? { entreprise: '', nbPartsMicro: 0, totalVerseCents: 0, abondementCents: 0, valeurActuelleCents: 0, dateValeur: aujourdhui() },
    surSoumettre: (v) => {
      if (v.abondementCents > v.totalVerseCents) return erreurModale('L’abondement ne peut pas dépasser le total versé.');
      if (salariale) Object.assign(salariale, v);
      else etat.salariales.push({ id: uid(), ...v });
      majEtRendre();
      return true;
    },
  });
}

function modaleAutre(autre = null) {
  ouvrirModale({
    titre: autre ? 'Modifier cette épargne' : 'Nouvelle épargne',
    champs: [
      { nom: 'nom', label: 'Nom', type: 'texte', requis: true, aide: 'ex. Livret A, LDDS, compte à terme…' },
      { nom: 'montantCents', label: 'Montant actuel (€)', type: 'montant' },
      { nom: 'versementMensuelCents', label: 'Versement mensuel (€)', type: 'montant' },
    ],
    valeurs: autre ?? { nom: '', montantCents: 0, versementMensuelCents: 0 },
    surSoumettre: (v) => {
      if (!v.nom) return erreurModale('Le nom est requis.');
      if (autre) Object.assign(autre, v);
      else etat.autres.push({ id: uid(), ...v });
      majEtRendre();
      return true;
    },
  });
}

function modaleObjectif(objectif = null) {
  ouvrirModale({
    titre: objectif ? 'Modifier l’objectif' : 'Nouvel objectif',
    champs: [
      { nom: 'nom', label: 'Destination ou type', type: 'texte', requis: true, aide: 'ex. Voyage au Japon' },
      { nom: 'montantViseCents', label: 'Montant visé (€)', type: 'montant', requis: true },
      { nom: 'montantMisDeCoteCents', label: 'Déjà mis de côté (€)', type: 'montant' },
      { nom: 'dateSouhaite', label: 'Date souhaitée', type: 'mois' },
    ],
    valeurs: objectif ?? { nom: '', montantViseCents: null, montantMisDeCoteCents: 0, dateSouhaite: '' },
    surSoumettre: (v) => {
      if (!v.nom) return erreurModale('Le nom est requis.');
      if (v.montantViseCents <= 0) return erreurModale('Le montant visé doit être supérieur à zéro.');
      if (v.montantMisDeCoteCents > v.montantViseCents) return erreurModale('Le montant mis de côté dépasse le montant visé.');
      if (objectif) Object.assign(objectif, v);
      else etat.objectifs.push({ id: uid(), ...v });
      majEtRendre();
      return true;
    },
  });
}

function exporterFichier() {
  const blob = new Blob([exporter(etat)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = `gestit-sauvegarde-${aujourdhui()}.json`;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Sauvegarde exportée.');
}

async function importerFichier(input) {
  const fichier = input.files?.[0];
  if (!fichier) return;
  try {
    const nouvelEtat = importer(await fichier.text());
    if (!confirm('Importer cette sauvegarde remplace toutes les données actuelles. Continuer ?')) return;
    etat = nouvelEtat;
    majEtRendre();
    toast('Sauvegarde importée.');
  } catch (err) {
    toast(`Import impossible : ${err.message}`);
  }
  input.value = '';
}

async function actualiserCours() {
  toast('Actualisation des cours…');
  try {
    coursData = await chargerCours();
  } catch {
    toast('Fichier de cours indisponible. Saisissez les prix manuellement.');
  }
  const aTester = [...new Set(
    etat.pea.lignes
      .filter((l) => l.symbole && l.prixActuelCents == null && !coursData.quotes[l.symbole])
      .map((l) => l.symbole),
  )].slice(0, 5);
  let trouves = 0;
  for (const symbole of aTester) {
    try {
      const prix = await fetchYahooDirect(symbole);
      coursData.quotes[symbole] = { nom: symbole, ...prix };
      trouves += 1;
    } catch {
      continue;
    }
  }
  toast(trouves > 0
    ? `${trouves} cours récupérés en direct (souvent différés).`
    : 'Cours automatiques indisponibles. Saisissez les prix manuellement.');
  rendre();
}

function appliquerTheme() {
  const theme = etat.preferences.theme;
  if (theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

const ACTIONS = {
  'fermer-modale': () => fermerModale(),
  'mois-prev': () => { moisSelection = decalerMois(moisSelection, -1); rendre(); },
  'mois-suiv': () => { moisSelection = decalerMois(moisSelection, 1); rendre(); },
  'ajouter-categorie': () => modaleCategorie(),
  'modifier-categorie': (id) => {
    const categorie = etat.categories.find((c) => c.id === id);
    if (categorie) modaleCategorie(categorie);
    else toast('Cette ligne est « Sans catégorie » : modifiez la catégorie de chaque dépense.');
  },
  'supprimer-categorie': (id) => {
    const categorie = etat.categories.find((c) => c.id === id);
    if (!categorie) return;
    if (!confirm(`Supprimer la catégorie « ${categorie.nom} » ? Les dépenses associées passeront « Sans catégorie ».`)) return;
    etat.categories = etat.categories.filter((c) => c.id !== id);
    for (const d of etat.depenses) if (d.categorieId === id) d.categorieId = null;
    majEtRendre();
  },
  'supprimer-depense': (id) => {
    if (!confirm('Supprimer cette dépense ?')) return;
    etat.depenses = etat.depenses.filter((d) => d.id !== id);
    majEtRendre();
  },
  'pea-versement': () => modaleVersement('Versement sur le PEA', (v) => {
    etat.pea.liquiditesCents += v.montantCents;
    enregistrerVersement('pea', 'pea', v.montantCents, v.date);
    majEtRendre();
  }),
  'pea-versement-mensuel': () => ouvrirModale({
    titre: 'Versement mensuel prévu sur le PEA',
    champs: [{ nom: 'versementMensuelCents', label: 'Versement mensuel (€)', type: 'montant' }],
    valeurs: { versementMensuelCents: etat.pea.versementMensuelCents },
    surSoumettre: (v) => { etat.pea.versementMensuelCents = v.versementMensuelCents; majEtRendre(); return true; },
  }),
  'pea-ligne-ajout': () => modaleLignePea(),
  'pea-ligne-modifier': (id) => {
    const ligne = etat.pea.lignes.find((l) => l.id === id);
    if (ligne) modaleLignePea(ligne);
  },
  'pea-ligne-supprimer': (id) => {
    if (!confirm('Supprimer cette ligne du PEA ?')) return;
    etat.pea.lignes = etat.pea.lignes.filter((l) => l.id !== id);
    majEtRendre();
  },
  'pea-prix-manuel': (id) => {
    const ligne = etat.pea.lignes.find((l) => l.id === id);
    if (!ligne) return;
    ouvrirModale({
      titre: `Prix actuel manuel · ${ligne.nom}`,
      champs: [{ nom: 'prixActuelCents', label: 'Prix actuel unitaire (€)', type: 'montant', requis: true }],
      valeurs: { prixActuelCents: ligne.prixActuelCents },
      surSoumettre: (v) => {
        if (v.prixActuelCents <= 0) return erreurModale('Le prix doit être supérieur à zéro.');
        ligne.prixActuelCents = v.prixActuelCents;
        ligne.datePrixManuel = aujourdhui();
        majEtRendre();
        return true;
      },
    });
  },
  'pea-prix-auto': (id) => {
    const ligne = etat.pea.lignes.find((l) => l.id === id);
    if (ligne) {
      ligne.prixActuelCents = null;
      ligne.datePrixManuel = null;
      majEtRendre();
    }
  },
  'salariale-ajout': () => modaleSalariale(),
  'salariale-modifier': (id) => {
    const salariale = etat.salariales.find((s) => s.id === id);
    if (salariale) modaleSalariale(salariale);
  },
  'salariale-supprimer': (id) => {
    if (!confirm('Supprimer ce plan d’épargne salariale ?')) return;
    etat.salariales = etat.salariales.filter((s) => s.id !== id);
    majEtRendre();
  },
  'salariale-versement': (id) => {
    const salariale = etat.salariales.find((s) => s.id === id);
    if (!salariale) return;
    modaleVersement(`Versement · ${salariale.entreprise}`, (v) => {
      salariale.totalVerseCents += v.montantCents;
      salariale.valeurActuelleCents += v.montantCents;
      enregistrerVersement('salariale', salariale.id, v.montantCents, v.date);
      majEtRendre();
    });
  },
  'autre-ajout': () => modaleAutre(),
  'autre-modifier': (id) => {
    const autre = etat.autres.find((a) => a.id === id);
    if (autre) modaleAutre(autre);
  },
  'autre-supprimer': (id) => {
    if (!confirm('Supprimer cette épargne ?')) return;
    etat.autres = etat.autres.filter((a) => a.id !== id);
    majEtRendre();
  },
  'autre-versement': (id) => {
    const autre = etat.autres.find((a) => a.id === id);
    if (!autre) return;
    modaleVersement(`Versement · ${autre.nom}`, (v) => {
      autre.montantCents += v.montantCents;
      enregistrerVersement('autre', autre.id, v.montantCents, v.date);
      majEtRendre();
    });
  },
  'objectif-ajout': () => modaleObjectif(),
  'objectif-modifier': (id) => {
    const objectif = etat.objectifs.find((o) => o.id === id);
    if (objectif) modaleObjectif(objectif);
  },
  'objectif-supprimer': (id) => {
    if (!confirm('Supprimer cet objectif ?')) return;
    etat.objectifs = etat.objectifs.filter((o) => o.id !== id);
    majEtRendre();
  },
  'objectif-versement': (id) => {
    const objectif = etat.objectifs.find((o) => o.id === id);
    if (!objectif) return;
    modaleVersement(`Versement · ${objectif.nom}`, (v) => {
      objectif.montantMisDeCoteCents += v.montantCents;
      enregistrerVersement('objectif', objectif.id, v.montantCents, v.date);
      majEtRendre();
    });
  },
  'actualiser-cours': () => actualiserCours(),
  theme: (id, cible) => {
    etat.preferences.theme = cible.dataset.valeur;
    appliquerTheme();
    sauvegarder(etat);
    rendre();
  },
  exporter: () => exporterFichier(),
  effacer: () => {
    if (!confirm('Effacer TOUTES les données de l’application ? Exportez d’abord une sauvegarde.')) return;
    if (!confirm('Dernière confirmation : tout effacer ?')) return;
    etat = etatInitial();
    majEtRendre();
    toast('Données effacées.');
  },
};

const FORMULAIRES = {
  depense: (form) => {
    const donnees = new FormData(form);
    const montantCents = parseMontant(donnees.get('montant'));
    if (montantCents == null || montantCents <= 0) {
      toast('Montant invalide. Exemple : 12,50');
      return;
    }
    const date = String(donnees.get('date') ?? '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      toast('Date invalide.');
      return;
    }
    etat.depenses.push({
      id: uid(),
      date,
      montantCents,
      categorieId: donnees.get('categorieId') || null,
      note: String(donnees.get('note') ?? '').trim(),
    });
    form.reset();
    majEtRendre();
    toast('Dépense ajoutée.');
  },
  profil: (form) => {
    const donnees = new FormData(form);
    const salaire = parseMontant(donnees.get('salaire'));
    const budget = parseMontant(donnees.get('budget'));
    if (salaire == null || budget == null || salaire < 0 || budget < 0) {
      toast('Montants invalides.');
      return;
    }
    etat.profil.salaireMensuelCents = salaire;
    etat.profil.budgetDepensesMensuelCents = budget;
    majEtRendre();
    toast('Réglages enregistrés.');
  },
  modale: (form) => {
    const modale = document.getElementById('modale');
    if (modale._surSoumettre) modale._surSoumettre(form);
  },
};

function init() {
  appliquerTheme();
  document.addEventListener('click', (evenement) => {
    const cible = evenement.target.closest('[data-action]');
    if (!cible) return;
    const action = ACTIONS[cible.dataset.action];
    if (action) action(cible.dataset.id, cible);
  });
  document.addEventListener('submit', (evenement) => {
    const form = evenement.target.closest('form[data-form]');
    if (!form) return;
    evenement.preventDefault();
    const gestionnaire = FORMULAIRES[form.dataset.form];
    if (gestionnaire) gestionnaire(form);
  });
  document.addEventListener('change', (evenement) => {
    if (evenement.target.id === 'import-fichier') importerFichier(evenement.target);
  });
  window.addEventListener('hashchange', rendre);
  rendre();
  chargerCours().then((data) => { coursData = data; rendre(); }).catch(() => {});
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

export { vueAccueil, vueDepenses, vueEpargne, vueObjectifs, vueReglages };

if (typeof document !== 'undefined') init();
