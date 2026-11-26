# Prenotazioni tavoli su Google Sheets

[![Test](https://github.com/davideferrari/planimetria_festa_della_cicoria/actions/workflows/tests.yml/badge.svg)](https://github.com/davideferrari/planimetria_festa_della_cicoria/actions/workflows/tests.yml)
[![Licenza: MIT](https://img.shields.io/badge/licenza-MIT-blue.svg)](LICENSE)

Un sistema di prenotazione tavoli che gira dentro un **Google Sheet**, scritto in **Google Apps Script**. Va bene per sagre, feste, cene di gala, matrimoni, ristoranti e qualsiasi evento con posti a sedere.

Descrivi la tua planimetria una volta sola: sale, tavoli, posti, tavoli accessibili e quali tavoli sono vicini. Da lì il sistema assegna i tavoli in automatico, unisce tavoli adiacenti per i gruppi grandi, sposta le prenotazioni quando serve fare spazio e tiene aggiornate una dashboard e una planimetria a colori.

Non serve installare niente, non c'è un server e non ci sono costi: bastano un account Google e un foglio di calcolo.

---

## Indice

- [Funzionalità](#funzionalità)
- [Come funziona](#come-funziona)
- [Installazione](#installazione)
- [Configurare la planimetria](#configurare-la-planimetria)
- [Uso quotidiano](#uso-quotidiano)
- [Regole di assegnazione](#regole-di-assegnazione)
- [Fogli generati](#fogli-generati)
- [Esempi inclusi](#esempi-inclusi)
- [Sviluppo](#sviluppo)
- [Limiti noti](#limiti-noti)
- [Licenza](#licenza)

## Funzionalità

- **Qualsiasi planimetria**: tutte le sale che vuoi, un numero qualsiasi di tavoli, una capienza diversa per ogni tavolo, corridoi e disposizioni irregolari.
- **Assegnazione automatica best-fit**: ogni gruppo va sul tavolo che lascia meno posti vuoti, seguendo l'ordine di riempimento delle sale che hai scelto.
- **Gruppi multi-tavolo**: i gruppi più grandi di un tavolo vengono seduti su tavoli **adiacenti** della stessa sala.
- **Accessibilità**: le prenotazioni con persone disabili vanno solo su tavoli accessibili. Gli altri gruppi usano quei tavoli solo come ultima risorsa.
- **Riorganizzazione automatica**: se non c'è posto, il sistema prova a spostare prenotazioni esistenti per liberarne e dice sempre cosa ha spostato.
- **Verifica disponibilità**: prima di confermare una prenotazione, risposta verde, gialla o rossa.
- **Gestione completa**: nuova prenotazione, modifica, ricerca, cancellazione, spostamento manuale e consolidamento dei tavoli parziali.
- **Dashboard e planimetria a colori**, aggiornate dopo ogni operazione.
- **Test automatici** (in Apps Script e in Node/CI) e un **test guidato** passo-passo per provare il sistema sul foglio vero.

## Come funziona

```mermaid
flowchart LR
  subgraph Configurazione
    IMP[IMPOSTAZIONI]
    SALE[SALE]
    LAY[LAYOUT]
  end
  IMP --> INIT{{Inizializza sistema<br/>o Applica layout}}
  SALE --> INIT
  LAY --> INIT
  INIT --> TAV[TAVOLI]
  INIT --> PREN[PRENOTAZIONI]
  TAV --> DASH[DASHBOARD]
  TAV --> PLAN[PLANIMETRIA]
  PREN --> DASH
  PREN --> PLAN
```

1. **Configura**: descrivi la planimetria nei fogli `IMPOSTAZIONI`, `SALE` e `LAYOUT`, oppure parti da un esempio.
2. **Inizializza**: il sistema crea i fogli operativi a partire dalla configurazione.
3. **Usa**: tutte le operazioni si fanno dal menu **🍽️ Prenotazioni**.

## Installazione

### Opzione A: copia e incolla (nessuno strumento richiesto)

1. Crea un nuovo [Google Sheet](https://sheets.google.com).
2. Apri **Estensioni → Apps Script**.
3. Per ogni file `.gs` della cartella [`src/`](src) crea un file con lo stesso nome nell'editor e incolla il contenuto:
   `Prenotazioni.gs`, `Layout.gs`, `Esempi.gs`, `Tests.gs`, `TestGuidato.gs`.
4. *(Facoltativo)* In **Impostazioni progetto** attiva "Mostra il file manifest `appsscript.json`" e copia quello di `src/`. Serve soprattutto a impostare il fuso orario.
5. Salva, torna al foglio e ricaricalo (**F5**): compare il menu **🍽️ Prenotazioni**.
6. Alla prima azione Google chiede di autorizzare lo script.

### Opzione B: con [clasp](https://github.com/google/clasp)

```bash
npm install -g @google/clasp
clasp login
cp .clasp.json.example .clasp.json   # inserisci lo scriptId del tuo progetto Apps Script
clasp push
```

## Configurare la planimetria

La configurazione è fatta di tre fogli normali, che puoi modificare a mano in qualsiasi momento. Per crearli usa **Prenotazioni → Configurazione → Crea fogli di configurazione**, oppure carica un [esempio](#esempi-inclusi) e modificalo.

### `IMPOSTAZIONI`

| Parametro | Valore | Note |
|---|---|---|
| Nome evento | `Cena di gala 2026` | Compare in dashboard, planimetria e istruzioni |
| Posti per tavolo (default) | `8` | Usato per i tavoli che non indicano i posti |

### `SALE`

| Sala | Priorità | Descrizione |
|---|---|---|
| Salone | 1 | Riempita per prima |
| Terrazza | 2 | |
| Giardino | 3 | Solo se le altre sono piene |

La **priorità** decide l'ordine di riempimento: il numero più basso viene riempito per primo. Le sale che compaiono in `LAYOUT` ma non in `SALE` vengono messe in coda, nell'ordine in cui le incontri.

### `LAYOUT`: una riga per tavolo

| Colonna | Obbligatoria | Significato |
|---|---|---|
| **Sala** | sì | Nome della sala (lo stesso usato in `SALE`) |
| **N. Tavolo** | sì | Numero del tavolo, unico in tutto l'evento. Conviene usare la stessa numerazione della planimetria fisica |
| **Riga**, **Colonna** | sì | Posizione del tavolo nella **griglia della sala** (1, 1 = in alto a sinistra) |
| **Posti** | no | Capienza del tavolo. Se è vuota vale il default |
| **Accessibile** | no | `Si` / `No` |
| **Collegamenti extra** | no | Altri tavoli da considerare adiacenti, separati da `;` (es. `12;15`) |
| **Note** | no | Testo libero |

#### Il modello a griglia

Ogni sala ha una sua griglia. **Due tavoli della stessa sala sono adiacenti se occupano celle confinanti**, cioè sopra, sotto, a destra o a sinistra. Le diagonali non contano. Una **cella vuota è un corridoio**: separa i tavoli che le stanno intorno. Tavoli di sale diverse non sono mai adiacenti, a meno di un collegamento extra.

Per esempio, una sala con due blocchi separati da un corridoio:

```
         col 1   col 2   col 3   col 4   col 5
riga 1   [ 1 ]   [ 2 ]           [ 7 ]   [ 8 ]
riga 2   [ 3 ]   [ 4 ]           [ 9 ]   [10 ]
riga 3   [ 5 ]   [ 6 ]           [11 ]
                    ↑ colonna 3 vuota = corridoio
```

In questa sala `1–2`, `1–3` e `9–11` sono adiacenti, mentre `2–7` non lo sono. Un gruppo di 20 persone con tavoli da 8 finirà per esempio su `1;2;4` oppure su `7;8;10`, mai a cavallo del corridoio.

Quando la griglia non basta, per esempio per due file unite in fondo o per tavoli a ferro di cavallo, usa i **collegamenti extra**: scrivere `7` nella riga del tavolo `6` rende adiacenti 6 e 7, in entrambe le direzioni.

#### Generatore di blocchi

Per non scrivere decine di righe a mano usa **Configurazione → Aggiungi blocco di tavoli…**. Indichi sala, righe × colonne, posizione iniziale, primo numero, posti e accessibilità, guardi l'anteprima della numerazione e il blocco viene aggiunto a `LAYOUT`. Se la sala non esiste viene creata anche in `SALE`. Le sovrapposizioni con tavoli già presenti vengono rifiutate.

#### Verificare e applicare

- **Verifica configurazione**: controlla numeri duplicati, celle occupate due volte, collegamenti verso tavoli inesistenti e valori non validi, poi mostra un riepilogo per sala.
- **Inizializza sistema**: crea i fogli operativi da zero. **Cancella tutte le prenotazioni**, quindi chiede conferma.
- **Applica layout**: ricostruisce tavoli, dashboard e planimetria **mantenendo le prenotazioni**. Usalo quando cambi posti, accessibilità o posizioni, o quando aggiungi tavoli a evento in corso. Ti avvisa se qualche prenotazione è su un tavolo eliminato o se un tavolo supera la sua nuova capienza.

## Uso quotidiano

Tutto dal menu **🍽️ Prenotazioni**:

| Voce | Cosa fa |
|---|---|
| Nuova prenotazione | Sidebar con nome, telefono, persone, disabili e note; **Verifica disponibilità** prima di confermare |
| Modifica prenotazione | Ricerca per ID o per nome + persone, poi modifica di persone, telefono, disabili e note. Il tavolo viene riassegnato se serve |
| Trova prenotazione | Ricerca per nome, anche parziale, e numero di persone facoltativo |
| Cancella prenotazione | Ricerca, riepilogo e conferma |
| Sposta prenotazione | Spostamento manuale su uno o più tavoli (es. `12;13`) |
| Consolida tavoli parziali | Propone spostamenti per liberare tavoli interi; puoi accettare o rifiutare |
| Aggiorna dashboard e planimetria | Ridisegna i fogli di riepilogo |
| Configurazione ▸ | Fogli di configurazione, generatore di blocchi, verifica, applica layout, esempi, inizializzazione |
| Strumenti ▸ | Test guidato, test automatici, riparazione della colonna Tavolo |

> **Multi-tavolo nel foglio**: in `PRENOTAZIONI` più tavoli si scrivono con il punto e virgola (`2;3`), mai con la virgola. Con il locale italiano `2,3` diventa il numero decimale 2,3. Se è già successo, usa **Strumenti → Ripara colonna Tavolo**.

## Regole di assegnazione

1. **Priorità delle sale**: si riempie prima la sala con priorità più bassa.
2. **Best-fit**: dentro la sala si sceglie il tavolo che, dopo l'inserimento, lascia meno posti liberi. Così si completano i tavoli già iniziati prima di aprirne di nuovi.
3. **Multi-tavolo**: se il gruppo non entra in nessun tavolo, si cerca il blocco più piccolo di tavoli adiacenti con abbastanza posti. Il gruppo occupa i tavoli in ordine (`1;2;3`), riempiendo ciascuno fino alla sua capienza.
4. **Accessibilità**: le prenotazioni con disabili vanno solo su tavoli accessibili, o su blocchi che ne contengono almeno uno. Le altre prenotazioni li usano solo come ultima risorsa, e chi è su un tavolo accessibile non viene mai spostato altrove.
5. **Riorganizzazione automatica**, solo se non c'è posto:
   - sposta piccoli gruppi per liberare un tavolo intero;
   - sposta prenotazioni, anche multi-tavolo, per liberare un blocco adiacente;
   - inverte l'ordine dei tavoli di una prenotazione multi-tavolo (`3;4` → `4;3`) o sposta un singolo gruppo piccolo.

   Ogni spostamento viene indicato nel messaggio di conferma.

Il foglio `ISTRUZIONI`, generato all'inizializzazione, riporta queste regole con i nomi e i numeri della tua planimetria.

## Fogli generati

| Foglio | Contenuto | Da modificare a mano? |
|---|---|---|
| `IMPOSTAZIONI`, `SALE`, `LAYOUT` | Configurazione | **Sì**: dopo le modifiche usa *Applica layout* |
| `PRENOTAZIONI` | Una riga per prenotazione, con stato `Confermata` o `Cancellata` | Meglio usare i menu |
| `TAVOLI` | Stato di ogni tavolo: occupati, liberi, Libero/Parziale/Pieno | No, è derivato |
| `DASHBOARD` | Riepilogo posti, tavoli liberi, dettaglio per sala e gruppi ancora accettabili | No |
| `PLANIMETRIA` | Disegno a colori della griglia di ogni sala con i nomi seduti a ogni tavolo | No |
| `ISTRUZIONI` | Regole del sistema scritte sulla tua configurazione | No |

## Esempi inclusi

Si caricano da **Configurazione → Carica esempio**. Scrivono solo i fogli di configurazione e non toccano le prenotazioni.

| Esempio | Descrizione |
|---|---|
| [**Festa della cicoria**](examples/festa-della-cicoria) | 62 tavoli da 8 in 3 sale, con un blocco irregolare, file collegate con collegamenti extra e tavoli accessibili. È il caso reale da cui è nato il progetto |
| **Ristorante** | 27 tavoli con capienze diverse (4, 6 e 12 posti): sala interna con corridoio, veranda e un tavolo sociale |

Partire da un esempio e modificarlo è il modo più rapido per configurare il tuo evento.

## Sviluppo

```
src/
  Prenotazioni.gs   menu, form, algoritmo di assegnazione, dashboard, planimetria
  Layout.gs         lettura e validazione della configurazione, adiacenze, generatore di blocchi
  Esempi.gs         layout di esempio
  Tests.gs          test automatici (eseguibili anche dall'editor Apps Script)
  TestGuidato.gs    test guidato in sidebar sul foglio reale
  appsscript.json   manifest
tests/
  run-tests.js      esegue Tests.gs in Node
  run-smoke.js      flussi end-to-end su un Google Sheets simulato
  sheets-mock.js    mock minimale di SpreadsheetApp & co.
examples/           planimetrie e documentazione degli esempi
```

### Test

```bash
npm test
```

- **Test unitari e di comportamento** (`Tests.gs`): validazione della configurazione, grafo di adiacenza, best-fit, accessibilità, multi-tavolo, riempimento completo e sequenze casuali ripetibili. Girano su **ogni layout di esempio**, così ogni regola è verificata su planimetrie diverse.
- **Smoke test** (`tests/run-smoke.js`): inizializzazione, prenotazioni, *Applica layout*, generatore di blocchi, costruzione di menu e sidebar, compreso il controllo di sintassi del JavaScript lato client.

Gli stessi test girano su GitHub Actions a ogni push e a ogni pull request. Dentro Apps Script si avviano da **Strumenti → Esegui test automatici**.

### Aggiungere un layout di esempio

1. Scrivi in `Esempi.gs` una funzione che restituisce `{ evento, postiDefault, sale, tavoli }`. Per le griglie regolari puoi usare `bloccoTavoli_()`.
2. Aggiungi la voce di menu in `onOpen()` (`Prenotazioni.gs`).
3. Aggiungi la configurazione all'elenco `esempi` di `eseguiTestAutomatici()`: tutti i test di comportamento gireranno anche sul nuovo layout.

## Limiti noti

- Pensato per un operatore alla volta: due persone che prenotano nello stesso istante dallo stesso foglio possono sovrascriversi a vicenda.
- La ricerca dei blocchi multi-tavolo esplora i percorsi nel grafo delle adiacenze. Con sale molto grandi e gruppi che richiedono molti tavoli i tempi crescono, e Apps Script ha un limite di 6 minuti per esecuzione.
- Un tavolo appartiene a una sola sala, e la planimetria disegnata è una griglia: rende la vicinanza tra i tavoli, non le misure reali.

## Licenza

[MIT](LICENSE)
