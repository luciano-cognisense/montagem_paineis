const assert = require('assert');
const M = require('./dist/model.js');
const PR = require('./dist/progress.js');

const parts = {
  KM1: 'Contator',
  FT1: 'Relé',
  S0: 'Parada',
  S1: 'Partida',
  X1: 'X1',
  X2: 'X2',
  X3: 'X3',
  X4: 'X4',
};
const names = { P: '+24 V', X1_0: 'X1:0' };
const ctx = { parts, names, required: M.required, inspect: M.inspect };
const base = { step: 0, installed: [], wires: [], tests: [], power: false, covers: false, pending: null };

let d = PR.describe(base, ctx);
assert.strictEqual(d.number, 1);
assert.strictEqual(d.label, '0/8 componentes');
assert.ok(d.sub.startsWith('1.1 · Montar KM1'));

d = PR.describe({ ...base, installed: ['KM1', 'FT1'] }, ctx);
assert.ok(d.sub.startsWith('1.3 · Montar S0'));
assert.strictEqual(d.fraction, 0.25);

d = PR.describe({ ...base, installed: Object.keys(parts) }, ctx);
assert.ok(d.sub.includes('Verificar etapa'));

d = PR.describe({ ...base, step: 1, wires: [M.required[0]] }, ctx);
assert.strictEqual(d.label, '1/' + M.required.length + ' ligações');
assert.ok(d.sub.startsWith('2.2 · Ligar'));

d = PR.describe({ ...base, step: 1, wires: M.required.slice() }, ctx);
assert.ok(d.sub.includes('tampas'));
d = PR.describe({ ...base, step: 1, wires: M.required.slice(), covers: true }, ctx);
assert.ok(d.sub.includes('Verificar etapa'));

d = PR.describe({ ...base, step: 1, pending: { code: 'C03', a: 'P', b: 'X1_0' } }, ctx);
assert.ok(d.sub.includes('C03') && d.sub.includes('+24 V'));

d = PR.describe({ ...base, step: 2, tests: ['partida'] }, ctx);
assert.ok(d.sub.startsWith('3.2'));
d = PR.describe({ ...base, step: 2, tests: PR.TESTS.map(t => t[0]), power: true }, ctx);
assert.ok(d.sub.includes('Desligue'));

assert.strictEqual(PR.formatDuration(65000), '01:05');
assert.strictEqual(PR.formatDuration(3725000), '1:02:05');
console.log('progress ok');
