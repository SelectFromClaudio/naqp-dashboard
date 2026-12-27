#!/usr/bin/env python3
"""
Converte l'export di dwa_episodi_all nel file letto dal sito.

  python3 strumenti/genera_dati_sito.py dwa.json

L'export e l'esecuzione settimanale sono in .github/workflows/aggiorna-dati.yml.

La tabella ha una riga per episodio ed evento; il sito vuole un oggetto per
episodio con la lista dei suoi eventi. Eventuali righe doppie vengono unite.
"""

import argparse
import json
import re
from datetime import date
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
USCITA = RADICE / 'data' / 'episodi.json'
COORDINATE = Path(__file__).resolve().parent / 'coordinate.json'
# Luoghi errati nella tabella, corretti per singolo episodio (id Spotify)
CORREZIONI = Path(__file__).resolve().parent / 'correzioni_luoghi.json'


def testo(valore):
    """Stringa ripulita, None se vuota"""
    valore = str(valore).strip() if valore is not None else ''
    return valore or None


def intero(valore):
    return int(float(valore)) if testo(valore) else None


def trova_luogo(riga, coordinate, mancanti):
    """
    Luogo dell'episodio. coordinate.json associa il testo della tabella
    ("citta, stato_regione, paese") a nome da mostrare e posizione: così le
    grafie diverse dello stesso luogo finiscono in un punto solo.
    """
    parti = [testo(riga.get(c)) for c in ('citta', 'stato_regione', 'paese')]
    nome = ', '.join(dict.fromkeys(p for p in parti if p)) or testo(riga.get('luogo'))
    if not nome:
        return None
    punto = coordinate.get(nome)
    if not punto:
        mancanti.add(nome)
        return {'nome': nome, 'lat': None, 'lon': None}
    return punto


def titolo_breve(titolo):
    """Toglie sigla e "(Patreon Exclusive)", che il sito mostra già a parte"""
    breve = re.sub(r'^S\d+\s*E?\d+\s*', '', titolo.strip())
    return re.sub(r'\s*\(Patreon Exclusive\)$', '', breve, flags=re.IGNORECASE)


def converti(righe, coordinate, oggi, correzioni=None):
    """Restituisce (dati per il sito, luoghi senza coordinate)"""
    episodi, eventi, mancanti = {}, {}, set()
    correzioni = correzioni or {}

    for riga in righe:
        id_ = riga['id_spotify']
        if id_ not in episodi:
            episodi[id_] = {
                'id': id_,
                'tipo': riga['tipo'],
                'stagione': intero(riga.get('stagione')),
                'numero': intero(riga.get('numero_episodio')),
                'titolo': titolo_breve(riga['titolo']),
                'data': riga['data_pubblicazione'],
                'minuti': intero(riga.get('durata_minuti')) or 0,
                'categoria': testo(riga.get('categoria_episodio')),
                'luogo': correzioni.get(id_) or trova_luogo(riga, coordinate, mancanti),
                'eventi': [],
            }

        evento = testo(riga.get('label'))
        if evento and evento not in episodi[id_]['eventi']:
            episodi[id_]['eventi'].append(evento)
            eventi[evento] = {
                'gruppo': testo(riga.get('macrocategoria')),
                'descrizione': testo(riga.get('descrizione')),
            }

    dati = {
        'demo': False,
        'aggiornato': oggi,
        'eventi': dict(sorted(eventi.items())),
        'episodi': sorted(
            episodi.values(), key=lambda e: (e['data'], e['id']), reverse=True),
    }
    return dati, sorted(mancanti)


def main():
    parser = argparse.ArgumentParser(description='Genera i dati del sito')
    parser.add_argument('export', help="JSON prodotto da 'bq query --format=json'")
    args = parser.parse_args()

    righe = json.loads(Path(args.export).read_text(encoding='utf-8'))
    if not righe:
        raise SystemExit("Export vuoto: il file del sito non viene modificato")
    coordinate = json.loads(COORDINATE.read_text(encoding='utf-8'))
    correzioni = json.loads(CORREZIONI.read_text(encoding='utf-8'))

    dati, mancanti = converti(
        righe, coordinate, date.today().isoformat(), correzioni)

    # Un export parziale non deve svuotare il sito
    prima = len(json.loads(USCITA.read_text(encoding='utf-8'))['episodi'])
    if len(dati['episodi']) < prima * 0.95:
        raise SystemExit(
            f"Solo {len(dati['episodi'])} episodi, prima erano {prima}: "
            "il file del sito non viene modificato")

    USCITA.write_text(
        json.dumps(dati, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

    print(f"✓ {len(dati['episodi'])} episodi, {len(dati['eventi'])} eventi → {USCITA}")
    if mancanti:
        print(f"⚠️  {len(mancanti)} luoghi senza coordinate (non compaiono sulla mappa):")
        for nome in mancanti:
            print(f"   - {nome}")


if __name__ == '__main__':
    main()
