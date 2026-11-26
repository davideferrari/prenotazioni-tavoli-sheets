# Prenotazioni tavoli su Google Sheets

[![Test](https://github.com/davideferrari/prenotazioni-tavoli-sheets/actions/workflows/tests.yml/badge.svg)](https://github.com/davideferrari/prenotazioni-tavoli-sheets/actions/workflows/tests.yml)
[![Release](https://img.shields.io/github/v/release/davideferrari/prenotazioni-tavoli-sheets)](https://github.com/davideferrari/prenotazioni-tavoli-sheets/releases)
[![Licenza: MIT](https://img.shields.io/badge/licenza-MIT-blue.svg)](LICENSE)

Prenotazione tavoli dentro un **Google Sheet**, scritta in **Google Apps Script**. Va bene per sagre, feste, matrimoni, ristoranti e qualsiasi evento con posti a sedere. Non serve installare niente e non ci sono costi.

Descrivi la planimetria una volta sola: sale, tavoli, posti, accessibilità e vicinanze. Da lì il sistema assegna i tavoli, unisce quelli adiacenti per i gruppi grandi, sposta le prenotazioni quando serve fare spazio e tiene aggiornate dashboard e planimetria a colori.

## Funzionalità

- **Qualsiasi planimetria**: tante sale quante vuoi, tavoli con capienze diverse, corridoi e disposizioni irregolari.
- **Assegnazione best-fit**: ogni gruppo va sul tavolo che spreca meno posti, seguendo l'ordine di riempimento delle sale.
- **Gruppi grandi su tavoli adiacenti** della stessa sala.
- **Tavoli accessibili** riservati alle prenotazioni con persone disabili.
- **Riorganizzazione automatica**: se non c'è posto, sposta prenotazioni esistenti e dice cosa ha spostato.
- Prenotazione, verifica disponibilità, modifica, ricerca, cancellazione, spostamento e consolidamento, tutto da menu.
- Test automatici (in Apps Script, in Node e in CI) e un test guidato da eseguire sul foglio.

## Installazione

1. Crea un [Google Sheet](https://sheets.google.com) e apri **Estensioni → Apps Script**.
2. Per ogni file di [`src/`](src) crea un file con lo stesso nome e incolla il contenuto: `Prenotazioni.gs`, `Layout.gs`, `Esempi.gs`, `Tests.gs`, `TestGuidato.gs`, più `appsscript.json` se vuoi impostare il fuso orario.
3. Ricarica il foglio: compare il menu **🍽️ Prenotazioni**.

In alternativa usa [clasp](https://github.com/google/clasp): `cp .clasp.json.example .clasp.json`, inserisci lo `scriptId` ed esegui `clasp push`.

**Primo avvio**: *Configurazione → Carica esempio*, adatta l'esempio al tuo evento, poi *Configurazione → Inizializza sistema*.

## Configurare la planimetria

La configurazione è fatta di tre fogli normali, da modificare a mano oppure creare con *Configurazione → Crea fogli di configurazione*.

| Foglio | Colonne |
|---|---|
| `IMPOSTAZIONI` | `Nome evento`, `Posti per tavolo (default)` |
| `SALE` | `Sala`, `Priorità` (la più bassa si riempie per prima), `Descrizione` |
| `LAYOUT` | **una riga per tavolo**: `Sala`, `N. Tavolo`, `Riga`, `Colonna`, `Posti`, `Accessibile` (Si/No), `Collegamenti extra`, `Note` |

### Il modello a griglia

`Riga` e `Colonna` indicano la posizione del tavolo nella griglia della sua sala. **Due tavoli in celle confinanti sono adiacenti** (sopra, sotto, a destra o a sinistra), mentre **una cella vuota è un corridoio**. Tavoli di sale diverse non sono mai adiacenti.

```
         col 1   col 2   col 3   col 4   col 5
riga 1   [ 1 ]   [ 2 ]           [ 7 ]   [ 8 ]
riga 2   [ 3 ]   [ 4 ]           [ 9 ]   [10 ]
riga 3   [ 5 ]   [ 6 ]           [11 ]
                    ↑ colonna vuota = corridoio
```

In questo esempio `1–2` e `9–11` sono adiacenti, `2–7` no: un gruppo grande non finirà mai a cavallo del corridoio. Per le disposizioni che la griglia non descrive, come file unite in fondo o tavoli a ferro di cavallo, usa i **collegamenti extra**: scrivere `7` nella riga del tavolo 6 rende adiacenti 6 e 7.

### Strumenti del menu Configurazione

- **Aggiungi blocco di tavoli…**: genera una griglia righe × colonne numerata in sequenza, con anteprima, e rifiuta le sovrapposizioni.
- **Verifica configurazione**: segnala numeri duplicati, celle occupate due volte e collegamenti verso tavoli inesistenti, poi mostra un riepilogo.
- **Inizializza sistema**: crea i fogli operativi da zero. ⚠️ **Cancella tutte le prenotazioni.**
- **Applica layout**: applica le modifiche al layout **mantenendo le prenotazioni** e segnala quelle finite su tavoli eliminati o oltre capienza.

## Uso

Tutto dal menu **🍽️ Prenotazioni**: *Nuova*, *Modifica*, *Trova*, *Cancella*, *Sposta prenotazione*, *Consolida tavoli parziali*, *Aggiorna dashboard e planimetria*.

Il sistema genera e aggiorna questi fogli: `PRENOTAZIONI`, `TAVOLI` (stato di ogni tavolo), `DASHBOARD` (riepilogo e dettaglio per sala), `PLANIMETRIA` (disegno a colori con i nomi) e `ISTRUZIONI` (le regole scritte sulla tua configurazione).

> In `PRENOTAZIONI` più tavoli si scrivono con il punto e virgola (`2;3`), mai con la virgola: con il locale italiano `2,3` diventa un numero decimale. Se è già successo, usa *Strumenti → Ripara colonna Tavolo*.

## Regole di assegnazione

1. Le sale si riempiono in ordine di **priorità**; dentro la sala si sceglie il tavolo con **meno posti residui** (best-fit).
2. Se il gruppo non entra in un tavolo, si usa il **blocco più piccolo di tavoli adiacenti** con posti sufficienti, riempiti in ordine.
3. Le prenotazioni con disabili vanno solo su **tavoli accessibili**. Le altre li usano solo come ultima risorsa, e chi è su un tavolo accessibile non viene mai spostato altrove.
4. Se non c'è posto, il sistema prova a **spostare prenotazioni esistenti** e riporta ogni spostamento nel messaggio di conferma.

## Esempi inclusi

| Esempio | Descrizione |
|---|---|
| [Festa della cicoria](examples/festa-della-cicoria) | 62 tavoli da 8 in 3 sale, con un blocco irregolare, collegamenti extra e tavoli accessibili. È il caso reale da cui è nato il progetto |
| Ristorante | 27 tavoli da 4, 6 e 12 posti: sala con corridoio, veranda e tavolo sociale |

## Sviluppo

```
src/        codice Apps Script (Prenotazioni, Layout, Esempi, Tests, TestGuidato) + appsscript.json
tests/      runner Node: test di Tests.gs e smoke test su un Google Sheets simulato
examples/   documentazione degli esempi
```

`npm test` esegue tutti i test, gli stessi che girano su GitHub Actions. I test di comportamento girano su **ogni layout di esempio**: per aggiungerne uno, scrivi la funzione in `Esempi.gs` e inseriscila nell'elenco `esempi` di `eseguiTestAutomatici()`.

## Limiti noti

- È pensato per un operatore alla volta: due prenotazioni nello stesso istante possono sovrascriversi a vicenda.
- Con sale molto grandi e gruppi che occupano molti tavoli la ricerca rallenta (Apps Script ha un limite di 6 minuti per esecuzione).
- La planimetria disegnata è una griglia: rende la vicinanza tra i tavoli, non le misure reali.

## Licenza

[MIT](LICENSE) · Novità e versioni: [CHANGELOG](CHANGELOG.md)
