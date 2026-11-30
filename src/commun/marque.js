// Identité de la marque Boussole d'Or : nom, slogan, couleurs, polices.
// Partagé par l'appli (navigateur) et l'usine (Node) : une seule source.

export const MARQUE = {
  nom: "Boussole d'Or",
  slogan: 'Retrouve ton cap, chaque jour.',
  hashtag: '#BoussoleDOr',
  // Nom de compte à afficher sous la signature (ex. « @boussoledor ») : vide tant que les comptes ne sont pas créés.
  compte: '',
};

// Palette « Or & Nuit »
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
