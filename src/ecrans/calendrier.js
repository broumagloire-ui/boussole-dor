// Calendrier éditorial v2 : mois dynamiques, séries de 7 épisodes avec progression, badges Impact/Révélation.
import { jourDe, PREMIER, dernierJour, tousLesJours } from '../packs.js';
import { publies } from '../etat.js';
import { THEMES, nomMois, aujourdhui, libelleDate, infoSerie } from '../commun/calendrier.js';
import { esc, EMBLEME_SVG } from '../ui.js';

export const COULEURS_THEMES = {
  demarrer: '#E0A526', jeunes: '#5DADE2', business: '#4CC38A', famille: '#E86F92',
  sagesse: '#B88AE0', bienetre: '#45C4B0', foi: '#F4D58D', special: '#FF8A5B',
};

const p2 = (n) => String(n).padStart(2, '0');

export function vueCalendrier(racine, param) {
  const auj = aujourdhui();
  const jours = tousLesJours();
  const DERNIER = dernierJour();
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
    const badge = j?.format === 'impact' ? '⚡' : j?.format === 'revelation' ? '🎬' : j?.theme === 'special' ? '★' : '';
    cases += j
      ? `<button class="case ${d === auj ? 'auj' : ''} ${fait ? 'fait' : ''}" data-jour="${d}" aria-label="${esc(libelleDate(d))} : ${esc(j.titre)}">${n}<span class="point" style="background:${COULEURS_THEMES[j.theme] || '#E0A526'}"></span>${badge ? `<span class="etoile">${badge}</span>` : ''}</button>`
      : `<span class="case sans ${d === auj ? 'auj' : ''}">${n}</span>`;
  }

  const joursMois = jours.filter((j) => j.date.startsWith(mois));
  const faitsMois = joursMois.filter((j) => Object.values(tous[j.date] || {}).some(Boolean)).length;

  // Regroupe les épisodes du mois par série
  const seriesMap = new Map();
  for (const j of joursMois) {
    const s = infoSerie(j);
    if (!s) continue;
    if (!seriesMap.has(s.nom)) seriesMap.set(s.nom, { nom: s.nom, episodes: [] });
    seriesMap.get(s.nom).episodes.push(j);
  }
  const series = [...seriesMap.values()];

  racine.innerHTML = `
    <header class="entete">${EMBLEME_SVG}<div><h1>Calendrier</h1><p class="sous">${jours.length} jours prêts, du ${esc(libelleDate(PREMIER, { jour: false, annee: true }))} au ${esc(libelleDate(DERNIER, { jour: false, annee: true }))}</p></div></header>
    <section class="carte">
      <div class="mois-nav">
        <button data-mois="${precedent}" ${mois <= PREMIER.slice(0, 7) ? 'disabled style="opacity:.3"' : ''} aria-label="Mois précédent">‹</button>
        <h2>${nomMois(m - 1)} ${a}</h2>
        <button data-mois="${suivant}" ${mois >= DERNIER.slice(0, 7) ? 'disabled style="opacity:.3"' : ''} aria-label="Mois suivant">›</button>
      </div>
      <div class="grille-mois">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => `<span class="jsem">${x}</span>`).join('')}${cases}</div>
      <p class="brume petit" style="margin:12px 0 0">✓ ${faitsMois}/${joursMois.length} publiés ce mois · ⚡ Impact · 🎬 Révélation</p>
    </section>
    ${series.length ? `
      <section class="carte">
        <h3>Séries du mois</h3>
        <div class="liste">
          ${series.map((ser) => {
            const faits = ser.episodes.filter((j) => Object.values(tous[j.date] || {}).some(Boolean)).length;
            const premier = ser.episodes[0];
            const dernier = ser.episodes[ser.episodes.length - 1];
            const nbImpact = ser.episodes.filter((j) => j.format === 'impact').length;
            const nbRev = ser.episodes.filter((j) => j.format === 'revelation').length;
            return `<button class="item" data-jour="${esc(premier.date)}">
              <span>
                <span class="grand">${esc(ser.nom)}</span><br>
                <span class="petit brume">${ser.episodes.length} ép. (${faits}/${ser.episodes.length} publiés) · ${esc(libelleDate(premier.date, { jour: false }))} → ${esc(libelleDate(dernier.date, { jour: false }))}${nbImpact || nbRev ? ` · ⚡${nbImpact} / 🎬${nbRev}` : ''}</span>
              </span>
              <span class="chev">›</span>
            </button>`;
          }).join('')}
        </div>
      </section>` : ''}
    <section class="carte">
      <h3>Thèmes</h3>
      <div class="legende-themes">${Object.entries(THEMES).map(([k, t]) => `<span><i style="background:${COULEURS_THEMES[k]}"></i>${esc(t.nom)}</span>`).join('')}</div>
    </section>
    <a class="bouton secondaire plein" href="#/studio">Studio réactif & contenus bonus ›</a>
  `;
  racine.querySelectorAll('[data-jour]').forEach((b) => b.addEventListener('click', () => { location.hash = '#/jour/' + b.dataset.jour; }));
  racine.querySelectorAll('[data-mois]').forEach((b) => b.addEventListener('click', () => { location.hash = '#/calendrier/' + b.dataset.mois; }));
}
