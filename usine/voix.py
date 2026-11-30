"""Enregistre des textes avec les voix Microsoft (edge-tts) et note le moment exact de chaque mot.
Usage : python -I usine/voix.py taches.json
taches.json : [{"texte": "...", "voix": "fr-FR-...", "vitesse": "-5%", "hauteur": "+0Hz",
                "mp3": "chemin.mp3", "mots": "chemin.json"}, ...]
Ce qui existe déjà n'est pas refait (cache)."""
import asyncio, json, os, sys

import edge_tts

for flux in (sys.stdout, sys.stderr):  # messages en UTF-8 même sous Windows
    try:
        flux.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

taches = json.load(open(sys.argv[1], encoding='utf-8'))


async def une(t, sem, etat):
    if os.path.exists(t['mp3']) and os.path.exists(t['mots']):
        return
    async with sem:
        for essai in range(5):
            try:
                com = edge_tts.Communicate(t['texte'], t['voix'], rate=t.get('vitesse', '+0%'),
                                           pitch=t.get('hauteur', '+0Hz'), boundary='WordBoundary')
                audio = bytearray()
                mots = []
                async for m in com.stream():
                    if m['type'] == 'audio':
                        audio += m['data']
                    elif m['type'] == 'WordBoundary':
                        d = m['offset'] / 1e7
                        mots.append({'w': m['text'], 'd': round(d, 3), 'f': round(d + m['duration'] / 1e7, 3)})
                if len(audio) < 2000 or not mots:
                    raise RuntimeError('enregistrement vide')
                os.makedirs(os.path.dirname(t['mp3']), exist_ok=True)
                with open(t['mp3'] + '.tmp', 'wb') as f:
                    f.write(audio)
                with open(t['mots'], 'w', encoding='utf-8') as f:
                    json.dump(mots, f, ensure_ascii=False)
                os.replace(t['mp3'] + '.tmp', t['mp3'])
                etat['faits'] += 1
                return
            except Exception as e:
                if essai == 4:
                    print('ÉCHEC voix :', t['texte'][:50], '…', e, flush=True)
                    etat['echecs'] += 1
                await asyncio.sleep(2 + essai * 3)


async def main():
    sem = asyncio.Semaphore(4)
    etat = {'faits': 0, 'echecs': 0}
    await asyncio.gather(*(une(t, sem, etat) for t in taches))
    print(f"Voix : {etat['faits']} enregistrée(s), {etat['echecs']} échec(s)", flush=True)
    sys.exit(1 if etat['echecs'] else 0)

asyncio.run(main())
