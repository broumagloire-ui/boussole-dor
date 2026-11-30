// Calendrier éditorial : mois par mois, thème de chaque jour, jours publiés, jours spéciaux.
import { jourDe, PREMIER, DERNIER, JOURS } from '../packs.js';
import { publies } from '../etat.js';
import { THEMES, THEME_DU_JOUR, nomMois, aujourdhui, libelleDate } from '../commun/calendrier.js';
import { esc, EMBLEME_SVG } from '../ui.js';

export const COULEURS_THEMES = {
  demarrer: '#E0A526', jeunes: '#5DADE2', business: '#4CC38A', famille: '#E86F92',
  sagesse: '#B88AE0', bienetre: '#45C4B0', foi: '#F4D58D', special: '#FF8A5B',
};

const p2 = (n) => String(n).padStart(2, '0');

export function vueCalendrier(racine, param) {
  const auj = aujourdhui();
  let mois = param && /^\d{4}-\d{2}$/.test(param) ? param : auj.slice(0, 7);
  if (mois < PREMIER.slice(0, 7)) mois = PREMIER.slice(0, 7);
  if (mois > DERNIER.slice(0, 7)) mois = DERNIER.slice(0, 7);
  const [a, m] = mois.split('-').map(Number);
  const nbJours = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const decalage = (new Date(Date.UTC(a, m - 1, 1)).getUTCDay() + 6) % 7; // lundi en premier
  const precedent = m === 1 ? `${a - 1}-12` : `${a}-${p2(m - 1)}`;
  const suivant = m === 12 ? `${a + 1}-01` : `${a}-${p2(m + 1)}`;
  const tous = publies.tous();

  let cases = '';
  for (let i = 0; i < decalage; i++) cases += '<span class="case vide"></span>';
  for (let n = 1; n <= nbJours; n++) {
    const d = `${mois}-${p2(n)}`;
    const j = jourDe(d);
    const fait = Object.values(tous[d] || {}).some(Boolean);
    cases += j
      ? `<button class="case ${d === auj ? 'auj' : ''} ${fait ? 'fait' : ''}" data-jour="${d}" aria-label="${esc(libelleDate(d))} : ${esc(j.titre)}">${n}<span class="point" style="background:${COULEURS_THEMES[j.theme]}"></span>${j.etiquette ? '<span class="etoile">★</span>' : ''}</button>`
      : `<span class="case sans ${d === auj ? 'auj' : ''}">${n}</span>`;
  }

  const speciaux = JOURS.filter((j) => j.date.startsWith(mois) && j.etiquette);
  const faitsMois = JOURS.filter((j) => j.date.startsWith(mois) && Object.values(tous[j.date] || {}).some(Boolean)).length;
  const rythme = [1, 2, 3, 4, 5, 6, 0].map((k) => THEME_DU_JOUR[k]);
  const jsem = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

  racine.innerHTML = `
    <header class="entete">${EMBLEME_SVG}<div><h1>Calendrier</h1><p class="sous">${JOURS.length} jours prêts, du ${esc(libelleDate(PREMIER, { jour: false, annee: true }))} au ${esc(libelleDate(DERNIER, { jour: false, annee: true }))}</p></div></header>
    <section class="carte">
      <div class="mois-nav">
        <button data-mois="${precedent}" ${mois <= PREMIER.slice(0, 7) ? 'disabled style="opacity:.3"' : ''} aria-label="Mois précédent">‹</button>
        <h2>${nomMois(m - 1)} ${a}</h2>
        <button data-mois="${suivant}" ${mois >= DERNIER.slice(0, 7) ? 'disabled style="opacity:.3"' : ''} aria-label="Mois suivant">›</button>
      </div>
      <div class="grille-mois">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => `<span class="jsem">${x}</span>`).join('')}${cases}</div>
      <p class="brume petit" style="margin:12px 0 0">✓ ${faitsMois} jour${faitsMois > 1 ? 's' : ''} publié${faitsMois > 1 ? 's' : ''} ce mois-ci · ★ jour spécial</p>
    </section>
    ${speciaux.length ? `<section class="carte"><h3>Jours spéciaux</h3><div class="liste">${speciaux.map((j) => `<button class="item" data-jour="${j.date}"><span><span class="grand">${esc(j.etiquette)}</span><br><span class="petit brume">${esc(libelleDate(j.date))}</span></span><span class="chev">›</span></button>`).join('')}</div></section>` : ''}
    <section class="carte">
      <h3>Le rythme de la semaine</h3>
      <div class="legende-themes">${rythme.map((t, i) => `<span><i style="background:${COULEURS_THEMES[t]}"></i><b style="color:var(--ivoire);font-weight:600">${jsem[i]}</b>&nbsp;${esc(THEMES[t].nom)}</span>`).join('')}</div>
    </section>
    <a class="bouton secondaire plein" href="#/studio">Contenus bonus (fêtes, examens…) ›</a>
  `;
  racine.querySelectorAll('[data-jour]').forEach((b) => b.addEventListener('click', () => { location.hash = '#/jour/' + b.dataset.jour; }));
  racine.querySelectorAll('[data-mois]').forEach((b) => b.addEventListener('click', () => { location.hash = '#/calendrier/' + b.dataset.mois; }));
}
