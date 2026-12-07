const { readFileSync } = require('node:fs'),
  assert = require('node:assert/strict');
(async () => {
  const { cableGuide, testGuide } = await import(
    'data:text/javascript;base64,' + Buffer.from(readFileSync('dist/guidance.js')).toString('base64')
  );
  const P = require('./dist/physical-model.js'),
    M = require('./dist/model.js');
  const names = { P: '+24 V', STOP1: 'S0:1' };
  let s = { step: 1, color: '#e87945', tool: 'hand', held: null, selected: null, wires: [], tests: [] };
  const guide = () => cableGuide(s, names, M.required);
  assert.equal(guide().tab, 'wires');
  s.tool = 'wire';
  assert.equal(guide().action.id, 'P');
  s.selected = 'P';
  assert.equal(guide().action.id, 'X1_0');
  s.pending = { a: 'P', b: 'STOP1', code: 'C01', state: {} };
  s.tool = 'hand';
  assert.equal(guide().action.kind, 'trace');
  s.pending.state = P.wire({}, { kind: 'trace', tool: 'hand', complete: true }, { code: 'C01' }).state;
  assert.equal(guide().item, 'cutter');
  const act = (kind, end, tool, extra = {}) => {
    s.tool = tool;
    const r = P.wire(s.pending.state, { kind, end, tool, ...extra }, { code: 'C01' });
    assert.ok(r.ok, r.message);
    s.pending.state = r.state;
  };
  act('cut', null, 'cutter');
  for (const e of ['A', 'B']) {
    assert.equal(guide().action.end, e);
    act('strip', e, 'stripper');
  }
  for (const e of ['A', 'B']) {
    assert.equal(guide().item, 'ferrule');
    act('terminal', e, 'hand');
  }
  for (const e of ['A', 'B']) {
    assert.equal(guide().action.end, e);
    act('crimp', e, 'crimper');
  }
  for (const e of ['A', 'B']) {
    assert.equal(guide().item, 'label:C01');
    act('label', e, 'hand', { code: 'C01' });
  }
  s.tool = 'crimper';
  assert.equal(guide().control, 'release');
  s.tool = 'hand';
  for (const e of ['A', 'B']) {
    assert.equal(guide().action.end, e);
    s.held = 'tip' + e;
    assert.equal(guide().action.id, e === 'A' ? 'P' : 'STOP1');
    act('insert', e, 'hand');
    s.held = null;
  }
  for (const e of ['A', 'B']) {
    assert.equal(guide().action.id, e === 'A' ? 'P' : 'STOP1');
    act('clamp', e, 'driver');
  }
  assert.ok(P.wireComplete(s.pending.state));
  s.pending = null;
  s.wires = M.required;
  s.covers = true;
  assert.match(guide().text, /Verificar etapa/);
  assert.equal(
    testGuide({ power: false, tests: ['partida', 'retencao', 'parada', 'protecao', 'rearme'] }).control,
    'power',
  );
  assert.match(testGuide({ power: false, tests: Array(6).fill('x') }).text, /concluir/);
  console.log(
    'Orientações verificadas: origem/destino, ferramentas, pontas A/B, inserção, aperto e encerramento.',
  );
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
