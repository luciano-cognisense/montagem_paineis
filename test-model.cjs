const assert = require('node:assert/strict'),
  M = require('./dist/model.js'),
  w = M.required;
let r = M.solve(w, { power: true });
assert.equal(r.k, false);
assert.equal(r.h1, true);
assert.equal(r.h2, false);
r = M.solve(w, { power: true, start: true });
assert.equal(r.k, true);
assert.equal(r.h2, true);
r = M.solve(w, { power: true, k: r.k });
assert.equal(r.k, true);
r = M.solve(w, { power: true, k: true, stop: true });
assert.equal(r.k, false);
assert.equal(r.h2, false);
r = M.solve(w, { power: true, k: true, trip: true });
assert.equal(r.k, false);
assert.equal(r.h3, true);
r = M.solve(w, { power: true, k: false, trip: false });
assert.equal(r.k, false);
assert.equal(M.solve(w, { power: false, k: true }).k, false);
assert.equal(
  M.solve(
    w.filter(e => M.key(...e) !== M.key('K14', 'X4_2')),
    { power: true, k: true },
  ).k,
  false,
);
assert.equal(M.solve([...w, ['P', 'N']], { power: true, start: true }).short, true);
assert.equal(M.solve([...w, ['P', 'N']], { power: true, start: true }).k, false);
assert.equal(M.inspect(w.map(e => [e[1], e[0]])).missing.length, 0);
assert.equal(M.inspect([...w, ['P', 'N']]).extra.length, 1);
assert.equal(
  M.solve(
    w.filter(e => e[0] !== 'X1_3' || e[1] !== 'K23'),
    { power: true, start: true },
  ).h2,
  false,
);
console.log('13 verificações elétricas passaram.');
