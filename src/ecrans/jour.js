// Vue d'un jour (ou d'un bonus) : aperçu image/vidéo/audio, publication réseau par réseau, textes, défi.
import { jourDe, estBonus, medias, telecharger, infosEnLigne, cleDuJour, adresse } from '../packs.js';
import { RESEAUX, FORMATS, partager, appsInstallees, estInstalle } from '../partage.js';
import { imageCarte, imagesCarrousel } from '../rendu.js';
import { publies, reglages, serie } from '../etat.js';
import { etiquette, libelleDate, legende, texteAudio, aujourdhui, ajouterJours, THEMES } from '../commun/calendrier.js';
import { voixDuJour, libelleVoix } from '../commun/voix.js';
import { esc, phraseHtml, toast, ouvrirFeuille, fermerFeuille, formatOctets, ICONES, EMBLEME_SVG, $, $$ } from '../ui.js';
import { copier, vibrer, estNatif } from '../natif.js';
import { rappelsAutorises, demanderRappels } from '../rappels.js';

const ONGLETS = { carre: 'Post', carrousel: 'Carrousel', statut: 'Statut', video: 'Vidéo', audio: 'Audio' };
let onglet = 'carre';
let idxSlide = 0;

const salut = () => { const h = new Date().getHours(); return h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir'; };

export async function vueJour(racine, cle, { accueil = false } = {}) {
  const info = accueil ? cleDuJour() : { cle };
  cle = info.cle;
  let j = jourDe(cle);
  if (!j) {
    racine.innerHTML = `<button class="retour" onclick="history.back()">‹ Retour</button><div class="carte centre"><h2>Pas encore de contenu</h2><p class="brume">Ce jour n'est pas encore dans la banque.</p></div>`;
    return;
  }
  const bonus = estBonus(cle);
  const reg = reglages.get();
  const listeReseaux = reg.reseaux.filter((r) => RESEAUX[r]);
  let med = medias(cle);
  let enLigne;
  // Textes et nom des voix : ceux du pack fabriqué s'ils sont en ligne ou en cache, sinon la banque embarquée
  let voixPack = med.voix?.libelle || null;
  let legendesPack = med.legendes || null;
  let texteAudioPack = med.texteAudio || null;
  const legendeActive = (reseau) => legendesPack?.[reseau] || legende(j, reseau);
  infosEnLigne(cle).then((p) => {
    if (!p) return;
    if (enLigne === undefined) enLigne = p;
    let maj = false;
    if (p.voix?.libelle && p.voix.libelle !== voixPack) { voixPack = p.voix.libelle; maj = true; }
    if (p.jour && JSON.stringify(p.jour) !== JSON.stringify(j)) { j = { ...j, ...p.jour }; maj = true; }
    if (p.legendes) { legendesPack = p.legendes; maj = true; }
    if (p.texteAudio) texteAudioPack = p.texteAudio;
    if (maj) rendre();
  }).catch(() => {});
  const inst = await appsInstallees();
  const voirRappels = accueil && estNatif && !(await rappelsAutorises());

  function entete() {
    if (accueil) {
      const sous = info.avant ? 'Lancement demain : voici ton premier pack !' : info.apres ? 'Banque terminée : demande la suite à Claude.' : `${salut()} · ${libelleDate(aujourdhui())}`;
      return `<header class="entete">${EMBLEME_SVG}<div><h1>Boussole <em>d’Or</em></h1><p class="sous">${esc(sous)}</p></div></header>`;
    }
    const titre = bonus ? 'Contenu bonus' : libelleDate(cle, { annee: true });
    return `<button class="retour" data-retour>‹ Retour</button><header class="entete"><div><h1 style="text-transform:capitalize">${esc(titre)}</h1></div></header>`;
  }

  function boutonReseau(r) {
    const R = RESEAUX[r], ok = publies.get(cle)[r], absent = !estInstalle(r, inst);
    return `<button class="reseau ${ok ? 'fait' : ''} ${absent ? 'absent' : ''}" data-reseau="${r}">
      <span class="pastille" style="background:${R.couleur}">${R.lettre}</span>
      <span><span class="nom">${esc(R.nom)}</span><br><span class="etat">${ok ? '✓ Publié' : absent ? 'Appli absente' : 'À publier'}</span></span></button>`;
  }

  function rendre() {
    const faits = listeReseaux.filter((r) => publies.get(cle)[r]).length;
    const s = serie();
    const th = THEMES[j.theme];
    racine.innerHTML = `
      ${entete()}
      ${voirRappels ? `<section class="carte douce"><div class="ligne-titre"><div><h3 style="margin:0">Rappels</h3><span class="petit brume">6 h 30, 12 h 30 et 19 h 30. Android te demandera aussi « Alarmes et rappels » : active-le.</span></div><button class="bouton petit" data-rappels>Activer</button></div></section>` : ''}
      <div class="puces">
        <span class="puce">${esc(j.etiquette || th?.nom || '')}</span>
        ${accueil && s ? `<span class="puce vert">🔥 ${s} jour${s > 1 ? 's' : ''} de suite</span>` : ''}
        ${!bonus ? `<span class="puce" data-voix>🎙️ ${esc(voixPack || libelleVoix(voixDuJour(cle)))}</span>` : ''}
      </div>
      <section class="carte">
        <h2>${esc(j.titre)}</h2>
        <div class="onglets" role="tablist">${Object.entries(ONGLETS).map(([k, v]) => `<button role="tab" data-onglet="${k}" class="${onglet === k ? 'actif' : ''}">${v}</button>`).join('')}</div>
        <div id="zone-media"></div>
      </section>
      <section class="carte">
        <div class="ligne-titre"><h3>Publier</h3><span class="brume petit">${faits}/${listeReseaux.length}</span></div>
        <div class="reseaux">${listeReseaux.map(boutonReseau).join('')}</div>
        <p class="brume petit" style="margin:12px 0 0">Touche un réseau : le bon fichier s'ouvre dans son appli et la légende est déjà copiée.</p>
      </section>
      <section class="carte">
        <span class="etiquette">${esc(etiquette(j))}</span>
        <p class="phrase">${phraseHtml(j.phrase, j.or)}</p>
        ${j.source ? `<p class="brume petit" style="margin:0">— ${esc(j.source)}</p>` : ''}
      </section>
      <section class="carte">
        <div class="ligne-titre"><h3>Légende</h3><button class="lien" data-copier="facebook">Copier</button></div>
        <div class="texte-bloc replie" id="legende">${esc(legendeActive('facebook'))}</div>
        <button class="lien" data-deplier>Tout afficher ▾</button>
      </section>
      <section class="carte">
        <div class="ligne-titre"><h3>Statut texte</h3><button class="lien" data-copier="statut">Copier</button></div>
        <div class="texte-bloc">${esc(legendeActive('statut'))}</div>
      </section>
      <section class="carte douce">
        <h3>Défi du jour</h3>
        <p style="margin:0">${esc(j.action)}</p>
      </section>
      ${accueil && !info.apres ? `<button class="bouton secondaire plein" data-demain>Voir le pack de demain ›</button>` : ''}
    `;
    brancher();
    afficherMedia();
  }

  async function afficherMedia() {
    const z = $('#zone-media', racine);
    if (!z) return;
    const majDispo = !!(enLigne?.version && med.version && enLigne.version !== med.version);
    const bandeauMaj = majDispo
      ? `<button class="bouton secondaire plein" data-maj-pack style="margin-top:10px">Nouvelle version disponible — Mettre à jour</button>`
      : '';
    if (onglet === 'carre' || onglet === 'statut') {
      const src = med[onglet] || (await imageCarte(j, onglet));
      z.innerHTML = `<div class="apercu ${onglet === 'statut' ? 'vertical' : ''}"><img alt="Image du jour" src="${src}"></div>${bandeauMaj}`;
      $('[data-maj-pack]', z)?.addEventListener('click', (e) => lancerTelechargement(z, e.target));
      return;
    }
    if (onglet === 'carrousel') {
      const enLigneSlides = enLigne?.carrousel?.length
        ? enLigne.carrousel.map((s) => `${adresse()}${cle}/${s.nom}?v=${enLigne.version}`)
        : null;
      const slides = enLigneSlides || (await imagesCarrousel(j));
      idxSlide = Math.max(0, Math.min(idxSlide, slides.length - 1));
      const afficherSlide = () => {
        z.innerHTML = `<div class="apercu"><img alt="Slide ${idxSlide + 1}/${slides.length}" src="${slides[idxSlide]}"></div>
          <div class="ligne-titre" style="margin-top:10px">
            <button class="bouton secondaire petit" data-prev ${idxSlide === 0 ? 'disabled' : ''}>‹ Préc.</button>
            <span class="petit brume">Slide ${idxSlide + 1} / ${slides.length}</span>
            <button class="bouton secondaire petit" data-next ${idxSlide === slides.length - 1 ? 'disabled' : ''}>Suiv. ›</button>
          </div>${bandeauMaj}`;
        $('[data-prev]', z)?.addEventListener('click', () => { if (idxSlide > 0) { idxSlide--; afficherSlide(); } });
        $('[data-next]', z)?.addEventListener('click', () => { if (idxSlide < slides.length - 1) { idxSlide++; afficherSlide(); } });
        $('[data-maj-pack]', z)?.addEventListener('click', (e) => lancerTelechargement(z, e.target));
      };
      afficherSlide();
      return;
    }
    if (med[onglet]) {
      z.innerHTML = (onglet === 'video'
        ? `<div class="apercu vertical"><video controls playsinline preload="metadata" src="${med.video}" ${med.statut ? `poster="${med.statut}"` : ''}></video></div>`
        : `<div class="apercu"><div class="vide" style="padding:22px 16px">${EMBLEME_SVG.replace('class="embleme"', 'class="embleme" style="width:64px;height:64px"')}<audio controls preload="metadata" src="${med.audio}"></audio></div></div>
           <button class="lien" data-transcription>Texte de l'audio ▾</button><div class="texte-bloc brume petit" id="transcription" hidden>${esc(texteAudioPack || texteAudio(j))}</div>`) + bandeauMaj;
      $('[data-transcription]', z)?.addEventListener('click', () => { $('#transcription', z).hidden = !$('#transcription', z).hidden; });
      $('[data-maj-pack]', z)?.addEventListener('click', (e) => lancerTelechargement(z, e.target));
      return;
    }
    z.innerHTML = `<div class="apercu"><div class="vide"><p style="margin:0">${onglet === 'video' ? 'La vidéo' : "L'audio"} n'est pas encore sur ton téléphone.</p><p class="petit" id="taille" style="margin:4px 0 0"></p>
      <button class="bouton" data-telecharger>${ICONES.telecharger.replace('<svg', '<svg width="20" height="20"')} Télécharger le pack</button>
      <div class="progres" hidden><i></i></div></div></div>`;
    $('[data-telecharger]', z).addEventListener('click', () => lancerTelechargement(z));
    if (enLigne === undefined) enLigne = await infosEnLigne(cle);
    const t = $('#taille', z);
    if (t) {
      if (enLigne) {
        const total = Object.values(enLigne.fichiers).reduce((s, f) => s + f.octets, 0);
        t.textContent = `Images, vidéo et audio : ${formatOctets(total)}`;
      } else t.textContent = "Pas encore en ligne (ou pas de connexion). L'image et les textes marchent sans Internet.";
    }
  }

  async function lancerTelechargement(z, btn = null) {
    const b = btn || $('[data-telecharger]', z), barre = $('.progres', z);
    if (b) b.disabled = true;
    if (barre) barre.hidden = false;
    try {
      med = await telecharger(cle, { progres: (t, i, n) => {
        if (barre) barre.firstElementChild.style.width = `${n ? Math.round((i / n) * 100) : 100}%`;
        if (b) b.textContent = t === 'fini' ? 'Terminé' : `Téléchargement ${i + 1}/${n}…`;
      } });
      if (med.jour) j = { ...j, ...med.jour };
      if (med.legendes) legendesPack = med.legendes;
      if (med.texteAudio) texteAudioPack = med.texteAudio;
      if (med.voix?.libelle) voixPack = med.voix.libelle;
      vibrer();
      rendre();
    } catch (e) {
      toast(e.message || 'Téléchargement impossible');
      if (b) { b.disabled = false; b.textContent = 'Réessayer'; }
      if (barre) barre.hidden = true;
    }
  }

  function feuilleReseau(r) {
    const R = RESEAUX[r], ok = publies.get(cle)[r];
    const p = ouvrirFeuille(`
      <h2>${esc(R.nom)}</h2>
      <p class="brume petit" style="margin-top:-4px">${esc(R.aide)}</p>
      <div class="liste">${R.formats.map((f) => {
        const dispo = f === 'texte' || f === 'carre' || f === 'statut' || med[f];
        return `<button class="item" data-format="${f}"><span><span class="grand">${FORMATS[f].nom}</span><br><span class="petit brume">${FORMATS[f].detail}${dispo ? '' : ' · sera téléchargé'}</span></span><span class="chev">›</span></button>`;
      }).join('')}</div>
      <div class="espace"></div>
      <button class="bouton discret plein" data-marquer>${ok ? 'Marquer comme non publié' : 'Marquer comme publié'}</button>`);
    p.addEventListener('click', async (e) => {
      const bf = e.target.closest('[data-format]');
      if (bf) {
        const f = bf.dataset.format;
        bf.disabled = true;
        try {
          if ((f === 'video' || f === 'audio') && !med[f]) {
            toast('Téléchargement du pack…', 6000);
            med = await telecharger(cle);
            if (med.jour) j = { ...j, ...med.jour };
            if (med.legendes) legendesPack = med.legendes;
          }
          const ouvert = await partager(cle, j, r, f, { ...med, legendes: legendesPack || med.legendes });
          fermerFeuille();
          publies.marquer(cle, r, true);
          vibrer();
          toast(ouvert ? 'Légende copiée ✓ ' + R.aide : 'Texte copié ✓ (le partage se fait sur le téléphone)', 5000);
          rendre();
        } catch (err) {
          bf.disabled = false;
          toast(err.message || 'Partage impossible');
        }
      }
      if (e.target.closest('[data-marquer]')) {
        publies.marquer(cle, r, !ok);
        fermerFeuille();
        rendre();
      }
    });
  }

  function brancher() {
    racine.querySelector('[data-retour]')?.addEventListener('click', () => history.back());
    $$('[data-onglet]', racine).forEach((b) => b.addEventListener('click', () => {
      onglet = b.dataset.onglet;
      $$('[data-onglet]', racine).forEach((x) => x.classList.toggle('actif', x === b));
      afficherMedia();
    }));
    $$('[data-reseau]', racine).forEach((b) => b.addEventListener('click', () => feuilleReseau(b.dataset.reseau)));
    $$('[data-copier]', racine).forEach((b) => b.addEventListener('click', async () => {
      if (await copier(legendeActive(b.dataset.copier))) { vibrer(); toast('Copié ✓'); }
    }));
    $('[data-deplier]', racine)?.addEventListener('click', (e) => {
      const l = $('#legende', racine);
      l.classList.toggle('replie');
      e.target.textContent = l.classList.contains('replie') ? 'Tout afficher ▾' : 'Réduire ▴';
    });
    $('[data-demain]', racine)?.addEventListener('click', () => { location.hash = '#/jour/' + ajouterJours(cle, 1); });
    $('[data-rappels]', racine)?.addEventListener('click', async () => {
      const ok = await demanderRappels();
      toast(ok ? 'Rappels activés ✓' : 'Rappels refusés : tu peux les activer dans les réglages du téléphone.');
      vueJour(racine, cle, { accueil });
    });
  }

  rendre();
}
