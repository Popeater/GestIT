export function parseMontant(texte) {
  if (typeof texte === 'number') {
    return Number.isFinite(texte) ? Math.round(texte * 100) : null;
  }
  let net = String(texte ?? '').trim().replace(/[\s€]/g, '');
  if (net === '') return null;
  if (net.includes(',') && net.includes('.')) {
    net = net.replace(/\./g, '').replace(',', '.');
  } else {
    net = net.replace(',', '.');
  }
  if (!/^-?\d+(\.\d+)?$/.test(net)) return null;
  const valeur = Number(net);
  if (!Number.isFinite(valeur)) return null;
  return Math.round(valeur * 100);
}

export function formatEuro(centimes) {
  const nombre = Number(centimes) || 0;
  const signe = nombre < 0 ? '-' : '';
  const abs = Math.abs(Math.round(nombre));
  const euros = Math.floor(abs / 100).toLocaleString('fr-FR');
  const reste = String(abs % 100).padStart(2, '0');
  return `${signe}${euros},${reste} €`;
}

export function formatEuroInput(centimes) {
  return (Math.round(Number(centimes) || 0) / 100).toFixed(2).replace('.', ',');
}

export function parseQuantite(texte) {
  if (typeof texte === 'number') {
    return Number.isFinite(texte) && texte >= 0 ? Math.round(texte * 1e6) : null;
  }
  const net = String(texte ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(net)) return null;
  const valeur = Number(net);
  if (!Number.isFinite(valeur)) return null;
  return Math.round(valeur * 1e6);
}

export function formatQuantite(micro) {
  const valeur = (Number(micro) || 0) / 1e6;
  return valeur.toLocaleString('fr-FR', { maximumFractionDigits: 6 });
}

export function formatPourcentage(pct) {
  const nombre = Number(pct) || 0;
  const signe = nombre > 0 ? '+' : '';
  return `${signe}${nombre.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;
}

export function formatDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso).slice(0, 10);
  return date.toLocaleDateString('fr-FR');
}

export function formatDateHeure(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  return date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}
