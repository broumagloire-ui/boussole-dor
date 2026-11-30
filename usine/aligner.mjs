// Associe les mots du texte (avec leur ponctuation) aux moments donnés par la voix (mots sans ponctuation).
// motsVoix : [{w, d, f}] (secondes) ; renvoie [{w, d, f}] avec les mots du texte d'origine.
import { typo, collerPonctuation } from '../src/commun/dessin.js';

const norme = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

export function aligner(texte, motsVoix) {
  const jetons = collerPonctuation(texte.split(/\s+/).filter(Boolean).map((w) => ({ w: typo(w) })), 'w');
  const res = [];
  let j = 0, ratees = 0;
  for (const jt of jetons) {
    const cle = norme(jt.w);
    if (!cle) { // ponctuation seule : collée au mot précédent
      if (res.length) res[res.length - 1].w += ' ' + jt.w; else res.push({ w: jt.w, d: 0, f: 0 });
      continue;
    }
    if (j >= motsVoix.length) { res.push({ w: jt.w, d: null, f: null }); ratees++; continue; }
    let acc = '', d = motsVoix[j].d, f = motsVoix[j].f;
    const debutJ = j;
    while (j < motsVoix.length && acc.length < cle.length) {
      acc += norme(motsVoix[j].w);
      f = motsVoix[j].f;
      j++;
      if (!acc) d = motsVoix[j]?.d ?? d;
    }
    if (acc !== cle) {
      ratees++;
      // la voix a peut-être lu un mot de façon différente (chiffre, sigle) : on ne consomme qu'un mot
      if (!acc.startsWith(cle) && !cle.startsWith(acc)) { j = debutJ + 1; f = motsVoix[debutJ].f; }
    }
    res.push({ w: jt.w, d, f });
  }
  // Mots sans moment (fin de texte) : on les place à la suite
  let dernier = res.reduce((m, x) => (x.f != null ? x.f : m), 0);
  for (const x of res) if (x.d == null) { x.d = dernier; x.f = dernier + 0.3; dernier = x.f; }
  // Trop d'écarts : répartition proportionnelle au nombre de lettres sur la durée de la voix
  if (ratees > jetons.length * 0.3 && motsVoix.length) {
    const debut = motsVoix[0].d, fin = motsVoix[motsVoix.length - 1].f;
    const total = res.reduce((s, x) => s + x.w.length + 1, 0);
    let t = debut;
    for (const x of res) { const dt = ((x.w.length + 1) / total) * (fin - debut); x.d = t; x.f = t + dt * 0.9; t += dt; }
  }
  return res;
}
