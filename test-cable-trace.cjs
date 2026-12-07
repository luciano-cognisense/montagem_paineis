const assert = require('node:assert/strict'),
  { readFileSync } = require('node:fs');
(async () => {
  const { CableTrace } = await import(
    'data:text/javascript;base64,' + Buffer.from(readFileSync('dist/cable-trace.js')).toString('base64')
  );
  const edges = [
      { id: 'origin', a: [0, 0, 0], b: [0, 1, 0], duct: true },
      { id: 'duct', a: [0, 1, 0], b: [1, 1, 0], duct: true },
      { id: 'end', a: [1, 1, 0], b: [1, 0, 0], destination: true },
    ],
    project = p => [p[0] * 300, p[1] * 300];
  let trace = new CableTrace();
  assert.equal(trace.advance([300, 0], edges, project).accepted, false, 'cannot teleport to destination');
  assert.equal(
    trace.advance([150, 150], edges, project).accepted,
    false,
    'cannot cross the panel diagonally',
  );
  for (let y = 0; y <= 300; y += 5) trace.advance([0, y], edges, project);
  const paused = JSON.parse(JSON.stringify(trace));
  assert.ok(paused.path.length > 1);
  let resumed = new CableTrace();
  Object.assign(resumed, paused);
  const old = resumed.path.length;
  resumed.advance([150, 150], edges, project);
  assert.equal(resumed.path.length, old, 'off-path does not erase progress');
  for (let x = 0; x <= 300; x += 5) resumed.advance([x, 300], edges, project);
  for (let y = 300; y >= 0; y -= 5) resumed.advance([300, y], edges, project);
  assert.ok(resumed.complete, 'full ordered path completes');
  assert.ok(resumed.usedDuct);
  assert.equal(trace.complete, false, 'partial path cannot complete');
  const P = require('./dist/physical-model.js');
  const route = P.wire({}, { kind: 'trace', tool: 'hand', complete: true }, { code: 'C01' });
  assert.ok(route.ok && route.state.routed);
  assert.equal(P.wireComplete(route.state), false, 'path alone is not an electrical connection');
  assert.equal(P.wire({}, { kind: 'trace', tool: 'hand', complete: false }).ok, false);
  console.log(
    'Percurso manual: avanço contínuo, rejeição de atalhos, pausa/retomada, destino e separação da conexão elétrica verificados.',
  );
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
