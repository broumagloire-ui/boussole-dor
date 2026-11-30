// « Mon cap » : le coaching perso (humeur, 3 priorités, défi de 30 jours, gratitude, bilan de la semaine).
import { cap, serie, publies } from '../etat.js';
import { jourDe, cleDuJour } from '../packs.js';
import { aujourdhui, ajouterJours, ecartJours, nomJour } from '../commun/calendrier.js';
import { esc, toast, EMBLEME_SVG, $, $$ } from '../ui.js';
import { vibrer } from '../natif.js';

const HUMEURS = ['😞', '😕', '😐', '🙂', '😄'];
const DEFIS = ['Me lever à 5 h 30', 'Lire 10 pages par jour', 'Zéro plainte', '20 minutes de marche', 'Épargner 500 F par jour', 'Prier ou méditer 10 minutes', 'Pas de réseaux sociaux avant 9 h', "Boire 8 verres d'eau"];

function conseil(c, auj) {
  const derniers = [0, 1, 2].map((k) => c.humeurs[ajouterJours(auj, -k)]?.n).filter(Boolean);
  if (derniers.length >= 2 && derniers.reduce((s, n) => s + n, 0) / derniers.length <= 2) {
    return "Tu sembles traverser des jours difficiles. Sois doux avec toi-même, repose-toi et parle à quelqu'un de confiance. Si c'est trop lourd, n'attends pas : demande de l'aide autour de toi.";
  }
  const sem = [...Array(7)].map((_, i) => c.priorites[ajouterJours(auj, -i)] || []).flat().filter((p) => p.t);
  const faites = sem.filter((p) => p.f).length;
  if (sem.length >= 6 && faites / sem.length >= 0.8) return `Bravo : ${faites} priorités tenues sur ${sem.length} cette semaine. Tu prouves que tu es fiable, d'abord envers toi-même.`;
  const s = serie();
  if (s >= 3) return `🔥 ${s} jours de suite à publier ! La régularité, c'est ce qui construit une communauté. Ne casse pas la chaîne.`;
  if (c.defi) {
    const n = Object.keys(c.defi.jours || {}).length;
    return `Ton défi « ${c.defi.nom} » : ${n}/30. Chaque case cochée est une promesse tenue. Continue !`;
  }
  const j = jourDe(cleDuJour().cle);
  return j ? `Ton défi du jour : ${j.action}` : 'Choisis un défi de 30 jours pour avancer pas à pas.';
}

export function vueCap(racine) {
  const auj = aujourdhui();

  function rendre() {
    const c = cap.get();
    const h = c.humeurs[auj] || {};
    const pr = c.priorites[auj] || [{ t: '', f: false }, { t: '', f: false }, { t: '', f: false }];
    const gr = c.gratitude[auj] || ['', '', ''];
    const defi = c.defi;
    const jours7 = [...Array(7)].map((_, i) => ajouterJours(auj, i - 6));
    const humeurs7 = jours7.map((d) => c.humeurs[d]?.n || 0);
    const notees = humeurs7.filter(Boolean);
    const moy = notees.length ? (notees.reduce((s, n) => s + n, 0) / notees.length) : 0;
    const prio7 = jours7.flatMap((d) => (c.priorites[d] || []).filter((p) => p.t));
    const pub7 = jours7.filter((d) => Object.values(publies.get(d)).some(Boolean)).length;

    let blocDefi;
    if (defi) {
      const n = Object.keys(defi.jours || {}).length;
      const jourN = Math.min(30, ecartJours(defi.debut, auj) + 1);
      const fait = !!defi.jours?.[auj];
      blocDefi = `<p style="margin:0" class="grand"><b>${esc(defi.nom)}</b></p>
        <p class="brume petit" style="margin:2px 0 0">Jour ${jourN} sur 30 · ${n} case${n > 1 ? 's' : ''} cochée${n > 1 ? 's' : ''}</p>
        <div class="cases-defi">${[...Array(30)].map((_, i) => { const d = ajouterJours(defi.debut, i); return `<i class="${defi.jours?.[d] ? 'ok' : ''} ${d === auj ? 'auj' : ''}"></i>`; }).join('')}</div>
        <div class="rangee"><button class="bouton ${fait ? 'secondaire' : ''}" data-defi-fait>${fait ? 'Fait aujourd’hui ✓' : "C'est fait aujourd'hui"}</button></div>
        <button class="lien" data-defi-stop>Changer de défi</button>`;
    } else {
      blocDefi = `<p class="brume petit" style="margin-top:-4px">Une petite chose, chaque jour, pendant 30 jours.</p>
        <div class="puces">${DEFIS.map((d) => `<button class="puce" data-defi="${esc(d)}">${esc(d)}</button>`).join('')}</div>
        <div class="rangee"><input type="text" id="defi-perso" maxlength="50" placeholder="Ou écris ton propre défi"><button class="bouton petit" style="flex:none" data-defi-perso>Commencer</button></div>`;
    }

    racine.innerHTML = `
      <header class="entete">${EMBLEME_SVG}<div><h1>Mon <em>cap</em></h1><p class="sous">Ton coaching perso, rien que pour toi</p></div></header>
      <section class="carte douce"><h3>Le conseil du coach</h3><p style="margin:0">${esc(conseil(c, auj))}</p></section>
      <section class="carte">
        <h3>Ton humeur du jour</h3>
        <div class="humeurs">${HUMEURS.map((e, i) => `<button data-humeur="${i + 1}" class="${h.n === i + 1 ? 'actif' : ''}" aria-label="Humeur ${i + 1} sur 5">${e}</button>`).join('')}</div>
        <div class="espace"></div>
        <input type="text" id="note" maxlength="120" placeholder="Un mot sur ta journée (facultatif)" value="${esc(h.note || '')}">
      </section>
      <section class="carte">
        <h3>Mes 3 priorités du jour</h3>
        ${pr.map((p, i) => `<div class="tache ${p.f ? 'faite' : ''}"><input type="checkbox" data-pf="${i}" ${p.f ? 'checked' : ''} aria-label="Priorité ${i + 1} faite"><input type="text" data-pt="${i}" maxlength="80" placeholder="Priorité ${i + 1}" value="${esc(p.t)}"></div>`).join('')}
      </section>
      <section class="carte"><h3>Défi de 30 jours</h3>${blocDefi}</section>
      <section class="carte">
        <h3>Trois mercis</h3>
        <p class="brume petit" style="margin-top:-4px">Trois choses pour lesquelles tu dis merci aujourd'hui.</p>
        ${gr.map((g, i) => `<input type="text" data-gr="${i}" maxlength="100" placeholder="Merci pour…" value="${esc(g)}" style="margin-bottom:8px">`).join('')}
      </section>
      <section class="carte">
        <h3>Ma semaine</h3>
        <div class="stats">
          <div><div class="nb">${moy ? HUMEURS[Math.round(moy) - 1] : '–'}</div><div class="petit brume">humeur moyenne</div></div>
          <div><div class="nb">${prio7.filter((p) => p.f).length}/${prio7.length}</div><div class="petit brume">priorités tenues</div></div>
          <div><div class="nb">${pub7}/7</div><div class="petit brume">jours publiés</div></div>
        </div>
        <div class="semaine">${jours7.map((d, i) => `<div><b class="${humeurs7[i] ? '' : 'rien'}" style="height:${humeurs7[i] ? 12 + humeurs7[i] * 12 : 4}px"></b>${nomJour(d).slice(0, 3)}</div>`).join('')}</div>
      </section>`;
    brancher();
  }

  let minuteur;
  const plusTard = (f) => { clearTimeout(minuteur); minuteur = setTimeout(f, 400); };

  function brancher() {
    $$('[data-humeur]', racine).forEach((b) => b.addEventListener('click', () => {
      const c = cap.get();
      c.humeurs[auj] = { ...(c.humeurs[auj] || {}), n: +b.dataset.humeur };
      cap.set({ humeurs: c.humeurs });
      vibrer();
      rendre();
    }));
    $('#note', racine).addEventListener('input', (e) => plusTard(() => {
      const c = cap.get();
      c.humeurs[auj] = { ...(c.humeurs[auj] || {}), note: e.target.value };
      cap.set({ humeurs: c.humeurs });
    }));
    const prio = () => {
      const c = cap.get();
      c.priorites[auj] = [0, 1, 2].map((i) => ({ t: $(`[data-pt="${i}"]`, racine).value, f: $(`[data-pf="${i}"]`, racine).checked }));
      cap.set({ priorites: c.priorites });
    };
    $$('[data-pt]', racine).forEach((x) => x.addEventListener('input', () => plusTard(prio)));
    $$('[data-pf]', racine).forEach((x) => x.addEventListener('change', () => {
      prio();
      x.closest('.tache').classList.toggle('faite', x.checked);
      if (x.checked) { vibrer(); toast('Bravo ✓ une priorité de tenue'); }
    }));
    $$('[data-gr]', racine).forEach((x) => x.addEventListener('input', () => plusTard(() => {
      const c = cap.get();
      c.gratitude[auj] = [0, 1, 2].map((i) => $(`[data-gr="${i}"]`, racine).value);
      cap.set({ gratitude: c.gratitude });
    })));
    const commencer = (nom) => {
      if (!nom) return;
      cap.set({ defi: { nom, debut: auj, jours: {} } });
      toast('Défi lancé : 30 jours, une case par jour 💪');
      rendre();
    };
    $$('[data-defi]', racine).forEach((b) => b.addEventListener('click', () => commencer(b.dataset.defi)));
    $('[data-defi-perso]', racine)?.addEventListener('click', () => commencer($('#defi-perso', racine).value.trim()));
    $('[data-defi-fait]', racine)?.addEventListener('click', () => {
      const c = cap.get();
      const jours = { ...(c.defi.jours || {}) };
      if (jours[auj]) delete jours[auj]; else jours[auj] = true;
      const defi = { ...c.defi, jours };
      if (Object.keys(jours).length >= 30) {
        cap.set({ defi: null, defisFinis: [...(c.defisFinis || []), { ...defi, fin: auj }] });
        toast('🏆 Défi de 30 jours réussi ! Tu peux être fier de toi.', 5000);
      } else {
        cap.set({ defi });
        if (jours[auj]) { vibrer(); toast('Case cochée ✓'); }
      }
      rendre();
    });
    $('[data-defi-stop]', racine)?.addEventListener('click', () => {
      if (confirm('Arrêter ce défi et en choisir un autre ?')) { cap.set({ defi: null }); rendre(); }
    });
  }

  rendre();
}
