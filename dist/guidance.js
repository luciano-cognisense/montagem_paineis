const terminalView = id => (id?.startsWith('X') ? 'distribution' : 'general');
export function cableGuide(s, names, required) {
  const w = s.pending;
  if (!w) {
    const key = (a, b) => [a, b].sort().join('|'),
      have = new Set(s.wires.map(([a, b]) => key(a, b))),
      missing = required.filter(([a, b]) => !have.has(key(a, b))),
      extra = s.wires.some(([a, b]) => !required.some(([x, y]) => key(a, b) === key(x, y)));
    if (!missing.length)
      return {
        action: !extra && !s.covers ? { kind: 'route' } : null,
        focus: 'general',
        text: extra
          ? 'Há ligações fora da tabela. Consulte Material técnico e retire os fios divergentes em Cabos > Remover fio.'
          : s.covers
            ? 'Tampas encaixadas. Toque em Verificar etapa para conferir e passar aos testes.'
            : 'As ' +
              required.length +
              ' ligações estão montadas. Confira a fiação e toque na canaleta para encaixar as tampas.',
      };
    if (s.tool !== 'wire')
      return {
        text: 'Consulte a tabela em Material técnico. Em Cabos, selecione um fio; depois toque nos bornes de origem e destino. Em seguida, conduza o cabo pelo percurso físico até o destino.',
        tab: 'wires',
        item: 'wire:' + s.color,
      };
    if (!s.selected)
      return {
        text:
          'Fio selecionado. Para a próxima ligação da tabela, toque em ' +
          names[missing[0][0]] +
          '. O segundo toque definirá o destino; ainda não haverá conexão elétrica.',
        action: { kind: 'terminal', id: missing[0][0] },
        focus: terminalView(missing[0][0]),
      };
    const pair = missing.find(([a, b]) => a === s.selected || b === s.selected);
    const end = pair?.find(id => id !== s.selected);
    return {
      text:
        'Origem: ' +
        names[s.selected] +
        '. ' +
        (end
          ? 'Toque em ' + names[end] + ' para definir o percurso.'
          : 'Consulte a tabela e toque no borne de destino.') +
        ' Depois conduza o fio pelas canaletas; a conexão elétrica será feita após preparar as pontas.',
      action: end ? { kind: 'terminal', id: end } : null,
      focus: terminalView(end),
    };
  }
  const r = w.state,
    tag = w.code + ' · ',
    bench = { focus: 'bench' };
  if (!r.routed)
    return {
      text:
        tag +
        'Pegue a ponta na origem e conduza o cabo pelas canaletas até ' +
        names[w.b] +
        '. Solte para pausar; retome na ponta. A dica mostra o trajeto completo. Ainda não há conexão elétrica.',
      action: { kind: 'trace' },
      focus: 'cable',
    };
  const operation = (tool, text, action) => ({
    text:
      tag +
      (s.tool === tool
        ? text
        : 'Em Ferramentas, pegue ' +
          {
            cutter: 'o alicate de corte',
            stripper: 'o decapador',
            crimper: 'o alicate de crimpagem',
            driver: 'a chave de aperto',
          }[tool] +
          '. ' +
          text),
    tab: 'tools',
    item: s.tool === tool ? null : tool,
    action,
    ...bench,
  });
  if (!r.cut)
    return operation('cutter', 'Toque na marca central do fio sobre a bancada para cortar.', {
      kind: 'wire',
      op: 'cut',
    });
  for (const e of ['A', 'B'])
    if (!r['strip' + e])
      return operation('stripper', 'Toque na ponta ' + e + ' do fio na bancada para retirar a isolação.', {
        kind: 'wire',
        op: 'tip',
        end: e,
      });
  for (const e of ['A', 'B'])
    if (!r['terminal' + e])
      return {
        text:
          tag +
          (s.held === 'ferrule'
            ? 'Toque na ponta ' + e + ' decapada para inserir o terminal.'
            : 'Em Componentes, pegue um Terminal tubular e aplique na ponta ' +
              e +
              '. Pegue outro para a outra ponta.'),
        tab: 'parts',
        item: s.held === 'ferrule' ? null : 'ferrule',
        action: { kind: 'wire', op: 'tip', end: e },
        ...bench,
      };
  for (const e of ['A', 'B'])
    if (!r['crimp' + e])
      return operation('crimper', 'Toque no terminal da ponta ' + e + ' para crimpar.', {
        kind: 'wire',
        op: 'tip',
        end: e,
      });
  for (const e of ['A', 'B'])
    if (r['label' + e] !== w.code)
      return {
        text:
          tag +
          (s.held === 'label:' + w.code
            ? 'Toque no retângulo de identificação próximo da ponta ' + e + '.'
            : 'Em Componentes, pegue a etiqueta ' +
              w.code +
              ' e aplique na área da ponta ' +
              e +
              '. Repita na outra ponta.'),
        tab: 'parts',
        item: s.held === 'label:' + w.code ? null : 'label:' + w.code,
        action: { kind: 'wire', op: 'label', end: e },
        ...bench,
      };

  if (/^tip[AB]$/.test(s.held || '')) {
    const e = s.held.slice(-1),
      target = e === 'A' ? w.a : w.b;
    return {
      text:
        tag +
        'Ponta ' +
        e +
        ' selecionada. Toque em ' +
        names[target] +
        '. ' +
        (target.startsWith('X')
          ? 'Fixação push-in por inserção, sem chave.'
          : 'Finalize depois o aperto com a chave.'),
      action: { kind: 'terminal', id: target },
      focus: terminalView(target),
    };
  }
  for (const e of ['A', 'B'])
    if (!r['insert' + e]) {
      const target = e === 'A' ? w.a : w.b;
      if (s.held === 'tip' + e)
        return {
          text:
            tag +
            'Ponta ' +
            e +
            ' selecionada. Toque no borne ' +
            names[target] +
            ' para inseri-la. ' +
            (target.startsWith('X')
              ? 'Ponto push-in: fixe por inserção, sem chave.'
              : 'Depois finalize o aperto do parafuso com a chave.') +
            '',
          action: { kind: 'terminal', id: target },
          focus: terminalView(target),
        };
      if (s.tool !== 'hand')
        return {
          text:
            tag +
            'Toque em Guardar para liberar a ferramenta. Depois toque na ponta ' +
            e +
            ' da bancada e no borne ' +
            names[target] +
            '.',
          control: 'release',
          ...bench,
        };
      return {
        text:
          tag +
          'Toque na ponta ' +
          e +
          ' da bancada para pegá-la. Depois toque no borne ' +
          names[target] +
          '. A ponta ' +
          (e === 'A' ? 'B' : 'A') +
          ' vai para ' +
          names[e === 'A' ? w.b : w.a] +
          '.',
        action: { kind: 'wire', op: 'tip', end: e },
        ...bench,
      };
    }
  for (const e of ['A', 'B'])
    if (!r['clamp' + e]) {
      const target = e === 'A' ? w.a : w.b;
      const g = operation(
        'driver',
        'Mantenha pressionado o parafuso de ' + names[target] + ' até completar o aperto da ponta ' + e + '.',
        { kind: 'terminal', id: target },
      );
      return { ...g, focus: 'general' };
    }
  return { text: tag + 'Duas pontas inseridas e apertadas. Prepare a próxima ligação da tabela.' };
}
export function testGuide(s) {
  if (s.tests.length === 6)
    return {
      text: s.power
        ? 'Os seis testes foram registrados. Desligue Alimentação 24 Vcc para finalizar.'
        : 'Comando desenergizado. Toque em Verificar etapa para concluir a prática.',
      control: s.power ? 'power' : 'verify',
    };
  if (!s.power && s.tests.includes('rearme') && !s.tests.includes('retorno'))
    return {
      text: 'Religue Alimentação 24 Vcc. KM1 deve permanecer desligado, sem partida automática.',
      control: 'power',
    };
  if (!s.power)
    return {
      text: 'Conexões conferidas. Ative Alimentação 24 Vcc em Comandos para iniciar os testes.',
      control: 'power',
    };
  const missing = ['partida', 'retencao', 'parada', 'protecao', 'rearme', 'retorno'].find(
    id => !s.tests.includes(id),
  );
  const text = {
    partida: 'Pressione PARTIDA. Observe KM1 e a sinalização de funcionamento.',
    retencao: 'Solte PARTIDA. KM1 deve continuar acionado pelo contato de retenção.',
    parada: 'Com KM1 acionado, pressione PARADA. KM1 deve desligar.',
    protecao:
      'Acione PARTIDA novamente. Depois toque em Teste do relé: KM1 deve desligar e a indicação de falha acender.',
    rearme: 'Toque em Rearmar. A falha deve apagar, sem partida automática.',
    retorno: s.offTest
      ? 'Ligue novamente Alimentação 24 Vcc. KM1 deve permanecer desligado.'
      : 'Desligue Alimentação 24 Vcc; em seguida ligue novamente. KM1 não deve partir sozinho.',
  }[missing];
  return {
    text,
    control: { partida: 'start', parada: 'stop', protecao: 'trip', rearme: 'rearm', retorno: 'power' }[
      missing
    ],
  };
}
