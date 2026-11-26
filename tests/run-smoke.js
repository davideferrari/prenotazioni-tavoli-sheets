#!/usr/bin/env node
/**
 * Smoke test end-to-end sui fogli (con un Google Sheets simulato in memoria):
 * carica un esempio, inizializza, prenota, modifica, cancella, applica un layout
 * modificato e usa il generatore di blocchi.
 *
 *   node tests/run-smoke.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const { createGoogleMocks } = require('./sheets-mock');

function nuovoAmbiente() {
  const mocks = createGoogleMocks();
  const srcDir = path.join(__dirname, '..', 'src');
  const code = fs.readdirSync(srcDir).filter((f) => f.endsWith('.gs')).sort()
    .map((f) => fs.readFileSync(path.join(srcDir, f), 'utf8')).join('\n');
  const context = Object.assign({
    console,
    Logger: { log: () => {} },
    Session: { getScriptTimeZone: () => 'Europe/Rome' },
    Utilities: { formatDate: (d) => String(d), getUuid: () => require('crypto').randomUUID() }
  }, mocks.globals);
  vm.createContext(context);
  vm.runInContext(code, context);
  const run = (expr) => vm.runInContext(expr, context);
  const sheet = (name) => mocks.sheets.find((s) => s.name === name);
  return { run, sheet, mocks };
}

const casi = [];
function caso(nome, fn) { casi.push([nome, fn]); }

caso('Senza configurazione: inizializza mostra un errore chiaro', () => {
  const { run, mocks } = nuovoAmbiente();
  run('inizializzaSistema()');
  assert.match(mocks.alerts.pop().msg, /LAYOUT non trovato/);
  assert.throws(() => run('aggiungiPrenotazione("A","1",2,"No","")'), /non inizializzato|LAYOUT/);
});

caso('Esempio Festa: inizializza, prenota, modifica, cancella', () => {
  const { run, sheet, mocks } = nuovoAmbiente();
  run('caricaEsempioFestaCicoria()');
  run('inizializzaSistemaEsegue()');
  assert.match(mocks.alerts.pop().msg, /62 tavoli, 496 posti/);
  assert.strictEqual(sheet('TAVOLI').getLastRow(), 63);

  const msg = run('aggiungiPrenotazione("Rossi","333",4,"No","")');
  assert.match(msg, /Prenotazione #1 confermata! Tavolo 1 \(Sala Ballo\)/);
  const grande = run('aggiungiPrenotazione("Bianchi","334",12,"No","")');
  assert.match(grande, /Tavoli .*\(Sala Ballo\)/);
  const dis = run('aggiungiPrenotazione("Verdi","335",2,"Si","")');
  assert.match(dis, /Tavolo 39 \(Sala Chiosco\)/);
  run('modificaPrenotazione(1, 6, "No", "nota")');
  run('cancellaPrenotazione(2)');

  const tav = sheet('TAVOLI').toRows();
  const rossi = sheet('PRENOTAZIONI').toRows().find((r) => r[1] === 'Rossi');
  assert.deepStrictEqual([rossi[3], rossi[9]], [6, 'nota']);
  const tRossi = tav.find((r) => r[1] === Number(rossi[5]));
  assert.deepStrictEqual([tRossi[3], tRossi[6]], [6, 'Parziale']);
  const occupati = tav.slice(1).reduce((s, r) => s + r[3], 0);
  assert.strictEqual(occupati, 8, 'dopo la cancellazione restano solo Rossi (6) e Verdi (2)');
  const plan = sheet('PLANIMETRIA');
  assert.match(String(plan.get(1, 1)), /FESTA DELLA CICORIA/);
  assert.ok(plan.merges.length === 62, 'un riquadro per tavolo');
  const dash = sheet('DASHBOARD').toRows().map((r) => r.join('|')).join('\n');
  assert.match(dash, /DETTAGLIO PER SALA/);
  assert.match(dash, /Sala Chiosco\|118 \/ 120/);
  const istr = sheet('ISTRUZIONI').toRows().map((r) => r[0]).join('\n');
  assert.match(istr, /Tavoli accessibili: 39–41/);
  assert.match(istr, /Sala Ballo > Sala Chiosco > Sala Esterna/);
});

caso('Applica layout mantiene le prenotazioni e segnala quelle orfane', () => {
  const { run, sheet, mocks } = nuovoAmbiente();
  run('caricaEsempioRistorante()');
  run('inizializzaSistemaEsegue()');
  run('aggiungiPrenotazione("A","1",3,"No","")');     // tavolo 1
  run('aggiungiPrenotazione("B","2",12,"No","")');    // tavolo sociale 27
  // Rimuove il tavolo sociale e porta il tavolo 1 a 2 posti
  const lay = sheet('LAYOUT');
  const rows = lay.toRows();
  const idx27 = rows.findIndex((r) => r[1] === 27);
  rows.splice(idx27, 1);
  const idx1 = rows.findIndex((r) => r[1] === 1);
  rows[idx1][4] = 2;
  lay.getRange(2, 1, lay.getLastRow() - 1, 8).clearContent();
  lay.getRange(2, 1, rows.length - 1, 8).setValues(rows.slice(1));
  run('applicaLayout()');
  const a = mocks.alerts.pop().msg;
  assert.match(a, /Prenotazioni mantenute/);
  assert.match(a, /#2 B \(T\.27\)/);
  assert.match(a, /T\.1 \(3\/2\)/);
  assert.strictEqual(sheet('PRENOTAZIONI').getLastRow(), 3, 'prenotazioni non cancellate');
});

caso('Generatore di blocchi: crea la sala e rifiuta sovrapposizioni', () => {
  const { run, sheet } = nuovoAmbiente();
  run('creaFogliConfigurazione()');
  const dati = run('getDatiGeneratoreBlocco()');
  assert.strictEqual(dati.prossimoNumero, 1);
  const msg = run('aggiungiBloccoTavoli({sala:"Giardino", righe:2, colonne:3, rigaInizio:1, colonnaInizio:1, primoNumero:1, posti:"", accessibile:"No", ordine:"righe"})');
  assert.match(msg, /Aggiunti 6 tavoli \(1–6\)/);
  assert.match(msg, /Sala creata/);
  assert.throws(
    () => run('aggiungiBloccoTavoli({sala:"Giardino", righe:1, colonne:1, rigaInizio:2, colonnaInizio:3, primoNumero:7, posti:"", accessibile:"No", ordine:"righe"})'),
    /già occupata/
  );
  run('aggiungiBloccoTavoli({sala:"Portico", righe:1, colonne:2, rigaInizio:1, colonnaInizio:1, primoNumero:7, posti:6, accessibile:"Si", ordine:"righe"})');
  assert.deepStrictEqual(sheet('SALE').toRows().slice(1).map((r) => [r[0], r[1]]), [['Giardino', 1], ['Portico', 2]]);
  const l = run('ricaricaLayoutDaFogli_()');
  assert.strictEqual(l.tavoli.length, 8);
  assert.strictEqual(l.totalePosti, 6 * 8 + 2 * 6);
  assert.deepStrictEqual(Array.from(l.accessibili), [7, 8]);
});

caso('Layout largo: la planimetria aggiunge colonne al foglio', () => {
  const { run, sheet } = nuovoAmbiente();
  run('scriviConfigurazioneSuFogli_({evento:"Sagra", postiDefault:10, sale:[{nome:"Tendone", priorita:1}], tavoli: bloccoTavoli_("Tendone", 2, 20, 1, 1, 1)})');
  run('inizializzaSistemaEsegue()');
  assert.ok(sheet('PLANIMETRIA').getMaxColumns() >= 40);
  run('aggiornaPlanimetria()'); // ridisegno: i merge precedenti vanno sciolti
});

caso('Menu, form e test guidato si costruiscono senza errori', () => {
  const { run, mocks } = nuovoAmbiente();
  run('onOpen()');
  run('caricaEsempioRistorante()');
  run('verificaConfigurazione()');
  assert.match(mocks.alerts.pop().msg, /Ristorante: 27 tavoli, 136 posti in 3 sale/);
  run('inizializzaSistema()');
  run('inizializzaSistemaEsegue()');
  ['mostraFormPrenotazione', 'mostraFormModifica', 'mostraFormRicerca', 'mostraFormCancellazione',
    'mostraFormSpostamento', 'mostraTestGuidatoPlanimetria', 'mostraGeneratoreBlocco'].forEach((f) => run(f + '()'));
  // Il JavaScript lato client generato dalle sidebar deve essere sintatticamente valido
  ['getHtmlPrenotazione_()', 'getHtmlModifica_()', 'getHtmlRicerca_()', 'getHtmlCancellazione_()', 'getHtmlSpostamento_()',
    'getHtmlTestGuidato_()', 'getHtmlGeneratoreBlocco_()', 'getHtmlModaleInizializzaSistema_(layout_())',
    'getHtmlModaleCancellazione_(1)'].forEach((expr) => {
    const html = run(expr);
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    assert.ok(scripts.length > 0, expr + ': nessuno script');
    scripts.forEach((js) => new vm.Script(js, { filename: expr }));
  });
  const scenari = run('getElencoScenariGuidato()');
  scenari.forEach((s) => assert.ok(run(`getTestGuidatoPassiPerClient(${JSON.stringify(s.id)})`).length > 0));
  const r = run('testGuidatoEseguiPasso(1, { scenarioId: "inserimenti_modifiche", ids: [] })');
  assert.match(r.messaggio, /Sala interna/);
  const fin = run('testGuidatoEseguiAzioneFinale("add9plus", { ids: [] })');
  assert.match(fin.messaggioEtichetta, /oltre 12/);
  assert.ok(run('verificaDisponibilita(4, "No")').esito === 'diretto');
  run('ottimizzaTavoli()');
  run('eseguiTestDaMenu()');
  assert.match(mocks.alerts.pop().msg, /Tutti superati/);
});

let falliti = 0;
for (const [nome, fn] of casi) {
  try {
    fn();
    console.log('OK   ' + nome);
  } catch (e) {
    falliti++;
    console.log('FAIL ' + nome + '\n     ' + (e.stack || e.message).split('\n').slice(0, 4).join('\n     '));
  }
}
console.log(`--- Smoke test: ${casi.length - falliti} ok, ${falliti} falliti ---`);
process.exit(falliti ? 1 : 0);
