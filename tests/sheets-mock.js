'use strict';
/**
 * Mock minimale di SpreadsheetApp / HtmlService / PropertiesService per eseguire
 * in Node i flussi che leggono e scrivono i fogli. Implementa solo ciò che il
 * progetto usa; i metodi di sola formattazione sono no-op concatenabili.
 */

function colToNum(letters) {
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}

function parseA1(a1) {
  const m = /^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(a1);
  if (!m) throw new Error('A1 non supportato nel mock: ' + a1);
  const r1 = Number(m[2]);
  const c1 = colToNum(m[1]);
  const r2 = m[3] ? Number(m[4]) : r1;
  const c2 = m[3] ? colToNum(m[3]) : c1;
  return [r1, c1, r2 - r1 + 1, c2 - c1 + 1];
}

class Range {
  constructor(sheet, row, col, nr, nc) {
    if (row < 1 || col < 1 || nr < 1 || nc < 1) throw new Error(`Range non valido ${row},${col},${nr},${nc}`);
    if (row + nr - 1 > sheet.maxRows || col + nc - 1 > sheet.maxCols) {
      throw new Error(`Range fuori dai limiti del foglio ${sheet.name}: ${row},${col},${nr},${nc} (max ${sheet.maxRows}x${sheet.maxCols})`);
    }
    Object.assign(this, { sheet, row, col, nr, nc });
  }
  getValues() {
    const out = [];
    for (let r = 0; r < this.nr; r++) {
      const line = [];
      for (let c = 0; c < this.nc; c++) line.push(this.sheet.get(this.row + r, this.col + c));
      out.push(line);
    }
    return out;
  }
  getValue() { return this.sheet.get(this.row, this.col); }
  setValues(v) {
    if (v.length !== this.nr || v.some((l) => l.length !== this.nc)) {
      throw new Error(`setValues: dimensioni ${v.length}x${v[0] && v[0].length} diverse dal range ${this.nr}x${this.nc}`);
    }
    v.forEach((l, r) => l.forEach((x, c) => this.sheet.set(this.row + r, this.col + c, x)));
    return this;
  }
  setValue(x) { this.sheet.set(this.row, this.col, x); return this; }
  clearContent() {
    for (let r = 0; r < this.nr; r++) for (let c = 0; c < this.nc; c++) this.sheet.set(this.row + r, this.col + c, '');
    return this;
  }
  merge() {
    const key = `${this.row},${this.col},${this.nr},${this.nc}`;
    for (const m of this.sheet.merges) {
      const overlap = !(m.row + m.nr - 1 < this.row || this.row + this.nr - 1 < m.row ||
        m.col + m.nc - 1 < this.col || this.col + this.nc - 1 < m.col);
      if (overlap) throw new Error('merge sovrapposto a un merge esistente: ' + key);
    }
    this.sheet.merges.push({ row: this.row, col: this.col, nr: this.nr, nc: this.nc });
    return this;
  }
  breakApart() { this.sheet.merges = []; return this; }
}
const chainable = ['setFontWeight', 'setFontSize', 'setFontColor', 'setBackground', 'setWrap', 'setVerticalAlignment',
  'setHorizontalAlignment', 'setBorder', 'setNumberFormat', 'setDataValidation'];
chainable.forEach((m) => { Range.prototype[m] = function() { return this; }; });

class Sheet {
  constructor(name) {
    this.name = name;
    this.cells = new Map();
    this.maxRows = 1000;
    this.maxCols = 26;
    this.merges = [];
  }
  get(r, c) { const v = this.cells.get(r + ',' + c); return v === undefined ? '' : v; }
  set(r, c, v) {
    if (v === '' || v == null) this.cells.delete(r + ',' + c);
    else this.cells.set(r + ',' + c, v);
  }
  getName() { return this.name; }
  getRange(a, b, c, d) {
    if (typeof a === 'string') return new Range(this, ...parseA1(a));
    return new Range(this, a, b, c || 1, d || 1);
  }
  getDataRange() { return new Range(this, 1, 1, Math.max(this.getLastRow(), 1), Math.max(this.getLastColumn(), 1)); }
  getLastRow() { let m = 0; for (const k of this.cells.keys()) m = Math.max(m, Number(k.split(',')[0])); return m; }
  getLastColumn() { let m = 0; for (const k of this.cells.keys()) m = Math.max(m, Number(k.split(',')[1])); return m; }
  getMaxRows() { return this.maxRows; }
  getMaxColumns() { return this.maxCols; }
  insertColumnsAfter(_after, n) { this.maxCols += n; }
  insertRowsAfter(_after, n) { this.maxRows += n; }
  clear() { this.cells.clear(); return this; }
  appendRow(values) { const r = this.getLastRow() + 1; values.forEach((v, i) => this.set(r, i + 1, v)); return this; }
  toRows() { return this.getDataRange().getValues(); }
}
['setFrozenRows', 'setColumnWidth', 'setColumnWidths', 'setRowHeight', 'setRowHeights', 'setConditionalFormatRules']
  .forEach((m) => { Sheet.prototype[m] = function() { return this; }; });

function builder() {
  const b = new Proxy({}, { get: (_t, prop) => (prop === 'build' ? () => ({}) : () => b) });
  return b;
}

function createGoogleMocks() {
  const sheets = [];
  const alerts = [];
  const spreadsheet = {
    getSheetByName: (n) => sheets.find((s) => s.name === n) || null,
    insertSheet: (n) => { if (spreadsheet.getSheetByName(n)) throw new Error('foglio già esistente ' + n); const s = new Sheet(n); sheets.push(s); return s; },
    setActiveSheet: () => {},
    toast: () => {}
  };
  const menu = () => { const m = { addItem: () => m, addSeparator: () => m, addSubMenu: () => m, addToUi: () => m }; return m; };
  const ui = {
    ButtonSet: { OK: 'OK', YES_NO: 'YES_NO' },
    Button: { YES: 'YES', NO: 'NO' },
    alert: (title, msg) => { alerts.push({ title, msg: msg || '' }); return 'YES'; },
    createMenu: menu,
    showSidebar: () => {},
    showModalDialog: () => {}
  };
  const props = {};
  const html = () => { const h = { setWidth: () => h, setHeight: () => h, setTitle: () => h }; return h; };
  return {
    sheets,
    alerts,
    globals: {
      SpreadsheetApp: {
        getActiveSpreadsheet: () => spreadsheet,
        getActive: () => spreadsheet,
        getUi: () => ui,
        flush: () => {},
        newConditionalFormatRule: builder,
        newDataValidation: builder,
        BorderStyle: { SOLID: 'SOLID' }
      },
      HtmlService: { createHtmlOutput: html },
      PropertiesService: {
        getDocumentProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } })
      }
    }
  };
}

module.exports = { createGoogleMocks };
