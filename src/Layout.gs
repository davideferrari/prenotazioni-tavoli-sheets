// ============================================================
// LAYOUT CONFIGURABILE
//
// La planimetria non è scritta nel codice: viene letta da tre fogli
// di configurazione che l'utente compila (a mano, con il generatore
// di blocchi o caricando un esempio).
//
//   IMPOSTAZIONI  Parametro | Valore
//                 - Nome evento
//                 - Posti per tavolo (default)
//
//   SALE          Sala | Priorità | Descrizione
//                 Priorità più bassa = riempita per prima.
//
//   LAYOUT        Sala | N. Tavolo | Riga | Colonna | Posti | Accessibile | Collegamenti extra | Note
//                 Una riga per tavolo. Riga/Colonna sono coordinate di una
//                 griglia propria di ogni sala: due tavoli della stessa sala
//                 in celle confinanti (sopra/sotto/destra/sinistra) sono
//                 adiacenti. Una cella vuota rappresenta un corridoio.
//                 "Collegamenti extra" aggiunge adiacenze esplicite
//                 (es. "42" oppure "42;45") per casi non a griglia.
//
// Dalla configurazione si derivano: righe del foglio TAVOLI, grafo di
// adiacenza, priorità di riempimento, capienza per tavolo e disegno
// del foglio PLANIMETRIA.
// ============================================================

var SHEET_IMPOSTAZIONI = 'IMPOSTAZIONI';
var SHEET_SALE = 'SALE';
var SHEET_LAYOUT = 'LAYOUT';

var HEADER_IMPOSTAZIONI = ['Parametro', 'Valore'];
var HEADER_SALE = ['Sala', 'Priorità', 'Descrizione'];
var HEADER_LAYOUT = ['Sala', 'N. Tavolo', 'Riga', 'Colonna', 'Posti', 'Accessibile', 'Collegamenti extra', 'Note'];

var IMPOSTAZIONE_NOME_EVENTO = 'Nome evento';
var IMPOSTAZIONE_POSTI_DEFAULT = 'Posti per tavolo (default)';

var NOME_EVENTO_DEFAULT = 'Evento';
var POSTI_DEFAULT = 8;

/** Layout attivo per l'esecuzione corrente (cache in memoria). */
var LAYOUT_ATTIVO_ = null;

// ------------------------------------------------------------
// Accesso al layout attivo
// ------------------------------------------------------------

/** Restituisce il layout attivo, leggendolo dai fogli alla prima chiamata. */
function layout_() {
  if (!LAYOUT_ATTIVO_) LAYOUT_ATTIVO_ = costruisciLayout_(leggiConfigurazioneDaFogli_());
  return LAYOUT_ATTIVO_;
}

/** Imposta esplicitamente il layout attivo (test, esempi). */
function impostaLayout_(layout) {
  LAYOUT_ATTIVO_ = layout;
}

/** Forza la rilettura dei fogli di configurazione alla prossima chiamata. */
function invalidaLayout_() {
  LAYOUT_ATTIVO_ = null;
}

/** Rilegge la configurazione dai fogli e la rende attiva. Lancia errore se non valida. */
function ricaricaLayoutDaFogli_() {
  invalidaLayout_();
  return layout_();
}

function adiacenzaTavolo_(num) {
  return layout_().adiacenza[num] || [];
}

function prioritaRiempimentoNumeroTavolo_(num) {
  var p = layout_().prioritaPerNumero[num];
  return p === undefined ? 9999 : p;
}

function capacitaTavolo_(num) {
  var t = layout_().perNumero[num];
  return t ? t.posti : layout_().postiDefault;
}

/** Capienza del tavolo più grande: oltre questa soglia un gruppo richiede sempre più tavoli. */
function maxPostiTavolo_() {
  return layout_().maxPosti;
}

function nomeEvento_() {
  return layout_().evento;
}

// ------------------------------------------------------------
// Parsing e validazione
// ------------------------------------------------------------

function siNo_(v) {
  if (v === true) return true;
  if (v === false || v == null) return false;
  return /^(si|sì|s|yes|y|true|x|1)$/i.test(String(v).trim());
}

function interoPositivo_(v) {
  if (v === '' || v == null) return null;
  var n = Number(v);
  if (!isFinite(n) || n !== Math.floor(n) || n < 1) return NaN;
  return n;
}

function parseListaNumeri_(v) {
  if (v === '' || v == null) return [];
  return String(v)
    .split(/[;,\s]+/)
    .map(function(x) { return x.trim(); })
    .filter(function(x) { return x !== ''; })
    .map(function(x) { return Number(x); });
}

/**
 * Normalizza una configurazione grezza (righe dei fogli o oggetto JS) e
 * restituisce { config, errori }.
 */
function normalizzaConfigurazione_(raw) {
  var errori = [];
  var postiDefault = interoPositivo_(raw.postiDefault);
  if (postiDefault === null) postiDefault = POSTI_DEFAULT;
  if (isNaN(postiDefault)) {
    errori.push('IMPOSTAZIONI: "' + IMPOSTAZIONE_POSTI_DEFAULT + '" deve essere un intero positivo.');
    postiDefault = POSTI_DEFAULT;
  }
  var evento = raw.evento != null && String(raw.evento).trim() !== '' ? String(raw.evento).trim() : NOME_EVENTO_DEFAULT;

  var sale = [];
  var saleIdx = {};
  (raw.sale || []).forEach(function(s, i) {
    var nome = s.nome != null ? String(s.nome).trim() : '';
    if (!nome) return;
    if (saleIdx[nome] !== undefined) {
      errori.push('SALE: la sala "' + nome + '" compare più volte.');
      return;
    }
    var pr = s.priorita === '' || s.priorita == null ? null : Number(s.priorita);
    if (pr !== null && !isFinite(pr)) {
      errori.push('SALE: priorità non numerica per "' + nome + '".');
      pr = null;
    }
    saleIdx[nome] = sale.length;
    sale.push({ nome: nome, priorita: pr, descrizione: s.descrizione ? String(s.descrizione) : '', ordine: i });
  });

  var tavoli = [];
  var numeri = {};
  var celle = {};
  (raw.tavoli || []).forEach(function(t, i) {
    var rif = 'LAYOUT riga ' + (t.rigaFoglio || i + 2);
    var sala = t.sala != null ? String(t.sala).trim() : '';
    var numero = interoPositivo_(t.numero);
    var riga = interoPositivo_(t.riga);
    var colonna = interoPositivo_(t.colonna);
    var posti = interoPositivo_(t.posti);
    if (!sala) errori.push(rif + ': manca il nome della sala.');
    if (numero === null || isNaN(numero)) errori.push(rif + ': "N. Tavolo" deve essere un intero positivo.');
    if (riga === null || isNaN(riga)) errori.push(rif + ': "Riga" deve essere un intero positivo.');
    if (colonna === null || isNaN(colonna)) errori.push(rif + ': "Colonna" deve essere un intero positivo.');
    if (posti === null) posti = postiDefault;
    if (isNaN(posti)) {
      errori.push(rif + ': "Posti" deve essere un intero positivo (o vuoto per il default).');
      posti = postiDefault;
    }
    if (!sala || !(numero >= 1) || !(riga >= 1) || !(colonna >= 1)) return;

    if (numeri[numero]) {
      errori.push(rif + ': il tavolo ' + numero + ' è già definito.');
      return;
    }
    var chiaveCella = sala + '|' + riga + '|' + colonna;
    if (celle[chiaveCella]) {
      errori.push(rif + ': la cella riga ' + riga + ', colonna ' + colonna + ' di "' + sala + '" è già occupata dal tavolo ' + celle[chiaveCella] + '.');
      return;
    }
    var coll = parseListaNumeri_(t.collegamenti);
    numeri[numero] = true;
    celle[chiaveCella] = numero;
    if (saleIdx[sala] === undefined) {
      saleIdx[sala] = sale.length;
      sale.push({ nome: sala, priorita: null, descrizione: '', ordine: 1000 + sale.length });
    }
    tavoli.push({
      sala: sala,
      numero: numero,
      riga: riga,
      colonna: colonna,
      posti: posti,
      accessibile: siNo_(t.accessibile),
      collegamenti: coll,
      note: t.note ? String(t.note) : '',
      rif: rif
    });
  });

  tavoli.forEach(function(t) {
    t.collegamenti.forEach(function(c) {
      if (!(c >= 1) || c !== Math.floor(c)) {
        errori.push(t.rif + ': collegamento extra non valido "' + c + '".');
      } else if (c === t.numero) {
        errori.push(t.rif + ': il tavolo ' + c + ' non può essere collegato a se stesso.');
      } else if (!numeri[c]) {
        errori.push(t.rif + ': collegamento extra verso il tavolo ' + c + ', che non esiste.');
      }
    });
  });

  if (tavoli.length === 0) errori.push('LAYOUT: nessun tavolo definito.');

  // Priorità mancanti: dopo quelle esplicite, nell'ordine in cui le sale compaiono.
  var maxPr = 0;
  sale.forEach(function(s) { if (s.priorita !== null && s.priorita > maxPr) maxPr = s.priorita; });
  sale.forEach(function(s) { if (s.priorita === null) s.priorita = ++maxPr; });

  return {
    config: { evento: evento, postiDefault: postiDefault, sale: sale, tavoli: tavoli },
    errori: errori
  };
}

/** Elenco errori di una configurazione (vuoto se valida). */
function validaConfigurazione_(raw) {
  return normalizzaConfigurazione_(raw).errori;
}

// ------------------------------------------------------------
// Derivazione del layout
// ------------------------------------------------------------

/**
 * Costruisce il layout operativo a partire da una configurazione.
 * Lancia un errore leggibile se la configurazione non è valida.
 */
function costruisciLayout_(raw) {
  var norm = normalizzaConfigurazione_(raw);
  if (norm.errori.length) {
    var max = 15;
    var elenco = norm.errori.slice(0, max).join('\n• ');
    if (norm.errori.length > max) elenco += '\n• … altri ' + (norm.errori.length - max) + ' problemi';
    throw new Error('Configurazione del layout non valida:\n• ' + elenco);
  }
  var cfg = norm.config;

  var sale = cfg.sale.slice().sort(function(a, b) {
    if (a.priorita !== b.priorita) return a.priorita - b.priorita;
    return a.ordine - b.ordine;
  });
  var prioritaSala = {};
  sale.forEach(function(s) { prioritaSala[s.nome] = s.priorita; });

  var tavoli = cfg.tavoli.slice().sort(function(a, b) {
    var pa = prioritaSala[a.sala];
    var pb = prioritaSala[b.sala];
    if (pa !== pb) return pa - pb;
    return a.numero - b.numero;
  });

  var perNumero = {};
  var prioritaPerNumero = {};
  var perCella = {};
  var maxPosti = 0;
  var totalePosti = 0;
  tavoli.forEach(function(t) {
    perNumero[t.numero] = t;
    prioritaPerNumero[t.numero] = prioritaSala[t.sala];
    perCella[t.sala + '|' + t.riga + '|' + t.colonna] = t.numero;
    if (t.posti > maxPosti) maxPosti = t.posti;
    totalePosti += t.posti;
  });

  var adiacenza = {};
  function arco(a, b) {
    if (!adiacenza[a]) adiacenza[a] = [];
    if (!adiacenza[b]) adiacenza[b] = [];
    if (adiacenza[a].indexOf(b) === -1) adiacenza[a].push(b);
    if (adiacenza[b].indexOf(a) === -1) adiacenza[b].push(a);
  }
  tavoli.forEach(function(t) {
    if (!adiacenza[t.numero]) adiacenza[t.numero] = [];
    var destra = perCella[t.sala + '|' + t.riga + '|' + (t.colonna + 1)];
    var sotto = perCella[t.sala + '|' + (t.riga + 1) + '|' + t.colonna];
    if (destra) arco(t.numero, destra);
    if (sotto) arco(t.numero, sotto);
    t.collegamenti.forEach(function(c) { arco(t.numero, c); });
  });
  Object.keys(adiacenza).forEach(function(k) {
    adiacenza[k].sort(function(a, b) { return a - b; });
  });

  var saleConTavoli = sale
    .map(function(s) {
      var ts = tavoli.filter(function(t) { return t.sala === s.nome; });
      var righe = 0;
      var colonne = 0;
      ts.forEach(function(t) {
        if (t.riga > righe) righe = t.riga;
        if (t.colonna > colonne) colonne = t.colonna;
      });
      return {
        nome: s.nome,
        priorita: s.priorita,
        descrizione: s.descrizione,
        tavoli: ts.map(function(t) { return t.numero; }),
        posti: ts.reduce(function(acc, t) { return acc + t.posti; }, 0),
        accessibili: ts.filter(function(t) { return t.accessibile; }).map(function(t) { return t.numero; }),
        righe: righe,
        colonne: colonne
      };
    })
    .filter(function(s) { return s.tavoli.length > 0; });

  return {
    evento: cfg.evento,
    postiDefault: cfg.postiDefault,
    sale: saleConTavoli,
    tavoli: tavoli,
    perNumero: perNumero,
    prioritaPerNumero: prioritaPerNumero,
    adiacenza: adiacenza,
    maxPosti: maxPosti,
    totalePosti: totalePosti,
    accessibili: tavoli.filter(function(t) { return t.accessibile; }).map(function(t) { return t.numero; })
  };
}

/** Righe iniziali del foglio TAVOLI: Zona, N. Tavolo, Posti Totali, Occupati, Liberi, Accessibile, Stato. */
function generaRigheTavoli_(layout) {
  layout = layout || layout_();
  return layout.tavoli.map(function(t) {
    return [t.sala, t.numero, t.posti, 0, t.posti, t.accessibile ? 'Si' : 'No', 'Libero'];
  });
}

/**
 * Tavoli singoli raggruppati in intervalli leggibili: [1,2,3,5,7,8] -> "1–3, 5, 7–8".
 */
function intervalliTavoli_(numeri) {
  var arr = numeri.slice().sort(function(a, b) { return a - b; });
  var parti = [];
  var i = 0;
  while (i < arr.length) {
    var j = i;
    while (j + 1 < arr.length && arr[j + 1] === arr[j] + 1) j++;
    parti.push(i === j ? String(arr[i]) : arr[i] + '–' + arr[j]);
    i = j + 1;
  }
  return parti.join(', ');
}

/** Descrizione sintetica di una sala: "Sala Ballo: 33 tavoli (1–33), 264 posti". */
function descrizioneSala_(s) {
  var txt = s.nome + ': ' + s.tavoli.length + (s.tavoli.length === 1 ? ' tavolo' : ' tavoli') +
    ' (' + intervalliTavoli_(s.tavoli) + '), ' + s.posti + ' posti';
  if (s.accessibili.length) txt += ', accessibili: ' + intervalliTavoli_(s.accessibili);
  return txt;
}

// ------------------------------------------------------------
// Lettura / scrittura fogli di configurazione
// ------------------------------------------------------------

function valoriFoglio_(sheet) {
  if (!sheet) return [];
  var lr = sheet.getLastRow();
  var lc = sheet.getLastColumn();
  if (lr < 2 || lc < 1) return [];
  return sheet.getRange(2, 1, lr - 1, lc).getValues();
}

function rigaVuota_(r) {
  for (var i = 0; i < r.length; i++) {
    if (r[i] !== '' && r[i] != null) return false;
  }
  return true;
}

/** Legge i tre fogli di configurazione e restituisce una configurazione grezza. */
function leggiConfigurazioneDaFogli_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var shLayout = ss.getSheetByName(SHEET_LAYOUT);
  if (!shLayout) {
    throw new Error(
      'Foglio ' + SHEET_LAYOUT + ' non trovato. Usa il menu Prenotazioni → Configurazione per creare i fogli ' +
        'di configurazione o caricare un esempio.'
    );
  }

  var impostazioni = {};
  valoriFoglio_(ss.getSheetByName(SHEET_IMPOSTAZIONI)).forEach(function(r) {
    if (r[0] !== '' && r[0] != null) impostazioni[String(r[0]).trim()] = r[1];
  });

  var sale = valoriFoglio_(ss.getSheetByName(SHEET_SALE))
    .filter(function(r) { return !rigaVuota_(r); })
    .map(function(r) { return { nome: r[0], priorita: r[1], descrizione: r[2] }; });

  var tavoli = [];
  valoriFoglio_(shLayout).forEach(function(r, i) {
    if (rigaVuota_(r)) return;
    tavoli.push({
      sala: r[0], numero: r[1], riga: r[2], colonna: r[3], posti: r[4],
      accessibile: r[5], collegamenti: r[6], note: r[7], rigaFoglio: i + 2
    });
  });

  return {
    evento: impostazioni[IMPOSTAZIONE_NOME_EVENTO],
    postiDefault: impostazioni[IMPOSTAZIONE_POSTI_DEFAULT],
    sale: sale,
    tavoli: tavoli
  };
}

function preparaFoglio_(ss, nome, header, larghezze) {
  var sh = ss.getSheetByName(nome);
  if (!sh) sh = ss.insertSheet(nome);
  sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground('#e8eaf6');
  sh.setFrozenRows(1);
  if (larghezze) {
    for (var i = 0; i < larghezze.length; i++) {
      try { sh.setColumnWidth(i + 1, larghezze[i]); } catch (e) {}
    }
  }
  return sh;
}

function applicaValidazioniLayout_(sh) {
  var n = Math.max(sh.getMaxRows() - 1, 1);
  var regolaSiNo = SpreadsheetApp.newDataValidation().requireValueInList(['Si', 'No'], true).setAllowInvalid(true).build();
  sh.getRange(2, 6, n, 1).setDataValidation(regolaSiNo);
  sh.getRange(2, 7, n, 1).setNumberFormat('@');
}

/** Scrive una configurazione completa nei tre fogli (sovrascrive il contenuto). */
function scriviConfigurazioneSuFogli_(cfg) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var shImp = preparaFoglio_(ss, SHEET_IMPOSTAZIONI, HEADER_IMPOSTAZIONI, [260, 260]);
  shImp.getRange(2, 1, Math.max(shImp.getMaxRows() - 1, 1), 2).clearContent();
  shImp.getRange(2, 1, 2, 2).setValues([
    [IMPOSTAZIONE_NOME_EVENTO, cfg.evento || NOME_EVENTO_DEFAULT],
    [IMPOSTAZIONE_POSTI_DEFAULT, cfg.postiDefault || POSTI_DEFAULT]
  ]);

  var shSale = preparaFoglio_(ss, SHEET_SALE, HEADER_SALE, [200, 90, 420]);
  shSale.getRange(2, 1, Math.max(shSale.getMaxRows() - 1, 1), HEADER_SALE.length).clearContent();
  var righeSale = (cfg.sale || []).map(function(s) { return [s.nome, s.priorita, s.descrizione || '']; });
  if (righeSale.length) shSale.getRange(2, 1, righeSale.length, HEADER_SALE.length).setValues(righeSale);

  var shLayout = preparaFoglio_(ss, SHEET_LAYOUT, HEADER_LAYOUT, [160, 90, 70, 80, 70, 100, 150, 260]);
  shLayout.getRange(2, 1, Math.max(shLayout.getMaxRows() - 1, 1), HEADER_LAYOUT.length).clearContent();
  applicaValidazioniLayout_(shLayout);
  var righeLayout = (cfg.tavoli || []).map(function(t) {
    return [
      t.sala, t.numero, t.riga, t.colonna,
      t.posti == null ? '' : t.posti,
      siNo_(t.accessibile) ? 'Si' : 'No',
      t.collegamenti && t.collegamenti.length ? (Array.isArray(t.collegamenti) ? t.collegamenti.join(';') : String(t.collegamenti)) : '',
      t.note || ''
    ];
  });
  if (righeLayout.length) shLayout.getRange(2, 1, righeLayout.length, HEADER_LAYOUT.length).setValues(righeLayout);

  invalidaLayout_();
}

function foglioConfigurazioneHaDati_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_LAYOUT);
  return !!sh && sh.getLastRow() > 1;
}

// ------------------------------------------------------------
// Voci di menu: configurazione
// ------------------------------------------------------------

/** Crea i fogli di configurazione vuoti (non tocca quelli già presenti). */
function creaFogliConfigurazione() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var creati = [];
  if (!ss.getSheetByName(SHEET_IMPOSTAZIONI)) {
    var shImp = preparaFoglio_(ss, SHEET_IMPOSTAZIONI, HEADER_IMPOSTAZIONI, [260, 260]);
    shImp.getRange(2, 1, 2, 2).setValues([
      [IMPOSTAZIONE_NOME_EVENTO, NOME_EVENTO_DEFAULT],
      [IMPOSTAZIONE_POSTI_DEFAULT, POSTI_DEFAULT]
    ]);
    creati.push(SHEET_IMPOSTAZIONI);
  }
  if (!ss.getSheetByName(SHEET_SALE)) {
    preparaFoglio_(ss, SHEET_SALE, HEADER_SALE, [200, 90, 420]);
    creati.push(SHEET_SALE);
  }
  if (!ss.getSheetByName(SHEET_LAYOUT)) {
    var shLayout = preparaFoglio_(ss, SHEET_LAYOUT, HEADER_LAYOUT, [160, 90, 70, 80, 70, 100, 150, 260]);
    applicaValidazioniLayout_(shLayout);
    creati.push(SHEET_LAYOUT);
  }
  var ui = SpreadsheetApp.getUi();
  ui.alert(
    'Fogli di configurazione',
    (creati.length ? 'Creati: ' + creati.join(', ') + '.' : 'I fogli di configurazione esistono già.') +
      '\n\nCompila SALE e LAYOUT (oppure usa "Aggiungi blocco di tavoli…"), poi esegui "Verifica configurazione" ' +
      'e infine "Inizializza sistema".',
    ui.ButtonSet.OK
  );
}

/** Controlla la configurazione e mostra un riepilogo o l'elenco dei problemi. */
function verificaConfigurazione() {
  var ui = SpreadsheetApp.getUi();
  var layout;
  try {
    layout = ricaricaLayoutDaFogli_();
  } catch (e) {
    ui.alert('Configurazione non valida', e.message, ui.ButtonSet.OK);
    return;
  }
  ui.alert('Configurazione valida', testoRiepilogoLayout_(layout), ui.ButtonSet.OK);
}

function testoRiepilogoLayout_(layout) {
  var righe = [];
  righe.push(layout.evento + ': ' + layout.tavoli.length + ' tavoli, ' + layout.totalePosti + ' posti in ' + layout.sale.length + (layout.sale.length === 1 ? ' sala.' : ' sale.'));
  righe.push('');
  righe.push('Ordine di riempimento:');
  layout.sale.forEach(function(s, i) {
    righe.push((i + 1) + '. ' + descrizioneSala_(s));
  });
  if (!layout.accessibili.length) {
    righe.push('');
    righe.push('Attenzione: nessun tavolo è segnato come accessibile; le prenotazioni con disabili verranno rifiutate.');
  }
  return righe.join('\n');
}

/**
 * Ricostruisce TAVOLI, DASHBOARD e PLANIMETRIA dal layout corrente SENZA cancellare le prenotazioni.
 * Utile dopo aver cambiato posti, accessibilità, posizioni o aggiunto tavoli.
 */
function applicaLayout() {
  var ui = SpreadsheetApp.getUi();
  var layout;
  try {
    layout = ricaricaLayoutDaFogli_();
  } catch (e) {
    ui.alert('Configurazione non valida', e.message, ui.ButtonSet.OK);
    return;
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheetPren = ss.getSheetByName(SHEET_PRENOTAZIONI);
  if (!sheetPren || !ss.getSheetByName(SHEET_TAVOLI)) {
    ui.alert('Applica layout', 'Il sistema non è ancora inizializzato: usa "Inizializza sistema".', ui.ButtonSet.OK);
    return;
  }

  var sheetTavoli = scriviFoglioTavoli_(ss, layout);
  var numPren = sheetPren.getLastRow() - 1;
  var prenotazioni = numPren > 0 ? sheetPren.getRange(2, 1, numPren, 10).getValues() : [];

  var orfane = [];
  var zoneAggiornate = 0;
  for (var i = 0; i < prenotazioni.length; i++) {
    var p = prenotazioni[i];
    if (p[8] === 'Cancellata') continue;
    var lista = parseTavoli_(p[5]);
    var mancanti = lista.filter(function(n) { return !layout.perNumero[n]; });
    if (mancanti.length) {
      orfane.push('#' + p[0] + ' ' + p[1] + ' (T.' + etichettaTavoliVisiva_(lista) + ')');
      continue;
    }
    if (lista.length && p[6] !== layout.perNumero[lista[0]].sala) {
      p[6] = layout.perNumero[lista[0]].sala;
      zoneAggiornate++;
    }
  }
  if (zoneAggiornate) sheetPren.getRange(2, 1, prenotazioni.length, 10).setValues(prenotazioni);

  var tavoli = sheetTavoli.getRange(2, 1, layout.tavoli.length, 7).getValues();
  var occ = calcolaOccupazioneMappa_(prenotazioni);
  aggiornaStatoTavoli_(sheetTavoli, tavoli, occ);
  var oltre = tavoli.filter(function(t) { return t[3] > t[2]; }).map(function(t) { return 'T.' + t[1] + ' (' + t[3] + '/' + t[2] + ')'; });

  aggiornaDashboard();
  aggiornaPlanimetria();
  creaFoglioIstruzioni_();

  var msg = 'Layout applicato: ' + layout.tavoli.length + ' tavoli, ' + layout.totalePosti + ' posti. Prenotazioni mantenute.';
  if (zoneAggiornate) msg += '\n\nAggiornata la sala di ' + zoneAggiornate + ' prenotazioni.';
  if (orfane.length) msg += '\n\nPrenotazioni su tavoli non più presenti nel layout (da spostare):\n• ' + orfane.join('\n• ');
  if (oltre.length) msg += '\n\nTavoli oltre capienza (da sistemare con "Sposta prenotazione"):\n• ' + oltre.join('\n• ');
  ui.alert('Applica layout', msg, ui.ButtonSet.OK);
}

/** Ricrea il foglio TAVOLI dal layout (stato tutto Libero; occupazione da ricalcolare). */
function scriviFoglioTavoli_(ss, layout) {
  var sheetTavoli = ss.getSheetByName(SHEET_TAVOLI);
  if (!sheetTavoli) sheetTavoli = ss.insertSheet(SHEET_TAVOLI);
  sheetTavoli.clear();
  var headers = ['Zona', 'N. Tavolo', 'Posti Totali', 'Posti Occupati', 'Posti Liberi', 'Accessibile Disabili', 'Stato'];
  sheetTavoli.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  sheetTavoli.setFrozenRows(1);
  var righe = generaRigheTavoli_(layout);
  sheetTavoli.getRange(2, 1, righe.length, righe[0].length).setValues(righe);
  applicaFormattazioneCondizionale_(sheetTavoli, righe.length);
  return sheetTavoli;
}

// ------------------------------------------------------------
// Generatore di blocchi rettangolari
// ------------------------------------------------------------

/**
 * Crea un blocco rettangolare di tavoli numerati in sequenza.
 * @param {string} sala
 * @param {number} righe
 * @param {number} colonne
 * @param {number} rigaInizio   riga della griglia della sala per il primo tavolo (1 = in alto)
 * @param {number} colonnaInizio
 * @param {number} primoNumero
 * @param {{posti?: number, accessibile?: boolean, perColonne?: boolean}} [opzioni]
 */
function bloccoTavoli_(sala, righe, colonne, rigaInizio, colonnaInizio, primoNumero, opzioni) {
  opzioni = opzioni || {};
  var out = [];
  var n = primoNumero;
  var r;
  var c;
  if (opzioni.perColonne) {
    for (c = 0; c < colonne; c++) {
      for (r = 0; r < righe; r++) out.push(tavoloBlocco_(sala, n++, rigaInizio + r, colonnaInizio + c, opzioni));
    }
  } else {
    for (r = 0; r < righe; r++) {
      for (c = 0; c < colonne; c++) out.push(tavoloBlocco_(sala, n++, rigaInizio + r, colonnaInizio + c, opzioni));
    }
  }
  return out;
}

function tavoloBlocco_(sala, numero, riga, colonna, opzioni) {
  return {
    sala: sala,
    numero: numero,
    riga: riga,
    colonna: colonna,
    posti: opzioni.posti == null ? '' : opzioni.posti,
    accessibile: !!opzioni.accessibile,
    collegamenti: [],
    note: ''
  };
}

function mostraGeneratoreBlocco() {
  var html = HtmlService.createHtmlOutput(getHtmlGeneratoreBlocco_()).setTitle('Aggiungi blocco di tavoli').setWidth(380);
  SpreadsheetApp.getUi().showSidebar(html);
}

/** Dati per precompilare il generatore. */
function getDatiGeneratoreBlocco() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss.getSheetByName(SHEET_LAYOUT)) scriviConfigurazioneSuFogli_({ evento: NOME_EVENTO_DEFAULT, postiDefault: POSTI_DEFAULT, sale: [], tavoli: [] });
  var raw = leggiConfigurazioneDaFogli_();
  var norm = normalizzaConfigurazione_(raw);
  var maxNum = 0;
  raw.tavoli.forEach(function(t) {
    var n = Number(t.numero);
    if (isFinite(n) && n > maxNum) maxNum = n;
  });
  return {
    sale: norm.config.sale.map(function(s) { return s.nome; }),
    prossimoNumero: maxNum + 1,
    postiDefault: norm.config.postiDefault
  };
}

/**
 * Aggiunge al foglio LAYOUT un blocco rettangolare di tavoli (chiamata dalla sidebar).
 * @return {string} messaggio di esito
 */
function aggiungiBloccoTavoli(p) {
  var sala = String(p.sala || '').trim();
  if (!sala) throw new Error('Indica il nome della sala.');
  var righe = interoPositivo_(p.righe);
  var colonne = interoPositivo_(p.colonne);
  var r0 = interoPositivo_(p.rigaInizio);
  var c0 = interoPositivo_(p.colonnaInizio);
  var n0 = interoPositivo_(p.primoNumero);
  var posti = interoPositivo_(p.posti);
  [righe, colonne, r0, c0, n0].forEach(function(v) {
    if (!(v >= 1)) throw new Error('Righe, colonne, posizione e primo numero devono essere interi positivi.');
  });
  if (righe * colonne > 500) throw new Error('Blocco troppo grande (max 500 tavoli per volta).');
  if (isNaN(posti)) throw new Error('Posti per tavolo non valido.');

  var nuovi = bloccoTavoli_(sala, righe, colonne, r0, c0, n0, {
    posti: posti,
    accessibile: p.accessibile === 'Si',
    perColonne: p.ordine === 'colonne'
  });

  var raw = leggiConfigurazioneDaFogli_();
  var prova = { evento: raw.evento, postiDefault: raw.postiDefault, sale: raw.sale, tavoli: raw.tavoli.concat(nuovi) };
  var errori = validaConfigurazione_(prova);
  if (errori.length) throw new Error('Blocco non aggiunto:\n• ' + errori.slice(0, 8).join('\n• '));

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var shSale = ss.getSheetByName(SHEET_SALE) || preparaFoglio_(ss, SHEET_SALE, HEADER_SALE, [200, 90, 420]);
  var esiste = raw.sale.some(function(s) { return String(s.nome).trim() === sala; });
  if (!esiste) {
    var maxPr = 0;
    raw.sale.forEach(function(s) { var v = Number(s.priorita); if (isFinite(v) && v > maxPr) maxPr = v; });
    shSale.appendRow([sala, maxPr + 1, '']);
  }

  var shLayout = ss.getSheetByName(SHEET_LAYOUT);
  var righeFoglio = nuovi.map(function(t) {
    return [t.sala, t.numero, t.riga, t.colonna, t.posti, t.accessibile ? 'Si' : 'No', '', ''];
  });
  shLayout.getRange(shLayout.getLastRow() + 1, 1, righeFoglio.length, HEADER_LAYOUT.length).setValues(righeFoglio);
  invalidaLayout_();

  return 'Aggiunti ' + nuovi.length + ' tavoli (' + intervalliTavoli_(nuovi.map(function(t) { return t.numero; })) + ') in "' + sala + '".' +
    (esiste ? '' : ' Sala creata nel foglio SALE.') +
    ' Quando il layout è completo usa "Inizializza sistema" oppure "Applica layout".';
}

function getHtmlGeneratoreBlocco_() {
  return (
    '<!DOCTYPE html><html><head><base target="_top"><meta charset="utf-8"><style>'
    + 'body { font-family: Roboto, Arial, sans-serif; padding: 14px; margin: 0; font-size: 13px; color: #202124; }'
    + 'p.meta { color: #5f6368; margin: 0 0 10px; line-height: 1.45; }'
    + 'label { display: block; margin-top: 10px; font-weight: 500; }'
    + 'input, select { width: 100%; padding: 7px; margin-top: 3px; font-size: 13px; border: 1px solid #dadce0; border-radius: 4px; box-sizing: border-box; }'
    + '.due { display: flex; gap: 8px; } .due > div { flex: 1; }'
    + '#anteprima { font-family: Consolas, monospace; font-size: 11px; background: #f8f9fa; border: 1px solid #e0e0e0; border-radius: 4px; padding: 8px; margin-top: 12px; white-space: pre; overflow-x: auto; }'
    + 'button { width: 100%; margin-top: 14px; padding: 10px; font-size: 14px; color: #fff; background: #1a73e8; border: none; border-radius: 4px; cursor: pointer; }'
    + 'button:disabled { background: #9aa0a6; cursor: wait; }'
    + '#esito { margin-top: 12px; padding: 10px; border-radius: 4px; display: none; white-space: pre-wrap; line-height: 1.4; }'
    + '.ok { background: #e6f4ea; color: #137333; } .ko { background: #fce8e6; color: #a50e0e; }'
    + '</style></head><body>'
    + '<p class="meta">Aggiunge al foglio <b>LAYOUT</b> una griglia di tavoli numerati in sequenza. Tavoli in celle confinanti sono adiacenti; lascia una riga o colonna libera per rappresentare un corridoio.</p>'
    + '<label>Sala</label><input id="sala" list="saleList" placeholder="Es. Sala principale"><datalist id="saleList"></datalist>'
    + '<div class="due"><div><label>Righe</label><input id="righe" type="number" min="1" value="3"></div>'
    + '<div><label>Colonne</label><input id="colonne" type="number" min="1" value="4"></div></div>'
    + '<div class="due"><div><label>Riga iniziale</label><input id="rigaInizio" type="number" min="1" value="1"></div>'
    + '<div><label>Colonna iniziale</label><input id="colonnaInizio" type="number" min="1" value="1"></div></div>'
    + '<div class="due"><div><label>Primo numero</label><input id="primoNumero" type="number" min="1" value="1"></div>'
    + '<div><label>Posti per tavolo</label><input id="posti" type="number" min="1" placeholder="default"></div></div>'
    + '<div class="due"><div><label>Accessibili</label><select id="accessibile"><option value="No">No</option><option value="Si">Sì, tutti</option></select></div>'
    + '<div><label>Numerazione</label><select id="ordine"><option value="righe">Per righe</option><option value="colonne">Per colonne</option></select></div></div>'
    + '<div id="anteprima"></div>'
    + '<button id="btn" onclick="aggiungi()">Aggiungi al layout</button>'
    + '<div id="esito"></div>'
    + '<script>'
    + 'var campi = ["righe","colonne","rigaInizio","colonnaInizio","primoNumero","ordine"];'
    + 'function v(id) { return document.getElementById(id).value; }'
    + 'function anteprima() {'
    + '  var R = parseInt(v("righe"),10)||0, C = parseInt(v("colonne"),10)||0, n0 = parseInt(v("primoNumero"),10)||1;'
    + '  var r0 = parseInt(v("rigaInizio"),10)||1, c0 = parseInt(v("colonnaInizio"),10)||1;'
    + '  if (R<1||C<1||R*C>200) { document.getElementById("anteprima").textContent = "Anteprima non disponibile"; return; }'
    + '  var w = String(n0+R*C).length + 1, out = "Celle da riga " + r0 + ", colonna " + c0 + "\\n\\n";'
    + '  for (var r=0;r<R;r++) { var line=""; for (var c=0;c<C;c++) { var n = v("ordine")==="colonne" ? n0 + c*R + r : n0 + r*C + c; var s=String(n); while (s.length<w) s=" "+s; line += s + " "; } out += line + "\\n"; }'
    + '  document.getElementById("anteprima").textContent = out;'
    + '}'
    + 'campi.forEach(function(id){ document.getElementById(id).addEventListener("input", anteprima); document.getElementById(id).addEventListener("change", anteprima); });'
    + 'function esito(msg, ok) { var d = document.getElementById("esito"); d.textContent = msg; d.className = ok ? "ok" : "ko"; d.style.display = "block"; }'
    + 'function carica() {'
    + '  google.script.run.withSuccessHandler(function(d) {'
    + '    var dl = document.getElementById("saleList"); dl.innerHTML = "";'
    + '    d.sale.forEach(function(s){ var o = document.createElement("option"); o.value = s; dl.appendChild(o); });'
    + '    document.getElementById("primoNumero").value = d.prossimoNumero;'
    + '    document.getElementById("posti").placeholder = "default (" + d.postiDefault + ")";'
    + '    anteprima();'
    + '  }).withFailureHandler(function(e){ esito(e.message, false); }).getDatiGeneratoreBlocco();'
    + '}'
    + 'function aggiungi() {'
    + '  var b = document.getElementById("btn"); b.disabled = true;'
    + '  var p = {}; ["sala","righe","colonne","rigaInizio","colonnaInizio","primoNumero","posti","accessibile","ordine"].forEach(function(id){ p[id] = v(id); });'
    + '  google.script.run.withSuccessHandler(function(msg){ b.disabled = false; esito(msg, true); carica(); })'
    + '    .withFailureHandler(function(e){ b.disabled = false; esito(e.message, false); }).aggiungiBloccoTavoli(p);'
    + '}'
    + 'carica();'
    + '</script></body></html>'
  );
}
