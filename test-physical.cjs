const assert = require('node:assert/strict'),
  P = require('./dist/physical-model.js');
const apply = (id, s, a, options) => {
  const r = P.mount(id, s, { tool: 'hand', ...a }, options);
  assert.equal(r.ok, true, r.message);
  return r.state;
};
assert.equal(
  P.mount('FT1', {}, { kind: 'place', item: 'body', target: 'mount', tool: 'hand' }, { hostReady: false }).ok,
  false,
);
assert.equal(
  P.mount('KM1', {}, { kind: 'place', item: 'body', target: 'mount', tool: 'hand' }, { power: true }).ok,
  false,
);
let s = apply('KM1', {}, { kind: 'place', item: 'body', target: 'mount' });
assert.equal(P.mount('KM1', s, { kind: 'pull', tool: 'hand' }).ok, false);
s = apply('KM1', s, { kind: 'press', target: 'latch' });
s = apply('KM1', s, { kind: 'pull' });
s = apply('KM1', s, { kind: 'place', item: 'label:KM1', target: 'label' });
assert(P.mountComplete('KM1', s));
let b = apply('S0', {}, { kind: 'place', item: 'body', target: 'mount' });
b = apply('S0', b, { kind: 'place', item: 'flange', target: 'flange' });
assert.equal(P.mount('S0', b, { kind: 'place', item: 'NF', target: 'block', tool: 'hand' }).ok, false);
assert.equal(P.mount('S0', b, { kind: 'turn', index: 0, tool: 'cutter' }).ok, false);
for (let i = 0; i < 2; i++) b = apply('S0', b, { kind: 'turn', index: i, tool: 'driver' });
b = apply('S0', b, { kind: 'place', item: 'NA', target: 'block' });
b = apply('S0', b, { kind: 'press', target: 'block' });
b = apply('S0', b, { kind: 'pull' });
b = apply('S0', b, { kind: 'place', item: 'label:S0', target: 'label' });
assert(!P.mountComplete('S0', b));
b = apply('S0', b, { kind: 'removeBlock' });
b = apply('S0', b, { kind: 'place', item: 'NF', target: 'block' });
b = apply('S0', b, { kind: 'press', target: 'block' });
b = apply('S0', b, { kind: 'pull' });
assert(P.mountComplete('S0', b));
let w = {};
const wire = a => {
  const r = P.wire(w, a, { code: 'C08' });
  assert(r.ok, r.message);
  w = r.state;
};
assert(!P.wire(w, { kind: 'strip', end: 'A', tool: 'stripper' }).ok);
assert(!P.wire(w, { kind: 'cut', tool: 'driver' }).ok);
wire({ kind: 'cut', tool: 'cutter' });
for (const end of ['A', 'B']) {
  assert(!P.wire(w, { kind: 'insert', end, tool: 'hand' }).ok);
  wire({ kind: 'strip', end, tool: 'stripper' });
  wire({ kind: 'terminal', end, tool: 'hand' });
  wire({ kind: 'crimp', end, tool: 'crimper' });
  assert(!P.wire(w, { kind: 'insert', end, tool: 'hand' }, { code: 'C08' }).ok);
  wire({ kind: 'label', end, tool: 'hand', code: 'C08' });
  wire({ kind: 'insert', end, tool: 'hand' });
  wire({ kind: 'clamp', end, tool: 'driver' });
  if (end === 'A') assert(!P.wireComplete(w));
}
assert(P.wireComplete(w));
assert(!P.wire(w, { kind: 'clamp', end: 'A', tool: 'driver' }, { power: true }).ok);
console.log(
  'Manipulação física verificada: dependências, encaixes, fixação, ferramenta, retenção, contato e duas pontas do condutor.',
);
