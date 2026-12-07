/* Etapas, subetapas e contagem de progresso da prática (lógica pura, sem DOM). */
(function (root) {
  const STAGES = [
    'Montagem e fixação dos componentes',
    'Preparação e conexão dos condutores',
    'Testes do comando 24 Vcc',
  ];
  const TESTS = [
    ['partida', 'Partida'],
    ['retencao', 'Retenção após soltar a partida'],
    ['parada', 'Parada'],
    ['protecao', 'Atuação do relé'],
    ['rearme', 'Rearme sem partida automática'],
    ['retorno', 'Retorno da alimentação sem partida'],
  ];

  /**
   * Resume onde o aluno está na prática.
   * s: estado; ctx: { parts: {id: nome}, names: {borne: rótulo}, required: [[a,b]...], inspect(wires) }
   */
  function describe(s, ctx) {
    const step = Math.min(Math.max(s.step || 0, 0), 2);
    const out = { step, number: step + 1, title: STAGES[step] };
    if (step === 0) {
      const ids = Object.keys(ctx.parts);
      const next = ids.find(id => !s.installed.includes(id));
      out.done = s.installed.length;
      out.total = ids.length;
      out.unit = 'componentes';
      out.sub = next
        ? '1.' + (ids.indexOf(next) + 1) + ' · Montar ' + next + ' — ' + ctx.parts[next]
        : 'Todos os componentes fixados. Toque em Verificar etapa.';
    } else if (step === 1) {
      const missing = ctx.inspect(s.wires).missing;
      out.total = ctx.required.length;
      out.done = out.total - missing.length;
      out.unit = 'ligações';
      const label = ([a, b]) => (ctx.names[a] || a) + ' → ' + (ctx.names[b] || b);
      if (s.pending) {
        out.sub = '2.' + (out.done + 1) + ' · ' + s.pending.code + ' · ' + label([s.pending.a, s.pending.b]);
      } else if (missing.length) {
        out.sub = '2.' + (out.done + 1) + ' · Ligar ' + label(missing[0]);
      } else if (!s.covers) {
        out.sub = '2.' + (out.total + 1) + ' · Encaixar as tampas das canaletas';
      } else {
        out.sub = 'Fiação completa. Toque em Verificar etapa.';
      }
    } else {
      out.total = TESTS.length;
      out.done = s.tests.length;
      out.unit = 'testes';
      const next = TESTS.find(([id]) => !s.tests.includes(id));
      out.sub = next
        ? '3.' + (TESTS.findIndex(t => t === next) + 1) + ' · Testar: ' + next[1]
        : s.power
          ? 'Testes concluídos. Desligue a alimentação 24 Vcc.'
          : 'Testes concluídos. Toque em Verificar etapa.';
    }
    out.fraction = out.total ? out.done / out.total : 0;
    out.label = out.done + '/' + out.total + ' ' + out.unit;
    return out;
  }

  function formatDuration(ms) {
    const total = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(total / 3600),
      m = Math.floor((total % 3600) / 60),
      sec = total % 60;
    const two = n => String(n).padStart(2, '0');
    return h ? h + ':' + two(m) + ':' + two(sec) : two(m) + ':' + two(sec);
  }

  const api = { STAGES, TESTS, describe, formatDuration };
  root.PanelProgress = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
