// Tableau de bord Croissance & Abonnés : suivi multi-réseaux, objectif, comparaison Impact vs Révélation et top épisodes.
import { croissance, publies, serie } from '../etat.js';
import { aujourdhui, ajouterJours } from '../commun/calendrier.js';
import { MARQUE } from '../commun/marque.js';
import { esc, toast, ouvrirFeuille, fermerFeuille, EMBLEME_SVG, $ } from '../ui.js';
import { vibrer } from '../natif.js';

const CANAUX = [
  { cle: 'tiktok', nom: 'TikTok', couleur: '#161823', lettre: 'Tk' },
  { cle: 'youtube', nom: 'YouTube', couleur: '#FF0033', lettre: '▶' },
  { cle: 'instagram', nom: 'Instagram', couleur: '#E1306C', lettre: 'In' },
  { cle: 'whatsapp', nom: 'Chaîne WhatsApp', couleur: '#25D366', lettre: 'W' },
  { cle: 'telegram', nom: 'Telegram', couleur: '#229ED9', lettre: 'Tg' },
  { cle: 'facebook', nom: 'Facebook', couleur: '#1877F2', lettre: 'f' },
];

const totalDe = (r) => CANAUX.reduce((s, c) => s + (Number(r?.[c.cle]) || 0), 0);
const fmt = (n) => Number(n || 0).toLocaleString('fr-FR');

function conseilCroissance(dernier, delta, perfsListe, pub7) {
  if (!dernier) return 'Enregistre tes compteurs actuels en 10 secondes : tu suivras ta progression chaque semaine et tu verras ce qui convertit le mieux.';
  if (perfsListe.length >= 2) {
    const impact = perfsListe.filter((p) => p.format === 'impact');
    const rev = perfsListe.filter((p) => p.format === 'revelation');
    const moyAbo = (arr) => (arr.length ? arr.reduce((s, x) => s + (x.abonnes || 0), 0) / arr.length : 0);
    if (impact.length && rev.length) {
      const mI = moyAbo(impact), mR = moyAbo(rev);
      if (mI > mR * 1.25) return `Tes vidéos ⚡ Impact rapportent en moyenne ${Math.round(mI)} abonnés/épisode (contre ${Math.round(mR)} en Révélation). Double la cadence sur le format court !`;
      if (mR > mI * 1.25) return `Tes vidéos 🎬 Révélation convertissent le mieux (${Math.round(mR)} abonnés/épisode en moyenne). Continue les séries profondes !`;
    }
  }
  if (delta > 0) return `🚀 +${fmt(delta)} abonnés depuis ton dernier relevé ! Réponds aux commentaires des 30 premières minutes pour amplifier encore la portée.`;
  if (pub7 < 4) return `${pub7} jour(s) publié(s) sur les 7 derniers : la régularité quotidienne sur TikTok, Shorts et Reels reste le levier n°1 de croissance.`;
  return 'Pense à noter les vues et abonnés de tes épisodes depuis l’écran Aujourd’hui pour identifier les séries les plus virales.';
}

export function vueCroissance(racine) {
  const auj = aujourdhui();

  function rendre() {
    const c = croissance.get();
    const releves = c.releves || [];
    const dernier = releves[releves.length - 1] || null;
    const precedent = releves.length >= 2 ? releves[releves.length - 2] : null;
    const total = dernier ? totalDe(dernier) : 0;
    const prevTotal = precedent ? totalDe(precedent) : total;
    const delta = dernier && precedent ? total - prevTotal : 0;
    const objectif = Math.max(100, Number(c.objectif) || 10000);
    const pctObj = Math.min(100, Math.round((total / objectif) * 100));

    const maxCanal = Math.max(1, ...CANAUX.map((x) => Number(dernier?.[x.cle]) || 0));
    const derniers7 = releves.slice(-7);
    const maxHist = Math.max(1, ...derniers7.map(totalDe));

    const perfsEntries = Object.entries(c.performances || {}).map(([date, p]) => ({ date, ...p }));
    const topEpisodes = [...perfsEntries].sort((a, b) => (b.abonnes || 0) - (a.abonnes || 0) || (b.vues || 0) - (a.vues || 0)).slice(0, 5);

    const parFormat = (f) => {
      const l = perfsEntries.filter((p) => p.format === f);
      if (!l.length) return null;
      return {
        n: l.length,
        vues: Math.round(l.reduce((s, x) => s + (x.vues || 0), 0) / l.length),
        abo: Math.round(l.reduce((s, x) => s + (x.abonnes || 0), 0) / l.length),
      };
    };
    const stImpact = parFormat('impact');
    const stRev = parFormat('revelation');

    const jours7 = [...Array(7)].map((_, i) => ajouterJours(auj, i - 6));
    const pub7 = jours7.filter((d) => Object.values(publies.get(d)).some(Boolean)).length;
    const s = serie();

    racine.innerHTML = `
      <header class="entete">${EMBLEME_SVG}<div><h1>Croissance <em>& Abonnés</em></h1><p class="sous">${esc(MARQUE.compte || MARQUE.nom)} · Pilotage multi-réseaux</p></div></header>

      <section class="carte">
        <div class="ligne-titre">
          <h3>Total abonnés</h3>
          <button class="lien" data-objectif>Objectif : ${fmt(objectif)} ✎</button>
        </div>
        <div style="display:flex;align-items:baseline;gap:12px;flex-wrap:wrap">
          <div class="nb" style="font-size:2.4rem">${fmt(total)}</div>
          ${delta !== 0 ? `<span class="puce ${delta > 0 ? 'vert' : ''}">${delta > 0 ? '+' : ''}${fmt(delta)} depuis le dernier relevé</span>` : ''}
        </div>
        <div class="progres" style="margin:12px 0 6px"><i style="width:${pctObj}%"></i></div>
        <p class="petit brume" style="margin:0 0 14px">${pctObj} % de ton objectif (${fmt(objectif)} abonnés)${dernier ? ` · mis à jour le ${esc(dernier.date)}` : ''}</p>
        <button class="bouton plein" data-releve>+ Mettre à jour mes abonnés</button>
      </section>

      <section class="carte douce">
        <h3>Le levier du moment</h3>
        <p style="margin:0">${esc(conseilCroissance(dernier, delta, perfsEntries, pub7))}</p>
      </section>

      <section class="carte">
        <h3>Par réseau</h3>
        <div class="liste">
          ${CANAUX.map((x) => {
            const val = Number(dernier?.[x.cle]) || 0;
            const prev = Number(precedent?.[x.cle]) || val;
            const diff = dernier && precedent ? val - prev : 0;
            const w = Math.round((val / maxCanal) * 100);
            return `<div class="canal-ligne">
              <div class="ligne-titre" style="margin-bottom:4px">
                <span style="display:flex;align-items:center;gap:8px"><span class="pastille-mini" style="background:${x.couleur}">${x.lettre}</span><b>${esc(x.nom)}</b></span>
                <span><b>${fmt(val)}</b>${diff ? ` <span class="petit" style="color:${diff > 0 ? 'var(--vert)' : 'var(--rouge)'}">(${diff > 0 ? '+' : ''}${fmt(diff)})</span>` : ''}</span>
              </div>
              <div class="progres" style="margin:0"><i style="width:${w}%"></i></div>
            </div>`;
          }).join('')}
        </div>
        ${derniers7.length >= 2 ? `
          <h3 style="margin-top:16px">Évolution (${derniers7.length} derniers relevés)</h3>
          <div class="semaine">${derniers7.map((r) => {
            const tot = totalDe(r);
            const h = Math.max(8, Math.round((tot / maxHist) * 68));
            return `<div><b style="height:${h}px"></b>${esc(r.date.slice(5))}</div>`;
          }).join('')}</div>` : ''}
      </section>

      <section class="carte">
        <h3>Impact vs Révélation</h3>
        ${stImpact || stRev ? `
          <div class="stats" style="grid-template-columns:1fr 1fr">
            <div class="carte douce" style="margin:0;padding:12px">
              <div class="etiquette">⚡ Impact (~35 s)</div>
              <div class="nb" style="margin-top:6px">${stImpact ? '+' + fmt(stImpact.abo) : '–'}</div>
              <div class="petit brume">${stImpact ? `abonnés/ép · ${fmt(stImpact.vues)} vues (${stImpact.n})` : 'Aucune note'}</div>
            </div>
            <div class="carte douce" style="margin:0;padding:12px">
              <div class="etiquette">🎬 Révélation (~60 s)</div>
              <div class="nb" style="margin-top:6px">${stRev ? '+' + fmt(stRev.abo) : '–'}</div>
              <div class="petit brume">${stRev ? `abonnés/ép · ${fmt(stRev.vues)} vues (${stRev.n})` : 'Aucune note'}</div>
            </div>
          </div>` : `<p class="petit brume" style="margin:0">Ouvre un épisode publié et touche <b>« + Noter les stats »</b> pour comparer automatiquement les résultats des vidéos Impact et Révélation.</p>`}
      </section>

      ${topEpisodes.length ? `
        <section class="carte">
          <h3>Meilleurs épisodes</h3>
          <div class="liste">
            ${topEpisodes.map((p) => `<button class="item" data-jour="${esc(p.date)}">
              <span><span class="grand">${esc(p.titre || p.date)}</span><br>
              <span class="petit brume">${p.format === 'impact' ? '⚡ Impact' : p.format === 'revelation' ? '🎬 Révélation' : 'Épisode'} · ${fmt(p.vues)} vues · +${fmt(p.abonnes)} abonnés</span></span>
              <span class="chev">›</span>
            </button>`).join('')}
          </div>
        </section>` : ''}

      <section class="carte">
        <h3>Régularité</h3>
        <div class="stats">
          <div><div class="nb">${s}</div><div class="petit brume">jours de suite</div></div>
          <div><div class="nb">${pub7}/7</div><div class="petit brume">publiés (7 j)</div></div>
          <div><div class="nb">${perfsEntries.length}</div><div class="petit brume">épisodes notés</div></div>
        </div>
      </section>
    `;

    $('[data-releve]', racine).addEventListener('click', () => feuilleReleve(dernier));
    $('[data-objectif]', racine).addEventListener('click', () => feuilleObjectif(objectif));
    racine.querySelectorAll('[data-jour]').forEach((b) => b.addEventListener('click', () => { location.hash = '#/jour/' + b.dataset.jour; }));
  }

  function feuilleReleve(dernier) {
    const p = ouvrirFeuille(`
      <h2>Mettre à jour mes abonnés</h2>
      <p class="brume petit" style="margin-top:-4px">Relevé du ${esc(auj)} — laisse vide ou inchangé si tu n'as pas vérifié un réseau.</p>
      ${CANAUX.map((x) => `<label class="champ"><span>${esc(x.nom)}</span><input type="number" inputmode="numeric" min="0" data-c="${x.cle}" value="${dernier?.[x.cle] ?? ''}" placeholder="0"></label>`).join('')}
      <button class="bouton plein" data-sauver>Enregistrer le relevé</button>
    `);
    $('[data-sauver]', p).addEventListener('click', () => {
      const rel = { date: auj };
      for (const x of CANAUX) {
        const v = $(`[data-c="${x.cle}"]`, p).value;
        rel[x.cle] = v === '' ? (Number(dernier?.[x.cle]) || 0) : Math.max(0, Math.round(+v || 0));
      }
      croissance.enregistrerReleve(rel);
      fermerFeuille();
      vibrer();
      toast('Relevé enregistré ✓');
      rendre();
    });
  }

  function feuilleObjectif(actuel) {
    const p = ouvrirFeuille(`
      <h2>Mon objectif d'abonnés</h2>
      <p class="brume petit" style="margin-top:-4px">Total cumulé sur l'ensemble de tes réseaux.</p>
      <div class="puces">${[5000, 10000, 50000, 100000, 500000].map((n) => `<button class="puce" data-palier="${n}">${fmt(n)}</button>`).join('')}</div>
      <label class="champ"><span>Ou saisis un chiffre</span><input type="number" inputmode="numeric" id="obj-val" min="100" value="${actuel}"></label>
      <button class="bouton plein" data-sauver-obj>Valider l'objectif</button>
    `);
    p.querySelectorAll('[data-palier]').forEach((b) => b.addEventListener('click', () => { $('#obj-val', p).value = b.dataset.palier; }));
    $('[data-sauver-obj]', p).addEventListener('click', () => {
      const n = Math.max(100, Math.round(+($('#obj-val', p).value || 10000)));
      croissance.set({ objectif: n });
      fermerFeuille();
      vibrer();
      toast(`Objectif fixé à ${fmt(n)} abonnés ✓`);
      rendre();
    });
  }

  rendre();
}
