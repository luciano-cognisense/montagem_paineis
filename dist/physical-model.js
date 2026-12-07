/* Regras dos objetos manipulados na bancada. */
(function (root) {
  const railPart = id => id === 'KM1' || /^X[1-4]$/.test(id);
  const clone = s => JSON.parse(JSON.stringify(s || {}));
  const fail = (state, message) => ({ ok: false, state, message });
  function mountComplete(id, s) {
    return !!(
      s.body &&
      s.retained &&
      s.label === id &&
      (railPart(id)
        ? s.lock
        : id === 'FT1'
          ? [0, 1, 2].every(i => s.screws?.[i])
          : s.flange &&
            s.screws?.[0] &&
            s.screws?.[1] &&
            s.snapped &&
            s.block === (id === 'S0' ? 'NF' : 'NA'))
    );
  }
  function mount(id, state, a, { power = false, hostReady = true } = {}) {
    const s = clone(state);
    if (power) return fail(s, 'Desenergize o painel antes de montar.');
    if (id === 'FT1' && !hostReady)
      return fail(s, 'O relé precisa do contator montado para receber suas conexões.');
    if (a.kind === 'rotate' && a.tool === 'hand' && !s.body) {
      s.rotation = s.rotation === 180 ? 0 : 180;
      return { ok: true, state: s };
    }
    if (a.kind === 'place') {
      if (a.item === 'body' && a.target === 'mount' && a.tool === 'hand') {
        if (s.rotation === 180)
          return fail(s, 'O encaixe não coincide com a peça nesta orientação. Gire o corpo.');
        s.body = true;
      } else if (a.item === 'flange' && a.target === 'flange' && a.tool === 'hand') {
        if (!s.body) return fail(s, 'Insira o frontal pela porta antes de colocar a flange.');
        s.flange = true;
      } else if (['NA', 'NF'].includes(a.item) && a.target === 'block' && a.tool === 'hand') {
        if (!s.flange || !s.screws?.[0] || !s.screws?.[1])
          return fail(s, 'A flange ainda está solta. Fixe os dois parafusos.');
        s.block = a.item;
        s.snapped = false;
        s.retained = false;
      } else if (a.item?.startsWith('label:') && a.target === 'label' && a.tool === 'hand') {
        if (!s.body) return fail(s, 'Posicione o componente antes de aplicar a etiqueta.');
        s.label = a.item.slice(6);
      } else return fail(s, 'Esta peça não encaixa neste ponto.');
    } else if (a.kind === 'press' && a.tool === 'hand') {
      if (a.target === 'latch' && railPart(id) && s.body) s.lock = true;
      else if (a.target === 'block' && s.block) {
        s.snapped = true;
      } else return fail(s, 'A peça ainda não está apoiada para esse encaixe.');
    } else if (a.kind === 'turn') {
      if (a.tool !== 'driver') return fail(s, 'Use a chave compatível no parafuso.');
      if (!s.body || (['S0', 'S1'].includes(id) && !s.flange))
        return fail(s, 'Posicione a peça antes de apertar.');
      const max = id === 'FT1' ? 3 : railPart(id) ? 0 : 2;
      if (!Number.isInteger(a.index) || a.index < 0 || a.index >= max)
        return fail(s, 'Este ponto não é um parafuso de fixação.');
      s.screws = s.screws || {};
      s.screws[a.index] = true;
    } else if (a.kind === 'pull' && a.tool === 'hand') {
      const fixed = railPart(id) ? s.lock : id === 'FT1' ? [0, 1, 2].every(i => s.screws?.[i]) : s.snapped;
      if (!fixed) return fail(s, 'A peça se move: o encaixe ou a fixação ainda está solto.');
      s.retained = true;
    } else if (a.kind === 'removeBlock' && a.tool === 'hand') {
      delete s.block;
      s.snapped = false;
      s.retained = false;
    } else return fail(s, 'Use a ferramenta sobre o ponto de trabalho correspondente.');
    return { ok: true, state: s, complete: mountComplete(id, s) };
  }
  function wireComplete(s) {
    return ['A', 'B'].every(end => s['clamp' + end]);
  }
  function wire(state, a, { power = false, code = 'C01', requireRoute = false, connection = 'screw' } = {}) {
    const s = clone(state);
    if (power) return fail(s, 'Desenergize antes de preparar ou conectar o condutor.');
    const e = a.end;
    if (a.kind === 'trace') {
      if (a.tool !== 'hand' || !a.complete)
        return fail(s, 'Conduza o fio da origem ao destino pelas canaletas antes de concluir o percurso.');
      s.pathDefined = true;
      s.routed = true;
    } else if (a.kind === 'cut') {
      if (a.tool !== 'cutter') return fail(s, 'Use o alicate de corte na marca do percurso.');
      s.cut = true;
    } else if (a.kind === 'route') {
      if (a.tool !== 'hand' || !['A', 'B'].every(e => s['crimp' + e] && s['label' + e] === code))
        return fail(s, 'Termine, crimpe e identifique as duas pontas antes de passar pela canaleta.');
      s.routed = true;
    } else {
      if (!s.cut) return fail(s, 'Corte primeiro o condutor na referência do percurso.');
      if (!['A', 'B'].includes(e)) return fail(s, 'Aplique a ferramenta em uma das extremidades.');
      if (a.kind === 'strip') {
        if (a.tool !== 'stripper') return fail(s, 'Use o decapador na ponta isolada.');
        s['strip' + e] = true;
      } else if (a.kind === 'terminal') {
        if (a.tool !== 'hand' || !s['strip' + e])
          return fail(s, 'Decape esta extremidade antes de inserir o terminal.');
        s['terminal' + e] = true;
      } else if (a.kind === 'crimp') {
        if (a.tool !== 'crimper' || !s['terminal' + e])
          return fail(s, 'Insira o terminal tubular e use o alicate de crimpagem.');
        s['crimp' + e] = true;
      } else if (a.kind === 'label') {
        if (a.tool !== 'hand') return fail(s, 'Aplique a identificação com a mão.');
        s['label' + e] = a.code;
      } else if (a.kind === 'insert') {
        if (requireRoute && !s.routed)
          return fail(s, 'Passe o condutor pela canaleta antes de conectar as pontas.');
        if (a.tool !== 'hand' || !s['crimp' + e])
          return fail(s, 'Termine e crimpe esta ponta antes de inseri-la no borne.');
        if (s['label' + e] !== code) return fail(s, 'Esta ponta ainda precisa da identificação do condutor.');
        s['insert' + e] = true;
        if (connection === 'pushin') s['clamp' + e] = true;
      } else if (a.kind === 'clamp') {
        if (a.tool !== 'driver' || !s['insert' + e])
          return fail(s, 'Insira a ponta no borne e use a chave no parafuso.');
        s['clamp' + e] = true;
      } else return fail(s, 'Ação sem ponto de trabalho.');
    }
    return { ok: true, state: s, complete: wireComplete(s) };
  }
  function completedMount(id) {
    const s = {
      body: true,
      lock: true,
      flange: true,
      block: id === 'S0' ? 'NF' : 'NA',
      snapped: true,
      screws: { 0: true, 1: true, 2: true },
      retained: true,
      label: id,
    };
    return s;
  }
  const api = { mount, wire, mountComplete, wireComplete, completedMount };
  root.PanelPhysical = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
