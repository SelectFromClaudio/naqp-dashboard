"""Test della conversione dei dati per il sito"""

import unittest

from strumenti.genera_dati_sito import converti, titolo_breve


def riga(**campi):
    return {
        'id_spotify': 'a', 'tipo': 'Free', 'stagione': '1', 'numero_episodio': '2',
        'titolo': ' Titolo ', 'data_pubblicazione': '2026-01-01', 'durata_minuti': '60',
        'citta': 'Bologna', 'stato_regione': 'Emilia-Romagna', 'paese': 'Italia',
        'categoria_episodio': 'Special', 'macrocategoria': 'M', 'label': 'E1',
        'descrizione': 'D', **campi,
    }


class ConvertiTest(unittest.TestCase):

    def test_una_voce_per_episodio_senza_eventi_doppi(self):
        righe = [riga(), riga(), riga(label='E2')]
        luogo = 'Bologna, Emilia-Romagna, Italia'
        punto = {'nome': 'Bologna, Italia', 'lat': 44.5, 'lon': 11.3}
        dati, mancanti = converti(righe, {luogo: punto}, '2026-01-02')

        self.assertEqual(len(dati['episodi']), 1)
        ep = dati['episodi'][0]
        self.assertEqual(ep['eventi'], ['E1', 'E2'])
        self.assertEqual((ep['titolo'], ep['minuti']), ('Titolo', 60))
        self.assertEqual(ep['luogo'], punto)
        self.assertEqual(mancanti, [])

    def test_episodio_da_compilare(self):
        vuoti = dict.fromkeys(
            ('citta', 'stato_regione', 'paese', 'categoria_episodio', 'label'))
        dati, _ = converti([riga(**vuoti)], {}, '2026-01-02')

        ep = dati['episodi'][0]
        self.assertIsNone(ep['categoria'])
        self.assertIsNone(ep['luogo'])
        self.assertEqual(ep['eventi'], [])

    def test_luogo_senza_coordinate_segnalato(self):
        dati, mancanti = converti([riga()], {}, '2026-01-02')
        self.assertEqual(mancanti, ['Bologna, Emilia-Romagna, Italia'])
        self.assertIsNone(dati['episodi'][0]['luogo']['lat'])

    def test_correzione_per_singolo_episodio(self):
        giusto = {'nome': 'Manchester, Regno Unito', 'lat': 53.48, 'lon': -2.24}
        dati, mancanti = converti([riga()], {}, '2026-01-02', {'a': giusto})
        self.assertEqual(dati['episodi'][0]['luogo'], giusto)
        self.assertEqual(mancanti, [])

    def test_titolo_senza_sigla_e_suffisso(self):
        self.assertEqual(titolo_breve('S12 E07 Il Caso X'), 'Il Caso X')
        self.assertEqual(titolo_breve('S11 05 Il Caso X'), 'Il Caso X')
        self.assertEqual(titolo_breve('Il Caso X (Patreon Exclusive)'), 'Il Caso X')


if __name__ == '__main__':
    unittest.main()
