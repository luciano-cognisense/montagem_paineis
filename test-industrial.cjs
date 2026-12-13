const assert = require('node:assert/strict'),
  M = require('./dist/model.js'),
  P = require('./dist/physical-model.js');
assert.equal(M.required.length, 19);
const counts = {};
for (const [a, b] of M.required) for (const id of [a, b]) counts[id] = (counts[id] || 0) + 1;
assert.ok(
  Object.values(counts).every(n => n === 1),
  'one conductor per connection',
);
assert.equal(counts.P, 1);
assert.equal(counts.N, 1);
assert.equal(M.connectionType('X1_0'), 'screw');
assert.equal(M.connectionType('A1'), 'screw');
assert.equal(M.solve(M.required, { power: true, start: true }).k, true);
assert.equal(
  M.solve(
    M.required.filter(w => w[0] !== 'P'),
    { power: true, start: true },
  ).k,
  false,
);
assert.equal(M.solve([...M.required, ['X1_5', 'X2_5']], { power: true }).short, true);
for (const id of M.blocks) {
  let state = {};
  for (const action of [
    { kind: 'place', item: 'body', target: 'mount' },
    { kind: 'press', target: 'latch' },
    { kind: 'pull' },
    { kind: 'place', item: 'label:' + id, target: 'label' },
  ]) {
    const r = P.mount(id, state, { ...action, tool: 'hand' });
    assert.ok(r.ok);
    state = r.state;
  }
  assert.ok(P.mountComplete(id, state));
}
let state = {
  cut: true,
  stripA: true,
  stripB: true,
  terminalA: true,
  terminalB: true,
  crimpA: true,
  crimpB: true,
  labelA: 'C01',
  labelB: 'C01',
};
assert.equal(
  P.wire(
    state,
    { kind: 'insert', end: 'B', tool: 'hand' },
    { code: 'C01', requireRoute: true, connection: 'screw' },
  ).ok,
  false,
);
state = P.wire(state, { kind: 'route', tool: 'hand' }, { code: 'C01', requireRoute: true }).state;
state = P.wire(
  state,
  { kind: 'insert', end: 'B', tool: 'hand' },
  { code: 'C01', requireRoute: true, connection: 'screw' },
).state;
assert.ok(!state.clampB);
state = P.wire(state, { kind: 'clamp', end: 'B', tool: 'driver' }, { code: 'C01', requireRoute: true }).state;
assert.equal(state.clampB, true);
state = P.wire(
  state,
  { kind: 'insert', end: 'A', tool: 'hand' },
  { code: 'C01', requireRoute: true, connection: 'screw' },
).state;
assert.equal(P.wireComplete(state), false);
state = P.wire(state, { kind: 'clamp', end: 'A', tool: 'driver' }, { code: 'C01', requireRoute: true }).state;
assert.equal(P.wireComplete(state), true);
console.log(
  'Distribuição industrial: 19 circuitos físicos, um condutor por ponto, blocos isolados, fixação DIN, canaleta obrigatória e conexões por parafuso verificadas.',
);
