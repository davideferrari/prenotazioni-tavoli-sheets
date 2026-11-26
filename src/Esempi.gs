// ============================================================
// ESEMPI DI CONFIGURAZIONE
//
// Layout pronti da caricare dal menu Prenotazioni → Configurazione.
// Servono anche come base per i test automatici.
// ============================================================

/**
 * Festa della cicoria: 62 tavoli da 8 posti in 3 sale.
 * Vedi examples/festa-della-cicoria/ per la planimetria originale.
 */
function configurazioneEsempioFestaCicoria_() {
  var tavoli = [];
  function add(lista) { tavoli = tavoli.concat(lista); }
  function t(sala, numero, riga, colonna, extra) {
    extra = extra || {};
    return {
      sala: sala, numero: numero, riga: riga, colonna: colonna, posti: '',
      accessibile: !!extra.accessibile, collegamenti: extra.collegamenti || [], note: extra.note || ''
    };
  }

  // Sala Ballo: blocco sinistro 6x3 (1-18), corridoio in colonna 4, blocco destro 3+3+2+2+2+3 (19-33).
  add(bloccoTavoli_('Sala Ballo', 6, 3, 1, 1, 1));
  var destra = [[19, 20, 21], [22, 23, 24], [25, 26], [27, 28], [29, 30], [31, 32, 33]];
  destra.forEach(function(fila, r) {
    fila.forEach(function(num, c) { tavoli.push(t('Sala Ballo', num, r + 1, 5 + c)); });
  });

  // Sala Chiosco: tre file verticali (39-41 accessibili | 42-44 | 45-48) collegate in serpentina
  // tramite collegamenti extra; sotto, separata da un corridoio, la fila orizzontale 34-38.
  [39, 40, 41].forEach(function(num, i) {
    tavoli.push(t('Sala Chiosco', num, i + 1, 1, {
      accessibile: true,
      collegamenti: num === 41 ? [42] : [],
      note: num === 39 ? 'Vicino all\'accesso disabili' : ''
    }));
  });
  [42, 43, 44].forEach(function(num, i) {
    tavoli.push(t('Sala Chiosco', num, i + 1, 3, { collegamenti: num === 44 ? [45] : [] }));
  });
  [45, 46, 47, 48].forEach(function(num, i) { tavoli.push(t('Sala Chiosco', num, i + 1, 5)); });
  add(bloccoTavoli_('Sala Chiosco', 1, 5, 6, 1, 34));

  // Sala Esterna: 7 file x 2 tavoli (49-62).
  add(bloccoTavoli_('Sala Esterna', 7, 2, 1, 1, 49));

  return {
    evento: 'Festa della cicoria',
    postiDefault: 8,
    sale: [
      { nome: 'Sala Ballo', priorita: 1, descrizione: 'Pedana da ballo con palco; riempita per prima' },
      { nome: 'Sala Chiosco', priorita: 2, descrizione: 'Contiene i tavoli accessibili (39-41)' },
      { nome: 'Sala Esterna', priorita: 3, descrizione: 'Usata quando le altre sale sono piene' }
    ],
    tavoli: tavoli
  };
}

/**
 * Ristorante: esempio generico con capienze diverse.
 * - Sala interna: 4x4 tavoli da 4 posti, divisa da un corridoio centrale.
 * - Veranda: 2 file da 5 tavoli da 6 posti, i primi due accessibili.
 * - Tavolo sociale: un tavolo da 12 posti.
 */
function configurazioneEsempioRistorante_() {
  var tavoli = []
    .concat(bloccoTavoli_('Sala interna', 4, 2, 1, 1, 1, { posti: 4 }))
    .concat(bloccoTavoli_('Sala interna', 4, 2, 1, 4, 9, { posti: 4 }))
    .concat(bloccoTavoli_('Veranda', 1, 2, 1, 1, 17, { posti: 6, accessibile: true }))
    .concat(bloccoTavoli_('Veranda', 1, 3, 1, 3, 19, { posti: 6 }))
    .concat(bloccoTavoli_('Veranda', 1, 5, 2, 1, 22, { posti: 6 }))
    .concat(bloccoTavoli_('Tavolo sociale', 1, 1, 1, 1, 27, { posti: 12 }));
  return {
    evento: 'Ristorante',
    postiDefault: 4,
    sale: [
      { nome: 'Sala interna', priorita: 1, descrizione: 'Due blocchi 4x2 separati da un corridoio' },
      { nome: 'Veranda', priorita: 2, descrizione: 'Tavoli 17-18 accessibili' },
      { nome: 'Tavolo sociale', priorita: 3, descrizione: 'Tavolo unico da 12' }
    ],
    tavoli: tavoli
  };
}

function caricaEsempio_(cfg) {
  var ui = SpreadsheetApp.getUi();
  if (foglioConfigurazioneHaDati_()) {
    var r = ui.alert(
      'Carica esempio',
      'I fogli IMPOSTAZIONI, SALE e LAYOUT contengono già una configurazione che verrà sostituita.\n' +
        'Le prenotazioni NON vengono toccate. Continuare?',
      ui.ButtonSet.YES_NO
    );
    if (r !== ui.Button.YES) return;
  }
  scriviConfigurazioneSuFogli_(cfg);
  var layout = ricaricaLayoutDaFogli_();
  ui.alert(
    'Esempio caricato',
    testoRiepilogoLayout_(layout) +
      '\n\nPassi successivi:\n• "Inizializza sistema" per partire da zero, oppure\n• "Applica layout" per mantenere le prenotazioni esistenti.',
    ui.ButtonSet.OK
  );
}

function caricaEsempioFestaCicoria() {
  caricaEsempio_(configurazioneEsempioFestaCicoria_());
}

function caricaEsempioRistorante() {
  caricaEsempio_(configurazioneEsempioRistorante_());
}
