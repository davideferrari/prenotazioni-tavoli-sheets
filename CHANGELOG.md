# Changelog

Il formato segue [Keep a Changelog](https://keepachangelog.com/it-IT/1.1.0/) e il progetto usa il [versionamento semantico](https://semver.org/lang/it/).

## [0.0.1] - 2026-11-26

Prima release pubblica. La planimetria non è scritta nel codice: il sistema funziona con qualsiasi layout.

### Funzionalità

- Configurazione in tre fogli: `IMPOSTAZIONI`, `SALE` e `LAYOUT`. Il layout usa un modello a griglia (celle confinanti = tavoli adiacenti, celle vuote = corridoi) con collegamenti extra opzionali e capienza per singolo tavolo.
- Assegnazione best-fit con priorità delle sale, gruppi multi-tavolo su tavoli adiacenti, tavoli accessibili e riorganizzazione automatica.
- Nuova prenotazione con verifica disponibilità, modifica, ricerca, cancellazione, spostamento e consolidamento dei tavoli parziali.
- Strumenti di configurazione: generatore di blocchi con anteprima, verifica con messaggi puntuali e *Applica layout*, che mantiene le prenotazioni.
- Fogli generati: `TAVOLI`, `PRENOTAZIONI`, `DASHBOARD` (con dettaglio per sala), `PLANIMETRIA` a colori e `ISTRUZIONI`.
- Esempi caricabili da menu: *Festa della cicoria* e *Ristorante*.
- Test parametrici su più layout, smoke test su un Google Sheets simulato, `npm test` e GitHub Actions; test guidato in sidebar.

### Aggiornare dalla versione con planimetria nel codice

1. Sostituisci i file `.gs` del progetto Apps Script con quelli di `src/`, aggiungendo `Layout.gs` ed `Esempi.gs`.
2. Ricarica il foglio ed esegui **Configurazione → Carica esempio: Festa della cicoria**, oppure configura il tuo layout.
3. Esegui **Configurazione → Applica layout**: le prenotazioni esistenti restano.

[0.0.1]: https://github.com/davideferrari/prenotazioni-tavoli-sheets/releases/tag/v0.0.1
