# Non Aprite Quella Dashboard

Archivio fan-made degli episodi di Non Aprite Quella Podcast: eventi, luoghi e numeri.

**https://selectfromclaudio.github.io/naqp-dashboard/**

Pagina statica, senza build né dipendenze esterne. Anteprima locale:

```bash
python3 -m http.server 8000
```

## Dati

Il sito legge `data/episodi.json`. Ogni sabato il workflow **Aggiorna i dati** lo rigenera da BigQuery; si può anche avviare a mano dalla scheda Actions.

- `strumenti/genera_dati_sito.py` legge la tabella e crea un oggetto per episodio. Si ferma, senza modificare il sito, se gli episodi calano di oltre il 10%.
- `strumenti/coordinate.json` associa il luogo scritto in tabella (`citta, stato_regione, paese`) al nome da mostrare e alla posizione. Il riepilogo del workflow elenca i luoghi mancanti.
- `strumenti/correzioni_luoghi.json` corregge il luogo di singoli episodi (id Spotify).

L'accesso a Google Cloud è in sola lettura e senza chiavi (Workload Identity Federation).

Test: `python3 -m unittest discover -s tests -t .`

## Note

Contenuto indipendente e non affiliato al podcast. Tutti i diritti sul marchio "Non Aprite Quella Podcast" appartengono ai legittimi proprietari. I dati sono ottenuti via Spotify o auto-prodotti e possono contenere imprecisioni.

Mappa: [Natural Earth](https://www.naturalearthdata.com/) (pubblico dominio). Font: Big Shoulders Display e Instrument Sans, licenza OFL (testi in `fonts/`).
