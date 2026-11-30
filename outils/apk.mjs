// Fabrique l'APK signé et le copie dans le dossier « Boussole d'Or » de OneDrive.
// Usage : npm run apk
import { execSync } from 'node:child_process';
import { copyFileSync, readFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { RACINE } from '../usine/chemins.mjs';

const JAVA_HOME = 'C:\\Program Files\\Android\\Android Studio\\jbr';
const DEST = "C:\\Users\\broum\\OneDrive\\Documents\\Environnement travail claude\\Boussole d'Or";
const run = (cmd, cwd = RACINE, env = {}) => execSync(cmd, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });

run('node outils/verifier.mjs');
run('node outils/build.mjs');
run('npx cap sync android');
run(`"${path.join(RACINE, 'android', 'gradlew.bat')}" assembleRelease --console=plain`, path.join(RACINE, 'android'), { JAVA_HOME });

const gradle = readFileSync(path.join(RACINE, 'android', 'app', 'build.gradle'), 'utf8');
const version = (gradle.match(/versionName "([^"]+)"/) || [])[1] || 'dev';
const apk = path.join(RACINE, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
mkdirSync(DEST, { recursive: true });
const sortie = path.join(DEST, `Boussole-dOr-${version}.apk`);
copyFileSync(apk, sortie);
console.log('\nAPK prêt : ' + sortie);
