# Boussole d'Or — « Retrouve ton cap, chaque jour. »

Appli Android (APK) de coach motivation : chaque jour, un pack prêt à publier (image post 4:5, image statut 9:16,
vidéo 9:16 avec voix et musique, audio, légendes par réseau, défi du jour) + coaching perso (« Mon cap »).

## Les trois morceaux

| Dossier | Rôle |
|---|---|
| `contenu/` | La banque : `AAAA-MM.json` (un jour par entrée) et `bonus.json` (fêtes, examens…). |
| `usine/` | Fabrique les packs : dessin (`src/commun/dessin.js`), voix Microsoft (`voix.py`, edge-tts), musique maison (`musique.mjs`), vidéo (ffmpeg). |
| `src/` + `android/` | L'appli (JavaScript + Capacitor 8). Plugin Java `BoussolePlugin` : téléchargement et partage direct vers chaque réseau. |

## Commandes

```
npm test                         # vérifie la banque (champs, longueurs, versets du dimanche…)
npm run usine -- --du 2026-12-01 --au 2026-12-07   # fabrique des packs dans packs/
npm run usine -- --fenetre --bonus                  # J-3 à J+30 + bonus (ce que fait GitHub chaque nuit)
npm run musique                  # recompose les 3 musiques (marque/musique/)
npm run build                    # appli web dans www/
npm run apk                      # APK signé → OneDrive\Environnement travail claude\Boussole d'Or\
node outils/serveur.mjs 8793     # aperçu sur l'ordinateur (appli + packs)
node outils/apercu-marque.mjs    # planche de marque dans apercus/
```

## Publication automatique (phase 2)

Chaque matin vers 6 h 30 (Abidjan), `.github/workflows/publier.yml` lance `usine/publier.mjs`, qui lit le pack du jour
sur GitHub Pages et le publie sur chaque réseau dont le jeton est rangé dans les secrets du dépôt :

| Réseau | Secret | Ce qui est publié |
|---|---|---|
| Telegram (`@boussoledorcoach`) | `TELEGRAM_BOT_TOKEN` (robot créé avec @BotFather, administrateur de la chaîne) | la vidéo avec la légende, puis l'audio |
| Facebook (Page Boussole d'Or) | `META_PAGE_TOKEN` (rangé par `node outils/jetons-meta.mjs`, n'expire pas) | un reel avec la légende |
| Instagram (`@boussoledorcoach`) | le même `META_PAGE_TOKEN` (Instagram doit être relié à la Page) | un reel avec la légende |

Seuls les réseaux de `usine/config.json` → `publication.actifs` sont publiés pour de vrai ; l'essai vérifie tous les
réseaux. L'appli Meta doit être en mode Live, sinon les posts ne sont visibles que par ses administrateurs.
Sans secret, le réseau est ignoré : supprimer le secret coupe la publication. Un journal (cache GitHub) empêche de
publier deux fois le même jour. À la main : onglet Actions → « Publication Boussole d'Or » → Run workflow
(par défaut en mode essai : vérifie le robot sans rien publier).

```
node usine/publier.mjs --date 2026-12-01 --essai   # montre ce qui serait publié
```

⚠️ Ne jamais mettre `[skip ci]` dans un message de commit sur `main` : GitHub ne lance alors plus les tâches
programmées (usine de 8 h 30, publication de 6 h 30) tant que ce commit est le dernier.

## Règles du contenu

- Versets : Louis Segond 1910 (domaine public), en toutes lettres dans la voix (« Josué, chapitre un, verset neuf »).
- Citations : seulement si vérifiées ; sinon messages originaux de la marque. Proverbes : « Proverbe africain ».
- Pas d'emoji dans `phrase`, `voix`, `action`, `titre` (dessinés ou lus à voix haute).
- `or` = morceau exact de la phrase, affiché en doré.

## Clé de signature

`signature/` (jamais sur GitHub) : garder une copie de sauvegarde. Sans elle, impossible de mettre à jour l'appli
sans la désinstaller.
