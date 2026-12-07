(function (root) {
  const blocks = ['X1', 'X2', 'X3', 'X4'];
  const internal = blocks.flatMap(id => [1, 2, 3, 4, 5].map(i => [id + '_0', id + '_' + i]));
  const required = [
    ['P', 'X1_0'],
    ['N', 'X2_0'],
    ['X1_1', 'STOP1'],
    ['STOP2', 'F95'],
    ['F96', 'X3_0'],
    ['X3_1', 'START3'],
    ['X3_2', 'K13'],
    ['START4', 'X4_1'],
    ['K14', 'X4_2'],
    ['X4_0', 'A1'],
    ['A2', 'X2_1'],
    ['X1_2', 'H1p'],
    ['H1n', 'X2_2'],
    ['X1_3', 'K23'],
    ['K24', 'H2p'],
    ['H2n', 'X2_3'],
    ['X1_4', 'F97'],
    ['F98', 'H3p'],
    ['H3n', 'X2_4'],
  ];
  const capacity = 1;
  function occupied(wires, id) {
    return wires.some(w => w[0] === id || w[1] === id);
  }
  function connectionType(id) {
    return /^X[1-4]_[0-5]$/.test(id) ? 'pushin' : 'screw';
  }

  const key = (a, b) => [a, b].sort().join('|');
  function solve(wires, { power = false, trip = false, start = false, stop = false, k = false } = {}) {
    let state = k;
    let result;
    for (let i = 0; i < 8; i++) {
      const parent = {};
      function find(a) {
        if (!parent[a]) parent[a] = a;
        return parent[a] === a ? a : (parent[a] = find(parent[a]));
      }
      function join(a, b) {
        parent[find(a)] = find(b);
      }
      const linked = (a, b) => find(a) === find(b);
      internal.forEach(w => join(...w));
      wires.forEach(w => join(w[0], w[1]));
      if (!stop) join('STOP1', 'STOP2');
      if (start) join('START3', 'START4');
      if (!trip) join('F95', 'F96');
      if (trip) join('F97', 'F98');
      if (state) {
        join('K13', 'K14');
        join('K23', 'K24');
      }
      const short = linked('P', 'N');
      const live = (p, n) => power && !short && linked(p, 'P') && linked(n, 'N');
      const next = live('A1', 'A2');
      result = { k: next, h1: live('H1p', 'H1n'), h2: live('H2p', 'H2n'), h3: live('H3p', 'H3n'), short };
      if (next === state) return result;
      state = next;
    }
    return { ...result, unstable: true };
  }
  function inspect(wires) {
    const have = new Set(wires.map(w => key(...w)));
    const want = new Set(required.map(w => key(...w)));
    return {
      missing: required.filter(w => !have.has(key(...w))),
      extra: wires.filter(w => !want.has(key(...w))),
    };
  }
  const api = { required, internal, blocks, capacity, occupied, connectionType, key, solve, inspect };
  root.PanelModel = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
