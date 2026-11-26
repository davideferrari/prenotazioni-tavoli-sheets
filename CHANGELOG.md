# Changelog

Il formato segue [Keep a Changelog](https://keepachangelog.com/it-IT/1.1.0/) e il progetto usa il [versionamento semantico](https://semver.org/lang/it/).

## [2.0.0] - 2026-11-26

La planimetria non è più scritta nel codice: il sistema funziona con qualsiasi layout.

### Aggiunto

- Fogli di configurazione `IMPOSTAZIONI`, `SALE` e `LAYOUT`. Il layout usa un modello a griglia (celle confinanti = tavoli adiacenti, celle vuote = corridoi) con collegamenti extra opzionali.
- Capienza per singolo tavolo: l'algoritmo non presuppone più 8 posti per tutti.
- `Layout.gs`: lettura, validazione con messaggi puntuali, derivazione di adiacenze, priorità e planimetria.
- **Aggiungi blocco di tavoli…**: generatore di griglie con anteprima della numerazione.
- **Verifica configurazione** e **Applica layout**, che aggiorna il layout mantenendo le prenotazioni e segnala quelle orfane o i tavoli oltre capienza.
- Esempi caricabili da menu: *Festa della cicoria* (il layout originale) e *Ristorante* (capienze miste).
- Dashboard: dettaglio per sala.
- Test parametrici su più layout, smoke test end-to-end su un Google Sheets simulato, esecuzione in Node (`npm test`) e GitHub Actions.
- `appsscript.json`, supporto a clasp, licenza MIT.

### Modificato

- Menu rinominato in **🍽️ Prenotazioni**, con i sottomenu *Configurazione* e *Strumenti*.
- Foglio `ISTRUZIONI`, modale di inizializzazione, dashboard e planimetria generati dalla configurazione: niente più nomi di sale o numeri di tavolo fissi.
- Fuso orario preso dalle impostazioni del progetto invece che fisso su `Europe/Rome`.
- Sorgenti spostati in `src/`; la planimetria della Festa della cicoria è in `examples/festa-della-cicoria/`.

### Corretto

- La voce di menu dei test automatici chiamava una funzione inesistente.

### Migrazione da 1.x

1. Sostituisci i file `.gs` del progetto Apps Script con quelli di `src/`, aggiungendo `Layout.gs` ed `Esempi.gs`.
2. Ricarica il foglio ed esegui **Configurazione → Carica esempio: Festa della cicoria**, oppure configura il tuo layout.
3. Esegui **Configurazione → Applica layout**: le prenotazioni esistenti restano.

## [1.0.0]

- Prima versione, specifica per la Festa della cicoria: 62 tavoli in 3 sale con geometria scritta nel codice.
