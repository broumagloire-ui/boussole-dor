"""Retrouve le moment de chaque mot d'un texte connu dans un enregistrement (pour les voix sans horodatage, ex. Gemini).
Reconnaissance vocale faster-whisper (hors ligne), puis alignement mot à mot avec le texte d'origine.
Usage (test) : python -I usine/caler_mots.py audio.mp3 "texte prononcé"  → JSON [{w, d, f}] sur la sortie."""
import difflib, json, os, re, subprocess, sys, unicodedata

_modele = None


def lire_audio(chemin):
    """Décode n'importe quel fichier audio en 16 kHz mono (tableau numpy float32), via ffmpeg."""
    import numpy as np
    brut = subprocess.run([os.environ.get('FFMPEG', 'ffmpeg'), '-loglevel', 'error', '-i', chemin, '-f', 's16le', '-ac', '1', '-ar', '16000', '-'],
                          check=True, capture_output=True).stdout
    return np.frombuffer(brut, dtype=np.int16).astype(np.float32) / 32768.0


def modele():
    global _modele
    if _modele is None:
        from faster_whisper import WhisperModel
        _modele = WhisperModel('small', device='cpu', compute_type='int8')
    return _modele


def norme(s):
    s = unicodedata.normalize('NFD', s.lower())
    return re.sub(r'[^a-z0-9]', '', ''.join(c for c in s if unicodedata.category(c) != 'Mn'))


def reconnaitre(son, indice):
    """Mots reconnus [(mot, début, fin)]. « indice » (le texte attendu) aide l'orthographe, mais avec certaines voix
    la reconnaissance croit alors que le début est « déjà dit » et le saute : on essaie donc aussi sans."""
    segments, _ = modele().transcribe(son, language='fr', word_timestamps=True, initial_prompt=indice,
                                      vad_filter=False, beam_size=5, condition_on_previous_text=False)
    return [(w.word.strip(), w.start, w.end) for s in segments for w in s.words if norme(w.word)]


def caler(audio, texte):
    """Renvoie ([{w, d, f}], taux) : un élément par mot du texte d'origine (ponctuation comprise),
    et la part des mots retrouvés tels quels dans l'enregistrement."""
    son = lire_audio(audio)
    jetons = texte.split()
    a = [norme(j) for j in jetons]
    nb_mots = sum(1 for x in a if x)  # la ponctuation isolée (« ? », « ! ») ne compte pas
    meilleur = None
    for indice in (texte, None):
        reconnus = reconnaitre(son, indice)
        blocs = difflib.SequenceMatcher(None, a, [norme(r[0]) for r in reconnus], autojunk=False).get_matching_blocks()
        retrouves = sum(bl.size for bl in blocs)
        if meilleur is None or retrouves > meilleur[0]:
            meilleur = (retrouves, reconnus, blocs)
        if retrouves >= 0.9 * nb_mots:
            break
    retrouves, reconnus, blocs = meilleur
    temps = [None] * len(jetons)
    for bloc in blocs:
        for k in range(bloc.size):
            _, d, f = reconnus[bloc.b + k]
            temps[bloc.a + k] = [d, f]
    # Mots non retrouvés : répartis entre leurs voisins retrouvés, au prorata des lettres
    fin_audio = reconnus[-1][2] if reconnus else 0.0
    i = 0
    while i < len(jetons):
        if temps[i] is not None:
            i += 1
            continue
        j = i
        while j < len(jetons) and temps[j] is None:
            j += 1
        debut = temps[i - 1][1] if i > 0 else (reconnus[0][1] if reconnus else 0.0)
        fin = temps[j][0] if j < len(jetons) else max(fin_audio, debut + 0.3 * (j - i))
        poids = [len(a[k]) + 1 for k in range(i, j)]
        total, t = sum(poids), debut
        for k, p in zip(range(i, j), poids):
            dt = (fin - debut) * p / total
            temps[k] = [t, t + dt * 0.92]
            t += dt
        i = j
    return [{'w': jetons[k], 'd': round(temps[k][0], 3), 'f': round(temps[k][1], 3)} for k in range(len(jetons))], retrouves / max(1, nb_mots)


if __name__ == '__main__':
    mots, taux = caler(sys.argv[1], sys.argv[2])
    print(json.dumps({'taux': round(taux, 3), 'mots': mots}, ensure_ascii=False))
