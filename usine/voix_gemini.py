"""Enregistre des textes avec les voix Google Gemini (TTS), puis retrouve le moment de chaque mot (faster-whisper).
Usage : python -I usine/voix_gemini.py taches.json
taches.json : [{"texte": "...", "voix": "Charon", "modele": "gemini-3.8-flash-tts", "style": "...",
                "audio": "chemin.wav", "mots": "chemin.json"}, ...]
Clé : variable GEMINI_API_KEY, sinon fichier secrets/gemini.txt (jamais dans le dépôt).
Ce qui existe déjà n'est pas refait. Code de sortie : 0 tout est fait, 2 il en manque (quota, clé…)."""
import base64, json, os, sys, time, urllib.error, urllib.request

# Messages en UTF-8 même sous Windows (python -I ignore PYTHONIOENCODING)
for flux in (sys.stdout, sys.stderr):
    try:
        flux.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RACINE, 'usine'))
from caler_mots import caler  # noqa: E402

URL = 'https://generativelanguage.googleapis.com/v1beta/interactions'


def cle():
    k = os.environ.get('GEMINI_API_KEY', '').strip()
    if not k:
        f = os.path.join(RACINE, 'secrets', 'gemini.txt')
        if os.path.exists(f):
            k = open(f, encoding='utf-8').read().strip()
    return k


def chercher_audio(o):
    """Trouve le premier bloc {type: audio, data: …} dans la réponse, où qu'il soit."""
    if isinstance(o, dict):
        if o.get('type') == 'audio' and o.get('data'):
            return o['data']
        for v in o.values():
            r = chercher_audio(v)
            if r:
                return r
    elif isinstance(o, list):
        for v in reversed(o):
            r = chercher_audio(v)
            if r:
                return r
    return None


RELAIS = 'gemini-3.8-flash-lite-tts'  # modèle de relais (quota séparé) quand le principal est épuisé


def demander(api, t, modele):
    corps = {
        'model': modele,
        'input': [{'type': 'user_input', 'content': [{'type': 'text', 'text': t['texte'],
                   'annotations': [{'type': 'speech_metadata', 'style': t.get('style', '')}]}]}],
        'response_format': {'type': 'audio'},
        'generation_config': {'speech_config': [{'voice': t['voix']}]},
    }
    req = urllib.request.Request(URL, data=json.dumps(corps).encode('utf-8'), method='POST',
                                 headers={'x-goog-api-key': api, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=180) as r:
        rep = json.loads(r.read().decode('utf-8'))
    data = chercher_audio(rep)
    if not data:
        raise RuntimeError('réponse sans audio : ' + json.dumps(rep)[:300])
    return base64.b64decode(data)


def main():
    taches = json.load(open(sys.argv[1], encoding='utf-8-sig'))
    a_faire = [t for t in taches if not (os.path.exists(t['audio']) and os.path.exists(t['mots']))]
    if not a_faire:
        print('Gemini : rien à faire (déjà en cache)', flush=True)
        return 0
    api = cle()
    if not api:
        print(f'Gemini : pas de clé (GEMINI_API_KEY ou secrets/gemini.txt) → {len(a_faire)} voix de secours', flush=True)
        return 2
    faits, manque, epuises = 0, 0, set()
    for t in a_faire:
        modeles = [m for m in dict.fromkeys([t.get('modele', 'gemini-3.8-flash-tts'), RELAIS]) if m not in epuises]
        if not modeles:
            manque += 1
            continue
        modele = modeles[0]
        reussi = False
        for essai in range(6):
            try:
                audio = demander(api, t, modele)
                os.makedirs(os.path.dirname(t['audio']), exist_ok=True)
                with open(t['audio'] + '.tmp', 'wb') as f:
                    f.write(audio)
                os.replace(t['audio'] + '.tmp', t['audio'])
                mots, taux = caler(t['audio'], t['texte'])
                with open(t['mots'], 'w', encoding='utf-8') as f:
                    json.dump(mots, f, ensure_ascii=False)
                faits += 1
                reussi = True
                if taux < 0.6:
                    print(f'  ! calage approximatif ({taux:.0%}) : {t["texte"][:40]}...', flush=True)
                break
            except urllib.error.HTTPError as e:
                detail = e.read().decode('utf-8', 'replace')[:300]
                if e.code == 429:
                    par_jour = 'per day' in detail.lower()
                    if not par_jour and essai < 2:  # limite à la minute : on patiente
                        print('Gemini : limite à la minute, pause…', flush=True)
                        time.sleep(65)
                        continue
                    epuises.add(modele)
                    suivants = [m for m in modeles if m not in epuises]
                    print(f'Gemini : quota du jour atteint pour {modele}' + (f', relais {suivants[0]}' if suivants else ''), flush=True)
                    if suivants:
                        modeles, modele = suivants, suivants[0]
                        continue
                    break
                if e.code in (400, 401, 403, 404):
                    print(f'Gemini : erreur {e.code} :', detail, flush=True)
                    return 2
                print(f'Gemini : erreur {e.code}, nouvel essai…', flush=True)
                time.sleep(3 + essai * 5)
            except Exception as e:  # réseau, réponse inattendue…
                print('Gemini : souci', e, '- nouvel essai…', flush=True)
                time.sleep(3 + essai * 5)
        if not reussi:
            manque += 1
        time.sleep(1.5)  # rester sous la limite de requêtes par minute
    print(f'Gemini : {faits} voix enregistrée(s), {manque} manquante(s)', flush=True)
    return 2 if manque else 0


if __name__ == '__main__':
    sys.exit(main())
