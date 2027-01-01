// Identité de la marque Boussole d'Or : nom, slogan, compte, ambiances visuelles, polices.
// Partagé par l'appli (navigateur) et l'usine (Node) : une seule source.

export const MARQUE = {
  nom: "Boussole d'Or",
  slogan: 'Retrouve ton cap, chaque jour.',
  hashtag: '#BoussoleDOr',
  compte: '@boussoledorcoach',
};

// Palette par défaut « Or & Nuit »
export const COULEURS = {
  nuitProfonde: '#06121F',
  nuit: '#0B1F3A',
  nuitClaire: '#1B3B66',
  or: '#E0A526',
  orClair: '#F4D58D',
  orVif: '#FFE7A8',
  orFonce: '#A8761A',
  ivoire: '#F7F1E3',
  brume: '#8FA3BF',
};

// 4 ambiances visuelles par série (évite la monotonie dans le feed tout en gardant la signature Boussole d'Or)
export const AMBIANCES = {
  nuit: {
    nom: 'Or & Nuit',
    nuitProfonde: '#06121F',
    nuit: '#0B1F3A',
    nuitClaire: '#1B3B66',
    accent: '#E0A526',
    accentClair: '#F4D58D',
    accentVif: '#FFE7A8',
    accentFonce: '#A8761A',
    voile: '7,12,24',
    lueur: '224,165,38',
  },
  terre: {
    nom: 'Terre & Ocre',
    nuitProfonde: '#140E08',
    nuit: '#24180D',
    nuitClaire: '#3D2916',
    accent: '#E59A2D',
    accentClair: '#F6D399',
    accentVif: '#FFE8BA',
    accentFonce: '#9E6114',
    voile: '18,12,7',
    lueur: '229,154,45',
  },
  bordeaux: {
    nom: 'Bordeaux & Ivoire',
    nuitProfonde: '#16090F',
    nuit: '#2A101B',
    nuitClaire: '#471B2D',
    accent: '#E4A842',
    accentClair: '#F7D99C',
    accentVif: '#FFECB8',
    accentFonce: '#9E6B1C',
    voile: '20,8,14',
    lueur: '228,168,66',
  },
  obsidienne: {
    nom: 'Obsidienne & Ambre',
    nuitProfonde: '#09090C',
    nuit: '#14151C',
    nuitClaire: '#242733',
    accent: '#F0A824',
    accentClair: '#FAD889',
    accentVif: '#FFF0B8',
    accentFonce: '#B27210',
    voile: '10,10,14',
    lueur: '240,168,36',
  },
};

// Choisit l'ambiance d'un épisode : explicite (j.ambiance), sinon déduite de la série ou du thème
export function ambianceDe(j = {}) {
  if (j.ambiance && AMBIANCES[j.ambiance]) return AMBIANCES[j.ambiance];
  const et = String(j.etiquette || j.serie?.nom || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (et.includes('loi de la terre') || et.includes('argent') || et.includes('travail') || j.theme === 'business') return AMBIANCES.terre;
  if (et.includes('couple') || et.includes('famille') || j.theme === 'famille') return AMBIANCES.bordeaux;
  if (et.includes('mal cite') || et.includes('ecrit vs') || et.includes('ce mot ne veut') || et.includes('6 filtres') || j.format === 'impact') return AMBIANCES.obsidienne;
  return AMBIANCES.nuit;
}

export const POLICES = { titre: 'Playfair Display', texte: 'Montserrat' };

// Fichiers TTF (paquets @expo-google-fonts) : utilisés par l'usine (Node) et copiés dans l'appli.
// Les italiques ont leur propre nom de famille (« … Italic ») : sinon Canvas confond les styles.
export const FICHIERS_POLICES = [
  { famille: 'Playfair Display', poids: 700, pkg: 'playfair-display', fichier: '700Bold/PlayfairDisplay_700Bold.ttf' },
  { famille: 'Playfair Display Italic', poids: 700, pkg: 'playfair-display', fichier: '700Bold_Italic/PlayfairDisplay_700Bold_Italic.ttf' },
  { famille: 'Montserrat', poids: 500, pkg: 'montserrat', fichier: '500Medium/Montserrat_500Medium.ttf' },
  { famille: 'Montserrat Italic', poids: 500, pkg: 'montserrat', fichier: '500Medium_Italic/Montserrat_500Medium_Italic.ttf' },
  { famille: 'Montserrat', poids: 600, pkg: 'montserrat', fichier: '600SemiBold/Montserrat_600SemiBold.ttf' },
  { famille: 'Montserrat', poids: 700, pkg: 'montserrat', fichier: '700Bold/Montserrat_700Bold.ttf' },
  { famille: 'Montserrat', poids: 800, pkg: 'montserrat', fichier: '800ExtraBold/Montserrat_800ExtraBold.ttf' },
];
