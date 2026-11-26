# Esempio: Festa della cicoria

Il caso reale da cui è nato il progetto: **62 tavoli da 8 posti in 3 sale** (496 posti in tutto).

Si carica con **Prenotazioni → Configurazione → Carica esempio: Festa della cicoria**. La configurazione è in [`src/Esempi.gs`](../../src/Esempi.gs), nella funzione `configurazioneEsempioFestaCicoria_()`.

![Planimetria della Festa della cicoria, layout nei giorni con attività di ballo](planimetria.jpeg)

*Planimetria CAD, edizione 2026: layout nei giorni con attività di ballo (25-04 sera, 30-04, 01-05 sera, 02-05 sera). La pedana da ballo misura 115 m², per circa 100 persone.*

## Come è stata tradotta nel modello a griglia

L'esempio mostra i tre strumenti del modello: blocchi regolari, corridoi e collegamenti extra.

### Sala Ballo (priorità 1): tavoli 1–33

Blocco sinistro 6×3, un corridoio (colonna 4), blocco destro irregolare 3+3+2+2+2+3:

```
      c1   c2   c3   c4   c5   c6   c7
r1     1    2    3    ·   19   20   21
r2     4    5    6    ·   22   23   24
r3     7    8    9    ·   25   26
r4    10   11   12    ·   27   28
r5    13   14   15    ·   29   30
r6    16   17   18    ·   31   32   33
```

Il tavolo 24 non è adiacente a nulla sotto di sé, e il 33 a nulla sopra: le celle vuote fanno da corridoio.

### Sala Chiosco (priorità 2): tavoli 34–48

Tre file verticali unite "a serpentina" (41↔42 e 44↔45, con **collegamenti extra**) e, oltre un corridoio, una fila orizzontale indipendente:

```
      c1   c2   c3   c4   c5
r1    39♿   ·   42    ·   45
r2    40♿   ·   43    ·   46
r3    41♿   ·   44    ·   47
r4     ·    ·    ·    ·   48
r5     ·    ·    ·    ·    ·
r6    34   35   36   37   38
```

I tavoli **39–41** sono accessibili, vicino all'accesso per disabili.

### Sala Esterna (priorità 3): tavoli 49–62

Sette file da due tavoli affiancati:

```
      c1   c2
r1    49   50
r2    51   52
…
r7    61   62
```

## Ordine di riempimento

Sala Ballo → Sala Chiosco → Sala Esterna. Dentro ogni sala si applica il best-fit. I tavoli accessibili si usano per gli altri gruppi solo quando tutto il resto è pieno.

Questa configurazione riproduce esattamente il comportamento della versione originale del progetto, dove la planimetria era scritta nel codice: grafo delle adiacenze e assegnazioni sono identici.
