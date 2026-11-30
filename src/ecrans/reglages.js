// Réglages : rappels, WhatsApp normal ou Business, réseaux affichés, téléchargements, sauvegarde.
import { reglages, REGLAGES_DEFAUT, ADRESSE_PACKS, exporter, importer } from '../etat.js';
import { RESEAUX, oublierApps } from '../partage.js';
import { programmerRappels, demanderRappels, rappelsAutorises, rappelTest } from '../rappels.js';
import { esc, toast, ouvrirFeuille, fermerFeuille, EMBLEME_SVG, $, $$ } from '../ui.js';
import { estNatif, Boussole, copier } from '../natif.js';
import { MARQUE } from '../commun/marque.js';

/* global __VERSION__ */
const VERSION_APP = typeof __VERSION__ !== 'undefined' ? __VERSION__ : 'dev';

const NOMS_RAPPELS = {
  matin: ['Statut du matin', 'Image et statut WhatsApp'],
  midi: ['Post de midi', 'Facebook, Instagram, Threads'],
  soir: ['Vidéo du soir', 'TikTok, Reels, YouTube Shorts'],
  gratitude: ['Trois mercis', 'Ton moment de gratitude'],
};

export async function vueReglages(racine) {
  const r = reglages.get();
  const autorise = await rappelsAutorises();
  racine.innerHTML = `
    <header class="entete">${EMBLEME_SVG}<div><h1>Réglages</h1><p class="sous">${esc(MARQUE.nom)} · version ${esc(VERSION_APP)}</p></div></header>
    <section class="carte">
      <h3>Rappels</h3>
      ${estNatif && !autorise ? `<p class="petit brume" style="margin-top:-4px">Les notifications ne sont pas autorisées.</p><button class="bouton petit" data-autoriser>Autoriser les rappels</button>` : ''}
      ${Object.entries(r.rappels).map(([k, v]) => `<div class="interrupteur"><div class="txt">${NOMS_RAPPELS[k][0]}<small>${NOMS_RAPPELS[k][1]}</small></div>
        <input type="time" class="heure" data-heure="${k}" value="${v.heure}"><input type="checkbox" class="bascule" data-rappel="${k}" ${v.actif ? 'checked' : ''} aria-label="${NOMS_RAPPELS[k][0]}"></div>`).join('')}
      ${estNatif ? '<button class="lien" data-test>Tester un rappel (dans 5 secondes)</button>' : ''}
    </section>
    <section class="carte">
      <h3>WhatsApp</h3>
      <select id="whatsapp">
        <option value="com.whatsapp" ${r.whatsapp === 'com.whatsapp' ? 'selected' : ''}>WhatsApp (normal)</option>
        <option value="com.whatsapp.w4b" ${r.whatsapp === 'com.whatsapp.w4b' ? 'selected' : ''}>WhatsApp Business</option>
      </select>
    </section>
    <section class="carte">
      <h3>Réseaux affichés</h3>
      ${Object.entries(RESEAUX).map(([k, R]) => `<div class="interrupteur"><div class="txt">${esc(R.nom)}</div><input type="checkbox" class="bascule" data-reseau="${k}" ${r.reseaux.includes(k) ? 'checked' : ''} aria-label="${esc(R.nom)}"></div>`).join('')}
    </section>
    <section class="carte">
      <h3>Téléchargements</h3>
      <div class="interrupteur"><div class="txt">Préparer les 3 prochains jours en Wi-Fi<small>Vidéos et audios prêts même sans connexion</small></div><input type="checkbox" class="bascule" id="wifi" ${r.prechargerWifi ? 'checked' : ''}></div>
      <label class="champ" style="margin-top:12px"><span>Nom de compte sous la signature du Studio (ex. @boussoledor)</span><input type="text" id="compte" maxlength="30" autocapitalize="off" autocomplete="off" spellcheck="false" value="${esc(r.compte)}"></label>
      <details><summary class="petit brume">Avancé : adresse de l'usine en ligne</summary>
        <input type="url" id="adresse" autocapitalize="off" autocomplete="off" spellcheck="false" value="${esc(r.adressePacks)}" style="margin-top:8px"><button class="lien" data-adresse-defaut>Remettre l'adresse par défaut</button></details>
    </section>
    <section class="carte">
      <h3>Sauvegarde</h3>
      <p class="petit brume" style="margin-top:-4px">Ton coaching perso et tes réglages restent sur ce téléphone. Fais une copie de temps en temps.</p>
      <div class="rangee"><button class="bouton secondaire" data-exporter>Exporter</button><button class="bouton secondaire" data-importer>Importer</button></div>
    </section>
    <section class="carte douce petit">
      <h3>À propos</h3>
      <p style="margin:0 0 6px">${esc(MARQUE.nom)} : ${esc(MARQUE.slogan)}</p>
      <p class="brume" style="margin:0">Versets : Bible Louis Segond 1910 (domaine public). Musiques composées par synthèse, libres de droits. Voix : synthèse vocale Microsoft (Vivienne) et Google Gemini (Algenib, Algieba, Iapetus).</p>
    </section>`;

  const maj = (m) => { reglages.set(m); };
  $$('[data-rappel]', racine).forEach((x) => x.addEventListener('change', async () => {
    const rr = reglages.get().rappels;
    rr[x.dataset.rappel] = { ...rr[x.dataset.rappel], actif: x.checked };
    maj({ rappels: rr });
    if (x.checked && estNatif && !(await rappelsAutorises())) await demanderRappels();
    await programmerRappels();
    toast('Rappels mis à jour ✓');
  }));
  $$('[data-heure]', racine).forEach((x) => x.addEventListener('change', async () => {
    const rr = reglages.get().rappels;
    rr[x.dataset.heure] = { ...rr[x.dataset.heure], heure: x.value || REGLAGES_DEFAUT.rappels[x.dataset.heure].heure };
    maj({ rappels: rr });
    await programmerRappels();
    toast('Heure enregistrée ✓');
  }));
  $('[data-autoriser]', racine)?.addEventListener('click', async () => { await demanderRappels(); vueReglages(racine); });
  $('[data-test]', racine)?.addEventListener('click', async () => { await rappelTest(); toast('Rappel de test dans 5 secondes…'); });
  $('#whatsapp', racine).addEventListener('change', (e) => { maj({ whatsapp: e.target.value }); oublierApps(); toast('Enregistré ✓'); });
  $$('[data-reseau]', racine).forEach((x) => x.addEventListener('change', () => {
    const liste = Object.keys(RESEAUX).filter((k) => $(`[data-reseau="${k}"]`, racine).checked);
    maj({ reseaux: liste });
  }));
  $('#wifi', racine).addEventListener('change', (e) => maj({ prechargerWifi: e.target.checked }));
  $('#compte', racine).addEventListener('change', (e) => maj({ compte: e.target.value.trim() }));
  $('#adresse', racine).addEventListener('change', (e) => {
    const a = e.target.value.trim().replace(/^https?:/i, (m) => m.toLowerCase());
    maj({ adressePacks: a || ADRESSE_PACKS });
    toast('Adresse enregistrée ✓');
  });
  $('[data-adresse-defaut]', racine).addEventListener('click', () => { maj({ adressePacks: ADRESSE_PACKS }); $('#adresse', racine).value = ADRESSE_PACKS; toast('Adresse par défaut ✓'); });
  $('[data-exporter]', racine).addEventListener('click', async () => {
    const txt = exporter();
    if (estNatif) {
      try { await Boussole.partager({ fichiers: [], type: 'text/plain', texte: txt, paquet: '' }); return; } catch { /* repli : copie */ }
    }
    if (await copier(txt)) toast('Sauvegarde copiée ✓ colle-la dans une note ou un message à toi-même.', 5000);
  });
  $('[data-importer]', racine).addEventListener('click', () => {
    const p = ouvrirFeuille(`<h2>Importer une sauvegarde</h2><p class="petit brume">Colle ici le texte de ta sauvegarde.</p><textarea id="sauvegarde" style="min-height:160px"></textarea><div class="espace"></div><button class="bouton plein" data-ok>Importer</button>`);
    $('[data-ok]', p).addEventListener('click', () => {
      try { importer($('#sauvegarde', p).value); fermerFeuille(); toast('Sauvegarde importée ✓'); programmerRappels(); vueReglages(racine); } catch (e) { toast(e.message || 'Texte invalide'); }
    });
  });
}
