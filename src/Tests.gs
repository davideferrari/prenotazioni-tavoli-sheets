// ============================================================
// TEST AUTOMATICI (in memoria, nessun foglio modificato)
//
// - Editor Apps Script: esegui eseguiTestAutomatici() e leggi il log.
// - Menu: Prenotazioni → Strumenti → Esegui test automatici.
// - Locale / CI: node tests/run-tests.js
//
// I test di comportamento sono parametrici: girano su ogni layout di
// esempio (Esempi.gs), così ogni regola è verificata su planimetrie diverse.
// ============================================================

function assertVero_(condizione, messaggio) {
  if (!condizione) throw new Error(messaggio || 'assert fallita');
}

function assertUguale_(atteso, ottenuto, messaggio) {
  var a = JSON.stringify(atteso);
  var o = JSON.stringify(ottenuto);
  if (a !== o) throw new Error((messaggio || 'valori diversi') + ': atteso ' + a + ', ottenuto ' + o);
}

function sommaPersoneAttive_(prenotazioni) {
  var s = 0;
  for (var i = 0; i < prenotazioni.length; i++) {
    if (prenotazioni[i][8] !== 'Cancellata') s += prenotazioni[i][3];
  }
  return s;
}

function tuttiTavoliPieni_(tavoli) {
  for (var i = 0; i < tavoli.length; i++) {
    if (tavoli[i][6] !== 'Pieno') return false;
  }
  return true;
}

function adiacenti_(layout, a, b) {
  return (layout.adiacenza[a] || []).indexOf(b) !== -1;
}

/** Generatore pseudo-casuale deterministico (test ripetibili). */
function rngDeterministico_(seed) {
  var s = seed;
  return function() {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

// ------------------------------------------------------------
// Test del modulo di configurazione
// ------------------------------------------------------------

function testLayoutFestaConteggi_() {
  var l = costruisciLayout_(configurazioneEsempioFestaCicoria_());
  assertUguale_(62, l.tavoli.length, 'tavoli');
  assertUguale_(496, l.totalePosti, 'posti');
  assertUguale_(['Sala Ballo', 'Sala Chiosco', 'Sala Esterna'], l.sale.map(function(s) { return s.nome; }), 'ordine sale');
  assertUguale_([33, 15, 14], l.sale.map(function(s) { return s.tavoli.length; }), 'tavoli per sala');
  assertUguale_([39, 40, 41], l.accessibili, 'accessibili');
}

function testLayoutFestaAdiacenze_() {
  var l = costruisciLayout_(configurazioneEsempioFestaCicoria_());
  // Blocco sinistro 6x3 della Sala Ballo
  assertVero_(adiacenti_(l, 1, 2) && adiacenti_(l, 1, 4) && adiacenti_(l, 17, 18), 'griglia 6x3');
  // Corridoio tra blocco sinistro e destro
  assertVero_(!adiacenti_(l, 3, 19) && !adiacenti_(l, 18, 33), 'corridoio Sala Ballo');
  // Blocco destro irregolare 3+3+2+2+2+3
  assertVero_(adiacenti_(l, 21, 24) && !adiacenti_(l, 24, 26) && !adiacenti_(l, 30, 33) && adiacenti_(l, 32, 33), 'blocco destro');
  // Chiosco: serpentina tramite collegamenti extra, fila bassa isolata
  assertVero_(adiacenti_(l, 41, 42) && adiacenti_(l, 44, 45), 'collegamenti extra Chiosco');
  assertVero_(!adiacenti_(l, 39, 42) && !adiacenti_(l, 41, 44), 'file verticali separate');
  for (var b = 34; b <= 38; b++) {
    for (var a = 39; a <= 48; a++) assertVero_(!adiacenti_(l, b, a), 'Chiosco: ' + b + ' non deve essere adiacente a ' + a);
  }
  // Nessuna adiacenza tra sale diverse
  Object.keys(l.adiacenza).forEach(function(k) {
    l.adiacenza[k].forEach(function(v) {
      assertVero_(l.perNumero[k].sala === l.perNumero[v].sala, 'arco tra sale diverse ' + k + '-' + v);
    });
  });
}

function testLayoutGrafoSimmetrico_() {
  [configurazioneEsempioFestaCicoria_(), configurazioneEsempioRistorante_()].forEach(function(cfg) {
    var l = costruisciLayout_(cfg);
    Object.keys(l.adiacenza).forEach(function(k) {
      var n = Number(k);
      l.adiacenza[k].forEach(function(v) {
        assertVero_(adiacenti_(l, v, n), cfg.evento + ': arco ' + n + '->' + v + ' senza inverso');
      });
    });
  });
}

function testLayoutGrigliaECollegamenti_() {
  var l = costruisciLayout_({
    sale: [{ nome: 'A', priorita: 1 }],
    tavoli: [
      { sala: 'A', numero: 1, riga: 1, colonna: 1 },
      { sala: 'A', numero: 2, riga: 1, colonna: 2 },
      { sala: 'A', numero: 3, riga: 1, colonna: 4 },               // colonna 3 vuota = corridoio
      { sala: 'A', numero: 4, riga: 2, colonna: 4, collegamenti: '2' },
      { sala: 'B', numero: 5, riga: 1, colonna: 3 }                // stessa cella, sala diversa
    ]
  });
  assertVero_(adiacenti_(l, 1, 2), 'orizzontale');
  assertVero_(!adiacenti_(l, 2, 3), 'corridoio');
  assertVero_(adiacenti_(l, 3, 4), 'verticale');
  assertVero_(adiacenti_(l, 2, 4) && adiacenti_(l, 4, 2), 'collegamento extra bidirezionale');
  assertVero_((l.adiacenza[5] || []).length === 0, 'sala B isolata');
  assertUguale_(8, l.perNumero[1].posti, 'posti di default');
  assertUguale_(2, l.prioritaPerNumero[5], 'sala non elencata in SALE: priorità dopo le altre');
}

function testLayoutValidazione_() {
  var errori = validaConfigurazione_({
    postiDefault: 'abc',
    sale: [{ nome: 'A', priorita: 1 }, { nome: 'A', priorita: 2 }],
    tavoli: [
      { sala: 'A', numero: 1, riga: 1, colonna: 1 },
      { sala: 'A', numero: 1, riga: 1, colonna: 2 },          // numero duplicato
      { sala: 'A', numero: 2, riga: 1, colonna: 1 },          // cella occupata
      { sala: 'A', numero: 3, riga: 0, colonna: 1 },          // riga non valida
      { sala: 'A', numero: 4, riga: 2, colonna: 1, posti: -2 },
      { sala: 'A', numero: 5, riga: 3, colonna: 1, collegamenti: '99' },
      { sala: '', numero: 6, riga: 1, colonna: 1 }
    ]
  });
  var testo = errori.join('\n');
  [/Posti per tavolo/, /compare più volte/, /tavolo 1 è già definito/, /già occupata/, /"Riga"/, /"Posti"/, /tavolo 99/, /manca il nome/]
    .forEach(function(re) { assertVero_(re.test(testo), 'errore atteso ' + re + ' in:\n' + testo); });
  assertVero_(validaConfigurazione_({ sale: [], tavoli: [] }).length === 1, 'layout vuoto non valido');

  var lanciato = false;
  try { costruisciLayout_({ tavoli: [] }); } catch (e) { lanciato = /non valida/.test(e.message); }
  assertVero_(lanciato, 'costruisciLayout_ deve lanciare su configurazione non valida');
}

function testLayoutPrioritaImplicite_() {
  var l = costruisciLayout_({
    sale: [{ nome: 'Z', priorita: '' }, { nome: 'Y', priorita: 5 }, { nome: 'X' }],
    tavoli: [
      { sala: 'X', numero: 1, riga: 1, colonna: 1 },
      { sala: 'Y', numero: 2, riga: 1, colonna: 1 },
      { sala: 'Z', numero: 3, riga: 1, colonna: 1 }
    ]
  });
  assertUguale_(['Y', 'Z', 'X'], l.sale.map(function(s) { return s.nome; }), 'priorità esplicite prima, poi ordine del foglio');
}

function testUtilitaIntervalli_() {
  assertUguale_('1–3, 5, 7–8', intervalliTavoli_([8, 1, 2, 3, 5, 7]), 'intervalli');
  assertUguale_('', intervalliTavoli_([]), 'vuoto');
}

function testMappaPlanimetria_() {
  var l = costruisciLayout_(configurazioneEsempioFestaCicoria_());
  var m = mappaPlanimetria_(l);
  assertUguale_(62, m.celle.length, 'una cella per tavolo');
  var occupate = {};
  m.celle.forEach(function(c) {
    for (var r = 0; r < PLAN_ALTEZZA_TAVOLO; r++) {
      for (var k = 0; k < PLAN_LARGHEZZA_TAVOLO; k++) {
        var key = (c.row + r) + ':' + (c.col + k);
        assertVero_(!occupate[key], 'riquadri sovrapposti in ' + key);
        occupate[key] = true;
      }
    }
  });
  assertUguale_(3, m.titoli.length, 'un titolo per sala');
}

// ------------------------------------------------------------
// Test di comportamento (eseguiti su ogni layout di esempio)
// ------------------------------------------------------------

/** Prima prenotazione: sala con priorità più alta, tavolo singolo, non accessibile. */
function testPrimaPrenotazioneSalaPrioritaria_(l) {
  var stato = creaStatoVuoto_();
  aggiungiPrenotazioneInMemoria_(stato, 'A', '1', 2, 'No', '');
  assertUguale_(l.sale[0].nome, stato.prenotazioni[0][6], 'sala prioritaria');
  var lista = parseTavoli_(stato.prenotazioni[0][5]);
  assertVero_(lista.length === 1, 'singolo tavolo');
  assertVero_(!l.perNumero[lista[0]].accessibile, 'non usa tavoli accessibili se non serve');
}

/** Prenotazione con disabili → solo tavoli accessibili. */
function testDisabiliUsaTavoliAccessibili_(l) {
  var stato = creaStatoVuoto_();
  aggiungiPrenotazioneInMemoria_(stato, 'D', '1', 2, 'Si', '');
  var lista = parseTavoli_(stato.prenotazioni[0][5]);
  assertVero_(lista.length === 1, 'un tavolo');
  assertVero_(l.accessibili.indexOf(lista[0]) !== -1, 'tavolo accessibile');
}

/** Inserimenti + modifica: l'occupazione resta coerente con le capienze. */
function testInserimentiEModifiche_(l) {
  var stato = creaStatoVuoto_();
  for (var i = 0; i < 20; i++) aggiungiPrenotazioneInMemoria_(stato, 'P' + i, 'n' + i, 2, 'No', '');
  modificaPrenotazioneInMemoria_(stato, 1, l.maxPosti, 'No', 'note');
  var occ = calcolaOccupazioneMappa_(stato.prenotazioni);
  assertVero_(occupazioneCoerente_(stato.tavoli, occ), 'occupazione coerente dopo modifica');
  assertUguale_(l.maxPosti, stato.prenotazioni[0][3], 'persone aggiornate');
  assertVero_(parseTavoli_(stato.prenotazioni[0][5]).length >= 1, 'tavolo assegnato');
}

/** Prenotazioni da una persona fino a esaurimento: tutti i posti occupati, nessun overflow. */
function testRiempimentoCompleto_(l) {
  var stato = creaStatoVuoto_();
  for (var k = 0; k < l.totalePosti; k++) aggiungiPrenotazioneInMemoria_(stato, 'S' + k, 'x', 1, 'No', '');
  assertUguale_(l.totalePosti, sommaPersoneAttive_(stato.prenotazioni), 'persone sedute');
  assertVero_(tuttiTavoliPieni_(stato.tavoli), 'tutti i tavoli Pieno');
  assertVero_(occupazioneCoerente_(stato.tavoli, calcolaOccupazioneMappa_(stato.prenotazioni)), 'nessun overflow');
}

/** Gruppi pari alla capienza di ogni tavolo: un gruppo per tavolo, poi la successiva è rifiutata. */
function testRiempimentoGruppiPieni_(l) {
  var stato = creaStatoVuoto_();
  var capienze = l.tavoli.map(function(t) { return t.posti; }).sort(function(a, b) { return b - a; });
  capienze.forEach(function(p, i) { aggiungiPrenotazioneInMemoria_(stato, 'G' + i, 'x', p, 'No', ''); });
  assertUguale_(l.totalePosti, sommaPersoneAttive_(stato.prenotazioni), 'persone sedute');
  assertVero_(tuttiTavoliPieni_(stato.tavoli), 'tutti Pieno');
  var errore = false;
  try {
    aggiungiPrenotazioneInMemoria_(stato, 'Extra', 'x', 1, 'No', '');
  } catch (e) {
    errore = true;
  }
  assertVero_(errore, 'atteso errore dopo capienza esaurita');
}

/** Gruppo più grande di ogni tavolo → blocco di tavoli adiacenti nella stessa sala. */
function testGruppoGrandeSuTavoliAdiacenti_(l) {
  var stato = creaStatoVuoto_();
  var persone = l.maxPosti + 1;
  aggiungiPrenotazioneInMemoria_(stato, 'Grande', 'x', persone, 'No', '');
  var lista = parseTavoli_(stato.prenotazioni[0][5]);
  assertVero_(lista.length >= 2, 'più tavoli');
  var sala = l.perNumero[lista[0]].sala;
  for (var i = 1; i < lista.length; i++) {
    assertUguale_(sala, l.perNumero[lista[i]].sala, 'stessa sala');
    assertVero_(adiacenti_(l, lista[i - 1], lista[i]), 'tavoli consecutivi adiacenti: ' + lista.join(';'));
  }
}

/** Sequenza casuale ripetibile di inserimenti, modifiche e cancellazioni: mai oltre capienza. */
function testSequenzaCasualeCoerente_(l) {
  var rnd = rngDeterministico_(4242);
  var stato = creaStatoVuoto_();
  for (var i = 0; i < 25; i++) {
    var attive = stato.prenotazioni.filter(function(p) { return p[8] === 'Confermata'; });
    var r = rnd();
    try {
      if (r < 0.65 || attive.length < 2) {
        var p = 1 + Math.floor(rnd() * (l.maxPosti + 2));
        aggiungiPrenotazioneInMemoria_(stato, 'R' + i, 'x', p, rnd() < 0.1 ? 'Si' : 'No', '');
      } else if (r < 0.85) {
        var m = attive[Math.floor(rnd() * attive.length)];
        modificaPrenotazioneInMemoria_(stato, m[0], 1 + Math.floor(rnd() * l.maxPosti), m[4], '');
      } else {
        attive[Math.floor(rnd() * attive.length)][8] = 'Cancellata';
      }
    } catch (e) {
      if (!/Nessun/.test(e.message)) throw e; // rifiuto per mancanza di posto: ammesso
    }
    var occ = calcolaOccupazioneMappa_(stato.prenotazioni);
    assertVero_(occupazioneCoerente_(stato.tavoli, occ), 'overflow al passo ' + i);
    stato.prenotazioni.forEach(function(row) {
      if (row[8] !== 'Confermata' || row[4] !== 'Si') return;
      var conAccessibile = parseTavoli_(row[5]).some(function(n) { return l.perNumero[n].accessibile; });
      assertVero_(conAccessibile, 'prenotazione #' + row[0] + ' con disabili senza tavolo accessibile');
    });
  }
}

/** Ristorante: un gruppo da 12 va sul tavolo sociale (unico tavolo che lo contiene). */
function testRistoranteTavoloSociale_(l) {
  var stato = creaStatoVuoto_();
  aggiungiPrenotazioneInMemoria_(stato, 'Dodici', 'x', 12, 'No', '');
  assertUguale_('27', String(stato.prenotazioni[0][5]), 'tavolo sociale');
}

// ------------------------------------------------------------
// Runner
// ------------------------------------------------------------

function eseguiTestAutomatici() {
  var suiteLayout = [
    ['Layout Festa: conteggi', testLayoutFestaConteggi_],
    ['Layout Festa: adiacenze, corridoi e collegamenti', testLayoutFestaAdiacenze_],
    ['Layout: grafo simmetrico', testLayoutGrafoSimmetrico_],
    ['Layout: griglia, corridoi, collegamenti extra', testLayoutGrigliaECollegamenti_],
    ['Layout: validazione', testLayoutValidazione_],
    ['Layout: priorità implicite', testLayoutPrioritaImplicite_],
    ['Utilità: intervalli tavoli', testUtilitaIntervalli_],
    ['Planimetria: riquadri non sovrapposti', testMappaPlanimetria_]
  ];
  var suiteComportamento = [
    ['Prima prenotazione nella sala prioritaria', testPrimaPrenotazioneSalaPrioritaria_],
    ['Disabili → tavoli accessibili', testDisabiliUsaTavoliAccessibili_],
    ['Inserimenti + modifica', testInserimentiEModifiche_],
    ['Gruppo grande su tavoli adiacenti', testGruppoGrandeSuTavoliAdiacenti_],
    ['Riempimento completo (persone singole)', testRiempimentoCompleto_],
    ['Riempimento con gruppi pari alla capienza + rifiuto', testRiempimentoGruppiPieni_],
    ['Sequenza casuale sempre coerente', testSequenzaCasualeCoerente_],
    ['Gruppo da 12 sul tavolo sociale', testRistoranteTavoloSociale_, 'Ristorante']
  ];
  var esempi = [configurazioneEsempioFestaCicoria_(), configurazioneEsempioRistorante_()];

  var log = [];
  var ok = 0;
  var fail = 0;
  function esegui(nome, fn, arg) {
    try {
      fn(arg);
      log.push('OK   ' + nome);
      ok++;
    } catch (e) {
      log.push('FAIL ' + nome + ': ' + e.message);
      fail++;
    }
  }

  var layoutPrecedente = LAYOUT_ATTIVO_;
  try {
    suiteLayout.forEach(function(t) { esegui(t[0], t[1]); });
    esempi.forEach(function(cfg) {
      var l = costruisciLayout_(cfg);
      impostaLayout_(l);
      suiteComportamento.forEach(function(t) {
        if (t[2] && t[2] !== cfg.evento) return; // test specifico di un solo esempio
        esegui('[' + cfg.evento + '] ' + t[0], t[1], l);
      });
    });
  } finally {
    impostaLayout_(layoutPrecedente);
  }

  var report = log.join('\n');
  Logger.log(report);
  Logger.log('--- Risultato: ' + ok + ' ok, ' + fail + ' falliti ---');
  return { ok: ok, fail: fail, report: report };
}

/** Voce menu: alert compatto + dettagli nel log. */
function eseguiTestDaMenu() {
  var r = eseguiTestAutomatici();
  var ui = SpreadsheetApp.getUi();
  if (r.fail === 0) {
    ui.alert('Test automatici', 'Tutti superati (' + r.ok + ').\n\n' + r.report, ui.ButtonSet.OK);
  } else {
    ui.alert('Test automatici', r.fail + ' test falliti su ' + (r.ok + r.fail) + '.\n\n' + r.report, ui.ButtonSet.OK);
  }
}
