// Chemins communs de l'usine.
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import path from 'node:path';
import ffmpegStatic from 'ffmpeg-static';

export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// ffmpeg : celui du système si FFMPEG est défini, sinon celui du paquet ffmpeg-static
export const FFMPEG = process.env.FFMPEG || ffmpegStatic;
// Python avec edge-tts : variable PYTHON, sinon venv local, sinon « python »
const venv = path.join(RACINE, 'venv-voix', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
export const PYTHON = process.env.PYTHON || (existsSync(venv) ? venv : 'python');
