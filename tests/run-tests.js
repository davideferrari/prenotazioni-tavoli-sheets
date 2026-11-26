#!/usr/bin/env node
/**
 * Esegue la suite di test di Tests.gs fuori da Google Apps Script.
 *
 * Carica tutti i file .gs di src/ in un unico contesto V8 (come fa Apps Script),
 * con stub minimi dei servizi Google usati dalla logica in memoria.
 *
 *   node tests/run-tests.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const srcDir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(srcDir).filter((f) => f.endsWith('.gs')).sort();
const code = files.map((f) => `// ---- ${f} ----\n` + fs.readFileSync(path.join(srcDir, f), 'utf8')).join('\n');

const context = {
  console,
  Logger: { log: (msg) => console.log(msg) },
  Session: { getScriptTimeZone: () => 'Europe/Rome' },
  Utilities: {
    formatDate: (d) => (d instanceof Date ? d.toISOString() : String(d)),
    getUuid: () => require('crypto').randomUUID()
  }
};
vm.createContext(context);
vm.runInContext(code, context, { filename: 'src/*.gs' });

const start = Date.now();
const result = vm.runInContext('eseguiTestAutomatici()', context);
console.log(`(${files.length} file caricati, ${((Date.now() - start) / 1000).toFixed(1)} s)`);
process.exit(result.fail === 0 ? 0 : 1);
