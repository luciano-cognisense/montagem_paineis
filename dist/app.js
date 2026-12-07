import { ImmersiveLab } from './vr.js';
import { cableGuide, testGuide } from './guidance.js';
import { LabScene } from './scene.js';
import { trayGesture } from './tray-gesture.js';
import { MechanicalAudio } from './sound.js';
import { icon, wireIcon } from './icons.js';
import { schematicSVG, connectionTable } from './schematic.js';
import { initUI } from './ui.js';
const sounds = new MechanicalAudio();
document.addEventListener('pointerdown', () => sounds.unlock(), { capture: true });
document.addEventListener('keydown', () => sounds.unlock(), { capture: true });
const $ = id => document.getElementById(id),
  M = window.PanelModel,
  P = window.PanelPhysical;
const names = {
  P: '+24 V',
  N: '0 V',
  A1: 'KM1:A1',
  A2: 'KM1:A2',
  K13: 'KM1:13',
  K14: 'KM1:14',
  K23: 'KM1:23',
  K24: 'KM1:24',
  F95: 'FT1:95',
  F96: 'FT1:96',
  F97: 'FT1:97',
  F98: 'FT1:98',
  STOP1: 'S0:1',
  STOP2: 'S0:2',
  START3: 'S1:3',
  START4: 'S1:4',
  H1p: 'H1:+',
  H1n: 'H1:−',
  H2p: 'H2:+',
  H2n: 'H2:−',
  H3p: 'H3:+',
  H3n: 'H3:−',
};
for (const id of M.blocks) for (let i = 0; i < 6; i++) names[id + '_' + i] = id + ':' + i;
const parts = {
    KM1: 'Contator 24 Vcc',
    FT1: 'Relé térmico',
    S0: 'Parada · NF',
    S1: 'Partida · NA',
    X1: 'Distribuição +24 V',
    X2: 'Distribuição 0 V',
    X3: 'Derivação após FT1',
    X4: 'Junção da bobina',
  },
  tools = {
    driver: ['Chave de aperto', '╱'],
    cutter: ['Alicate de corte', '✂'],
    stripper: ['Decapador', '⋈'],
    crimper: ['Alicate de crimpagem', '⋈'],
  };
const KEY = 'painel-industrial-3d-v1';
/* Cores de condutor (IEC 60204-1, a confirmar na norma adotada pela escola):
   comando em corrente contínua = azul; potência = preto; comando CA = vermelho;
   intertravamento com alimentação externa = laranja. Este painel é de comando 24 Vcc. */
const WIRE_COLORS = [
  ['#2f6fd0', 'Azul', 'Comando 24 Vcc'],
  ['#c0392b', 'Vermelho', 'Comando CA'],
  ['#2d2d2d', 'Preto', 'Potência'],
  ['#e87945', 'Laranja', 'Intertravamento'],
];
const WIRE_CONTROL_DC = WIRE_COLORS[0][0];
const wireColorName = c => WIRE_COLORS.find(w => w[0] === c)?.[1] || 'cor livre';
let s = {
    schema: 2,
    mounts: {},
    installed: [],
    wires: [],
    wireMeta: {},
    pending: null,
    held: null,
    tool: 'hand',
    active: null,
    color: WIRE_CONTROL_DC,
    selected: null,
    step: 0,
    power: false,
    trip: false,
    start: false,
    stop: false,
    k: false,
    verified: false,
    tests: [],
    logs: [],
    example: false,
  },
  tab = 'parts',
  undo = null,
  scene,
  ready = false,
  hints = false,
  lastHintFocus = '',
  wasRouting = false;
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved) {
    s = {
      ...s,
      ...saved,
      power: false,
      k: false,
      start: false,
      stop: false,
      selected: null,
      held: null,
      tool: 'hand',
    };
    if (!WIRE_COLORS.some(w => w[0] === s.color)) s.color = WIRE_CONTROL_DC;
    if (saved.schema !== 2) {
      try {
        localStorage.setItem(KEY + '-backup-v1', JSON.stringify(saved));
      } catch {}
      s.schema = 2;
      s.wires = [];
      s.wireMeta = {};
      s.pending = null;
      s.step = 0;
      s.tests = [];
      s.verified = false;
      s.migrated = true;
    }
    s.installed = s.installed.filter(id => parts[id]);
    s.wires = s.wires.filter(w => names[w[0]] && names[w[1]]);
  }
} catch {}
const ui = initUI({
  getScene: () => scene,
  getState: () => s,
  getContext: () => ({ parts, names, required: M.required, inspect: M.inspect }),
  onReset: () => $('reset').click(),
  toggleDoor: () => toggleDoor(),
});
function status(text) {
  $('status').textContent = text;
}
/* Erro de operação: aparece na barra de estado e em um aviso visível sobre a cena. */
function fail(message) {
  status(message);
  ui.toast(message, 'error');
  ui.countError();
}
function log(text) {
  s.logs.unshift(text);
  s.logs = s.logs.slice(0, 50);
}
function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    $('saveState').textContent = 'Prática salva neste navegador';
  } catch {
    $('saveState').textContent = 'Armazenamento local indisponível';
  }
}
function invalidate() {
  s.covers = false;
  s.verified = false;
  s.tests = [];
  s.step = Math.min(s.step, 1);
}
function owner(id) {
  if (id.startsWith('X')) return s.installed.includes(id.split('_')[0]);
  if (id === 'P' || id === 'N' || id.startsWith('H')) return true;
  const part = id.startsWith('F')
    ? 'FT1'
    : id.startsWith('STOP')
      ? 'S0'
      : id.startsWith('START')
        ? 'S1'
        : 'KM1';
  return s.installed.includes(part);
}
function recalc(action) {
  const before = s.k,
    res = M.solve(s.wires, { power: s.power, trip: s.trip, start: s.start, stop: s.stop, k: s.k });
  s.k = res.k;
  if (res.short && s.power) {
    s.power = false;
    s.k = false;
    status('Curto no comando. Alimentação interrompida: revise as conexões.');
    log('Curto no comando: alimentação interrompida.');
  }
  if (s.verified && !s.example) {
    const add = id => {
      if (!s.tests.includes(id)) s.tests.push(id);
    };
    if (action === 'startDown' && s.k) add('partida');
    if (action === 'startUp' && s.k) add('retencao');
    if (action === 'stopDown' && before && !s.k) add('parada');
    if (action === 'trip' && before && !s.k && res.h3) add('protecao');
    if (action === 'rearm' && !s.k && s.tests.includes('protecao')) add('rearme');
    if (action === 'powerOn' && s.offTest && !s.k) add('retorno');
  }
  if (action === 'powerOff') s.offTest = true;
  else if (action === 'powerOn') s.offTest = false;
  s.result = M.solve(s.wires, { power: s.power, trip: s.trip, start: s.start, stop: s.stop, k: s.k });
}
function redraw() {
  recalc();
  renderUI();
  if (ready) {
    scene.rebuild(s);
    updateGuide();
  }
  persist();
}
function isDraggableItem(id) {
  return id.startsWith('body:') || id.startsWith('label:') || ['flange', 'NA', 'NF', 'ferrule'].includes(id);
}
function item(id, name, icon, small = '', disabled = false) {
  return `<button class="item ${s.held === id || s.tool === id ? 'selected' : ''}" data-item="${id}" ${isDraggableItem(id) ? 'data-draggable="true"' : ''} draggable="false" ${disabled ? 'disabled' : ''}><span class="item-icon">${icon}</span><span>${name}</span>${small ? '<small>' + small + '</small>' : ''}</button>`;
}
function renderUI() {
  const routing = !!(s.pending && !s.pending.state.routed);
  if (routing !== wasRouting) {
    $('tray').classList.toggle('folded', routing);
    wasRouting = routing;
  }
  $('restartRoute').hidden = !(s.pending && !s.pending.state.routed);
  const lastScroll = $('items').dataset.tab === tab ? $('items').scrollLeft : 0;
  ui.update(s);
  $('instruction').textContent = procedureText();
  let html = '';
  if (tab === 'parts') {
    if (s.pending) {
      html +=
        item('ferrule', 'Terminal tubular', icon('ferrule')) +
        item('label:' + s.pending.code, s.pending.code, icon('label'), 'Etiqueta');
    } else if (s.active) {
      if (['S0', 'S1'].includes(s.active))
        html +=
          item('flange', 'Flange', icon('flange')) +
          item('NF', 'Bloco NF', icon('NF')) +
          item('NA', 'Bloco NA', icon('NA'));
      for (const id of Object.keys(parts)) html += item('label:' + id, id, icon('label'), 'Etiqueta');
    }
    for (const [id, name] of Object.entries(parts))
      html += item('body:' + id, id, icon(id), name, s.installed.includes(id));
  }
  if (tab === 'tools') for (const [id, [name]] of Object.entries(tools)) html += item(id, name, icon(id));
  if (tab === 'wires') {
    for (const [c, name, use] of WIRE_COLORS) html += item('wire:' + c, name, wireIcon(c), use);
    html += item('remove', 'Remover fio', icon('remove'));
  }
  $('items').innerHTML = html;
  $('items').dataset.tab = tab;
  $('items').scrollLeft = lastScroll;
  requestAnimationFrame(updateTrayNavigation);
  $('items')
    .querySelectorAll('[data-item]')
    .forEach(b => (b.onclick = () => choose(b.dataset.item)));
  $('trayTitle').textContent = { parts: 'COMPONENTES', tools: 'FERRAMENTAS', wires: 'CABOS' }[tab];
  document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('selected', b.dataset.tab === tab));
  $('hand').textContent = s.held
    ? heldName(s.held)
    : s.tool === 'wire'
      ? 'Fio ' + (s.selected ? '· origem ' + names[s.selected] : '· toque nos dois bornes')
      : s.tool === 'remove'
        ? 'Remoção · toque no condutor'
        : tools[s.tool]?.[0] || 'Clique diretamente nas peças';
  $('power').checked = s.power;
  for (const id of ['start', 'stop', 'trip', 'rearm']) $(id).disabled = !s.power;
  $('circuitStatus').textContent = !s.power
    ? 'Comando desenergizado'
    : (s.k ? 'KM1 acionado' : 'KM1 desligado') + (s.trip ? ' · proteção atuada' : '');
  $('undo').hidden = !undo;
}
function heldName(id) {
  if (id.startsWith('body:')) return 'Na mão: ' + id.slice(5);
  if (id.startsWith('label:')) return 'Etiqueta ' + id.slice(6);
  return (
    {
      NA: 'Bloco NA na mão',
      NF: 'Bloco NF na mão',
      flange: 'Flange na mão',
      ferrule: 'Terminal tubular na mão',
      tipA: 'Ponta A na mão',
      tipB: 'Ponta B na mão',
    }[id] || id
  );
}
function choose(id) {
  if (s.power) {
    fail('Desenergize o comando antes de montar ou alterar as ligações.');
    return;
  }
  if (tools[id]) {
    s.tool = id;
    s.held = null;
  } else if (id === 'remove') {
    s.tool = 'remove';
    s.held = null;
  } else if (id.startsWith('wire:')) {
    if (s.pending) {
      status('Há um fio na bancada. Termine a preparação ou descarte-o.');
      return;
    }
    s.color = id.slice(5);
    s.tool = 'wire';
    s.held = null;
    s.selected = null;
  } else {
    s.tool = 'hand';
    s.held = id;
  }
  status(
    s.held
      ? heldName(s.held)
      : s.tool === 'driver'
        ? 'Mantenha a chave no parafuso para apertar.'
        : s.tool === 'wire'
          ? 'Toque nos dois bornes que deseja conectar.'
          : 'Ferramenta selecionada: ' + tools[s.tool]?.[0],
  );
  actionDone('pickup');
  redraw();
}
function actionDone(sound) {
  hints = false;
  lastHintFocus = '';
  if (ready) scene.setHint(null);
  if (sound) sounds.play(sound);
}
function procedureText() {
  if (s.pending || s.step === 1) return cableGuide(s, names, M.required).text;
  if (s.step === 2) return testGuide(s).text;
  if (s.installed.length === Object.keys(parts).length)
    return 'Os componentes estão fixados e identificados. Toque em Verificar etapa para iniciar os cabos.';
  if (s.active) return mountHint(s.active);
  return 'Pegue KM1 em Componentes e leve ao encaixe: arraste ou selecione a peça e toque no local. Depois feche a trava, confira a retenção e aplique a etiqueta.';
}
function nextGuide() {
  if (s.step === 2) return testGuide(s);
  if (s.power) return { text: 'Desligue Alimentação 24 Vcc antes de alterar a montagem.', control: 'power' };
  if (s.pending || s.step === 1) return cableGuide(s, names, M.required);
  for (const id of Object.keys(parts)) {
    if (s.installed.includes(id)) continue;
    const r = s.mounts[id] || {},
      mount = { kind: 'mount', id };
    if (!r.body)
      return s.held === 'body:' + id
        ? {
            text: 'Toque no encaixe destacado para posicionar ' + id + '.',
            action: { kind: 'slot', id },
            focus: 'panel',
          }
        : {
            text: 'Em Componentes, pegue ' + id + '. Depois toque no encaixe do painel.',
            item: 'body:' + id,
            tab: 'parts',
          };
    if ((id === 'KM1' || M.blocks.includes(id)) && !r.lock)
      return {
        text: 'Toque na trava destacada para prender ' + id + ' ao trilho/adaptador DIN.',
        action: { ...mount, op: 'latch' },
        focus: id,
      };
    if (['S0', 'S1'].includes(id) && !r.flange)
      return {
        text: 'Pegue a flange em Componentes e toque no corpo da botoeira, no verso da porta.',
        item: s.held === 'flange' ? null : 'flange',
        tab: 'parts',
        action: { ...mount, op: 'pull' },
        focus: id,
      };
    const count = id === 'FT1' ? 3 : id === 'KM1' || M.blocks.includes(id) ? 0 : 2;
    for (let i = 0; i < count; i++)
      if (!r.screws?.[i])
        return {
          text:
            s.tool === 'driver'
              ? 'Mantenha pressionado o parafuso ' +
                (i + 1) +
                ' de ' +
                count +
                ' em ' +
                id +
                ' até concluir o aperto.'
              : 'Abra Ferramentas e pegue a chave de aperto.',
          item: s.tool === 'driver' ? null : 'driver',
          tab: 'tools',
          action: { ...mount, op: 'screw', index: i },
          focus: id,
        };
    if (['S0', 'S1'].includes(id) && !r.block) {
      const block = id === 'S0' ? 'NF' : 'NA';
      return {
        text: 'Pegue o bloco ' + block + ' em Componentes e encaixe na flange.',
        item: s.held === block ? null : block,
        tab: 'parts',
        action: { ...mount, op: 'pull' },
        focus: id,
      };
    }
    if (['S0', 'S1'].includes(id) && !r.snapped)
      return {
        text: 'Toque no bloco destacado para fechar o encaixe.',
        action: { ...mount, op: 'snap' },
        focus: id,
      };
    if (!r.retained)
      return {
        text: 'Toque no corpo destacado para puxar e conferir a retenção.',
        action: { ...mount, op: 'pull' },
        focus: id,
      };
    return {
      text:
        s.held === 'label:' + id
          ? 'Toque no porta-etiqueta destacado para aplicar a identificação.'
          : 'Em Componentes, pegue a etiqueta ' + id + '.',
      item: s.held === 'label:' + id ? null : 'label:' + id,
      tab: 'parts',
      action: { ...mount, op: 'label' },
      focus: id,
    };
  }
  return { text: 'Montagem mecânica concluída. Use Verificar etapa para avançar às conexões.' };
}
function updateGuide() {
  if (!ready) return;
  $('hint').textContent = hints ? 'Ocultar dica' : 'Mostrar dica';
  $('hint').setAttribute('aria-pressed', String(hints));
  document
    .querySelectorAll('.hint-item,.hint-control')
    .forEach(e => e.classList.remove('hint-item', 'hint-control'));
  if (!hints) {
    scene.setHint(null);
    return;
  }
  const g = nextGuide();
  if (g.tab && tab !== g.tab) {
    tab = g.tab;
    renderUI();
  }
  if (g.item || g.control === 'release') $('tray').classList.remove('folded');
  $('instruction').textContent = g.text;
  if (g.item) {
    const b = [...$('items').querySelectorAll('[data-item]')].find(b => b.dataset.item === g.item);
    if (b) {
      b.classList.add('hint-item');
      b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }
  if (g.control) {
    $(g.control)?.classList.add('hint-control');
    if (['power', 'start', 'stop', 'trip', 'rearm'].includes(g.control)) {
      $('lab').classList.add('commands-open');
      $('commandsToggle').setAttribute('aria-expanded', 'true');
    }
  }
  scene.setHint(g.action || null);
  const key = JSON.stringify([g.action, g.focus]);
  if (g.action && key !== lastHintFocus) lastHintFocus = key; /* a câmera só muda em Alternar visão */
}
$('restartRoute').onclick = () => {
  if (!scene.traceSession) return;
  scene.traceSession.tracker.path = [];
  scene.traceSession.tracker.started = false;
  scene.traceSession.tracker.usedDuct = false;
  delete s.pending.routeDraft;
  persist();
  scene.drawTrace();
  status('Percurso reiniciado. Pegue a ponta na origem.');
};
$('hint').onclick = () => {
  hints = !hints;
  lastHintFocus = '';
  if (hints && !s.active) s.active = Object.keys(parts).find(id => !s.installed.includes(id)) || null;
  renderUI();
  updateGuide();
};
function mountHint(id) {
  const r = s.mounts[id] || {};
  if (!r.body) return 'Posicione ' + id + ' no local de montagem.';
  if ((id === 'KM1' || M.blocks.includes(id)) && !r.lock)
    return 'Toque na trava de ' + id + ' para fixar no trilho DIN.';
  if (id === 'FT1' && ![0, 1, 2].every(i => r.screws?.[i]))
    return 'Em Ferramentas, pegue a chave. Aperte os três parafusos do acoplamento de FT1, mantendo cada um pressionado até concluir.';
  if (['S0', 'S1'].includes(id)) {
    if (!r.flange) return 'Pegue a flange e encaixe no verso da porta.';
    if (!r.screws?.[0] || !r.screws?.[1]) return 'Use a chave nos dois parafusos da flange.';
    if (!r.block)
      return (
        'Em Componentes, pegue o bloco ' + (id === 'S0' ? 'NF' : 'NA') + ' e encaixe na flange de ' + id + '.'
      );
    if (!r.snapped) return 'Pressione o bloco de contato para fechar o encaixe.';
  }
  if (!r.retained) return 'Clique no corpo para conferir a retenção.';
  if (r.label !== id) return 'Aplique a etiqueta do componente no porta-etiqueta.';
  return P.mountComplete(id, r)
    ? 'Componente fixado, retido e identificado.'
    : 'Confira o contato montado e sua identificação.';
}
function wireHint() {
  return cableGuide(s, names, M.required).text;
}
function mountAction(id, a) {
  const r = P.mount(
    id,
    s.mounts[id] || {},
    { ...a, tool: s.tool },
    { power: s.power, hostReady: s.installed.includes('KM1') },
  );
  if (!r.ok) {
    fail(r.message);
    renderUI();
    updateGuide();
    return;
  }
  if (JSON.stringify(s.mounts[id] || {}) !== JSON.stringify(r.state))
    actionDone(
      a.kind === 'turn'
        ? 'tighten'
        : a.kind === 'pull'
          ? 'retention'
          : a.kind === 'press'
            ? 'press'
            : a.target === 'label'
              ? 'label'
              : 'snap',
    );
  status(
    a.kind === 'pull'
      ? 'Retenção de ' + id + ' conferida.'
      : a.kind === 'press'
        ? 'Encaixe de ' + id + ' travado.'
        : a.target === 'label'
          ? 'Etiqueta aplicada em ' + id + '.'
          : 'Peça encaixada em ' + id + '.',
  );
  s.mounts[id] = r.state;
  s.active = id;
  s.held = null;
  invalidate();
  if (!r.complete) s.installed = s.installed.filter(x => x !== id);
  else if (!s.installed.includes(id)) {
    s.installed.push(id);
    status(id + ' montado, fixado e identificado.');
    log(id + ' montado, fixado e identificado.');
    s.active = null;
  } else status('Retenção de ' + id + ' conferida.');
  if (a.kind === 'turn') status('Parafuso ' + (a.index + 1) + ' de ' + id + ' apertado.');
  log(id + ': ' + a.kind);
  redraw();
}
function wireAction(op, end, extra = {}) {
  if (!s.pending) return;
  const r = P.wire(
    s.pending.state,
    { kind: op, end, tool: s.tool, ...extra },
    {
      power: s.power,
      code: s.pending.code,
      requireRoute: true,
      connection: M.connectionType(end === 'A' ? s.pending.a : s.pending.b),
    },
  );
  if (!r.ok) {
    fail(r.message);
    return;
  }
  if (JSON.stringify(s.pending.state) !== JSON.stringify(r.state))
    actionDone(
      {
        cut: 'cut',
        strip: 'strip',
        terminal: 'snap',
        crimp: 'press',
        label: 'label',
        insert: 'snap',
        route: 'snap',
        clamp: 'tighten',
      }[op],
    );
  s.pending.state = r.state;
  s.held = null;
  log(s.pending.code + ': ' + op + (end ? ' · ponta ' + end : ''));
  if (r.complete) {
    const w = s.pending;
    s.wires.push([w.a, w.b, w.color]);
    if (w.color !== WIRE_CONTROL_DC) {
      const warn =
        'Cor fora do padrão: ' +
        w.code +
        ' está ' +
        wireColorName(w.color).toLowerCase() +
        '. Comando 24 Vcc usa fio azul (IEC 60204-1 — confirmar na norma adotada).';
      ui.toast(warn, 'error');
      ui.countError();
      log('Aviso: ' + warn);
    }
    s.wireMeta[M.key(w.a, w.b)] = { code: w.code, path: w.path };
    s.pending = null;
    invalidate();
    status('Condutor ' + w.code + ' fixado nos dois bornes.');
  } else
    status(
      op === 'insert'
        ? 'Ponta inserida. Push-in fixa por inserção; nos bornes a parafuso, finalize o aperto com a chave.'
        : 'Operação concluída na ponta ' +
            (end || 'do fio') +
            '. Consulte a orientação da etapa para continuar.',
    );
  redraw();
}
function onAction(a, heldEnough = false) {
  if (a?.kind === 'tracePause') {
    if (s.pending && !s.pending.state.routed) {
      s.pending.routeDraft = { path: a.path, usedDuct: a.usedDuct };
      persist();
    }
    return;
  }
  if (a?.kind === 'traceComplete') {
    if (!s.pending || s.power || s.pending.state.routed) return;
    const r = P.wire(
      s.pending.state,
      { kind: 'trace', tool: 'hand', complete: true },
      { power: s.power, code: s.pending.code },
    );
    if (!r.ok) return;
    s.pending.state = r.state;
    s.pending.path = a.path;
    delete s.pending.routeDraft;
    s.tool = 'hand';
    s.held = null;
    actionDone('snap');
    log(s.pending.code + ': percurso conduzido pelas canaletas');
    status('Percurso definido. As pontas ainda não estão conectadas. Corte e prepare o condutor na bancada.');
    tab = 'tools';
    redraw();
    return;
  }
  if (a?.kind === 'door') {
    toggleDoor();
    return;
  }
  if (!a) {
    if (s.held) status('Leve a peça até seu encaixe no cenário.');
    return;
  }
  if (a.kind === 'button') {
    if (!s.power) {
      status('Energize o comando para testar a botoeira.');
      return;
    }
    setCommand(a.id === 'S0' ? 'stop' : 'start', true);
    setTimeout(() => setCommand(a.id === 'S0' ? 'stop' : 'start', false), 350);
    return;
  }
  if (s.power) {
    fail('Desenergize o comando antes de alterar a montagem.');
    return;
  }
  if (a.kind === 'slot') {
    const id = a.id;
    if (s.held !== 'body:' + id) {
      status('Pegue ' + id + ' na bandeja antes de levá-lo ao encaixe.');
      return;
    }
    mountAction(id, { kind: 'place', item: 'body', target: 'mount' });
    return;
  }
  if (a.kind === 'mount') {
    const id = a.id;
    s.active = id;
    if (s.held === 'flange') {
      mountAction(id, { kind: 'place', item: 'flange', target: 'flange' });
      return;
    }
    if (['NA', 'NF'].includes(s.held)) {
      mountAction(id, { kind: 'place', item: s.held, target: 'block' });
      return;
    }
    if (s.held?.startsWith('label:')) {
      if (a.op !== 'label') {
        status('Aplique a etiqueta no porta-etiqueta do componente.');
        return;
      }
      mountAction(id, { kind: 'place', item: s.held, target: 'label' });
      return;
    }
    if (a.op === 'screw') {
      if (s.mounts[id]?.screws?.[a.index]) {
        status('Este parafuso já está apertado. Siga para o próximo ponto.');
        return;
      }
      if (s.tool !== 'driver' || !heldEnough) {
        status('Pegue a chave e mantenha sobre o parafuso.');
        return;
      }
      mountAction(id, { kind: 'turn', index: a.index });
      return;
    }
    if (a.op === 'label') {
      status('Pegue a etiqueta na bandeja de componentes.');
      renderUI();
      return;
    }
    s.tool = 'hand';
    s.held = null;
    mountAction(
      id,
      a.op === 'latch'
        ? { kind: 'press', target: 'latch' }
        : a.op === 'snap'
          ? { kind: 'press', target: 'block' }
          : { kind: 'pull' },
    );
    return;
  }
  if (a.kind === 'terminal') {
    const id = a.id;
    if (!owner(id)) {
      status('Conclua a fixação e a identificação do componente antes de conectar.');
      return;
    }
    if (s.pending) {
      const w = s.pending;
      if (s.tool === 'driver') {
        if (M.connectionType(id) === 'pushin') {
          status('Borne push-in: insira a ponta crimpada diretamente, sem apertar parafuso.');
          return;
        }
        const end = id === w.a ? 'A' : id === w.b ? 'B' : null;
        if (!end) {
          status('Este borne não pertence ao condutor em preparação.');
          return;
        }
        if (heldEnough) wireAction('clamp', end);
        else status('Mantenha a chave sobre o parafuso para apertar.');
        return;
      }
      if (s.held === 'tipA' || s.held === 'tipB') {
        const end = s.held.slice(-1);
        if (id !== (end === 'A' ? w.a : w.b)) {
          status('Leve esta ponta ao borne ' + names[end === 'A' ? w.a : w.b] + '.');
          return;
        }
        wireAction('insert', end);
        return;
      }
      status('Pegue a ponta preparada na bancada para levá-la ao borne.');
      return;
    }
    if (s.tool !== 'wire') {
      status('Pegue um fio em Cabos e toque nos dois bornes.');
      return;
    }
    if (M.occupied(s.wires, id)) {
      status(
        'Este ponto já tem um condutor. Use outro ponto do bloco de distribuição; não acumule fios no borne.',
      );
      return;
    }
    if (!s.selected) {
      s.selected = id;
      actionDone('pickup');
      status('Origem: ' + names[id] + ' · toque no destino.');
      renderUI();
      updateGuide();
      return;
    }
    if (s.selected === id) {
      s.selected = null;
      renderUI();
      return;
    }
    if (s.wires.some(w => M.key(w[0], w[1]) === M.key(s.selected, id))) {
      status('Esta ligação já existe.');
      s.selected = null;
      return;
    }
    const idx = M.required.findIndex(w => M.key(...w) === M.key(s.selected, id));
    s.pending = {
      a: s.selected,
      b: id,
      color: s.color,
      code:
        idx >= 0 ? 'C' + String(idx + 1).padStart(2, '0') : 'L' + String(s.wires.length + 1).padStart(2, '0'),
      names: names[s.selected] + ' / ' + names[id],
      state: {},
    };
    s.selected = null;
    s.tool = 'hand';
    s.held = null;
    tab = 'tools';
    actionDone('pickup');
    status('Percurso iniciado. Pegue a ponta na origem e conduza o fio pelas canaletas até o destino.');
    redraw();
    return;
  }
  if (a.kind === 'route') {
    if (
      !s.pending &&
      s.step === 1 &&
      !M.inspect(s.wires).missing.length &&
      !M.inspect(s.wires).extra.length
    ) {
      s.covers = true;
      actionDone('snap');
      status('Tampas das canaletas encaixadas. Verifique a etapa para iniciar os testes.');
      redraw();
      return;
    }
    if (!s.pending) {
      status('Selecione um percurso em Cabos e prepare o condutor antes de passá-lo pela canaleta.');
      return;
    }
    status(
      'A passagem exige conduzir o cabo: pegue a ponta na origem e siga pelas canaletas até o destino. Use Mostrar dica para ver a trilha.',
    );
    return;
  }
  if (a.kind === 'wire') {
    if (!s.pending) return;
    if (a.op === 'discard') {
      s.tool = 'hand';
      actionDone('pickup');
      s.pending = null;
      s.held = null;
      status('Condutor descartado.');
      redraw();
      return;
    }
    if (a.op === 'cut') {
      wireAction('cut');
      return;
    }
    if (a.op === 'label') {
      if (!s.held?.startsWith('label:')) {
        status('Pegue a etiqueta do condutor na bandeja.');
        return;
      }
      wireAction('label', a.end, { code: s.held.slice(6) });
      return;
    }
    if (a.op === 'tip') {
      if (s.held === 'ferrule') {
        wireAction('terminal', a.end);
        return;
      }
      if (s.tool === 'stripper' || s.tool === 'crimper') {
        wireAction(s.tool === 'stripper' ? 'strip' : 'crimp', a.end);
        return;
      }
      s.tool = 'hand';
      actionDone('pickup');
      s.held = 'tip' + a.end;
      status('Ponta ' + a.end + ' na mão · leve até ' + names[a.end === 'A' ? s.pending.a : s.pending.b]);
      redraw();
      scene.setDoor(true); /* abre a porta, sem mover a câmera */
      return;
    }
  }
  if (a.kind === 'wirePath') {
    if (s.tool !== 'remove') {
      status('Para retirar este fio, pegue a ferramenta Remover fio em Cabos.');
      return;
    }
    const w = s.wires.splice(a.index, 1)[0];
    delete s.wireMeta[M.key(w[0], w[1])];
    invalidate();
    log('Fio removido: ' + names[w[0]] + ' / ' + names[w[1]]);
    status('Condutor removido.');
    redraw();
  }
}
function onHold(a) {
  if (s.tool !== 'driver' || s.power) return false;
  if (a.kind === 'mount' && a.op === 'screw') return !s.mounts[a.id]?.screws?.[a.index];
  if (a.kind === 'terminal' && M.connectionType(a.id) === 'screw' && s.pending) {
    const end = a.id === s.pending.a ? 'A' : a.id === s.pending.b ? 'B' : null;
    return !!(end && owner(a.id) && s.pending.state['insert' + end] && !s.pending.state['clamp' + end]);
  }
  return false;
}

function setCommand(prop, on) {
  if (on && !s.power) return;
  if (s[prop] !== on) actionDone('press');
  s[prop] = on;
  recalc(prop + (on ? 'Down' : 'Up'));
  renderUI();
  scene.rebuild(s);
  updateGuide();
  persist();
}
function pulse(id, prop) {
  const b = $(id);
  b.onpointerdown = e => {
    if (!s.power) return;
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    setCommand(prop, true);
  };
  b.onpointerup = () => setCommand(prop, false);
  b.onpointercancel = () => setCommand(prop, false);
  b.onkeydown = e => {
    if ([' ', 'Enter'].includes(e.key) && !e.repeat) {
      e.preventDefault();
      setCommand(prop, true);
    }
  };
  b.onkeyup = e => {
    if ([' ', 'Enter'].includes(e.key)) {
      e.preventDefault();
      setCommand(prop, false);
    }
  };
  b.onblur = () => {
    if (s[prop]) setCommand(prop, false);
  };
}
function zoomSchematic(fig) {
  const ov = document.createElement('div');
  ov.className = 'schematic-zoom';
  ov.innerHTML = fig.outerHTML + '<button aria-label="Fechar esquema">×</button>';
  const close = () => {
    ov.remove();
    document.removeEventListener('keydown', onKey, true);
  };
  const onKey = e => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  };
  ov.onclick = close;
  document.addEventListener('keydown', onKey, true);
  $('lab').appendChild(ov);
}
function wireCell(c) {
  if (!c) return '';
  return `<i class="sw" style="background:${c}"></i>${wireColorName(c)}${c === WIRE_CONTROL_DC ? '' : ' ⚠'}`;
}
function reference(kind = 'doc') {
  const ref = $('reference');
  ref.hidden = false;
  $('lab').classList.add('reference-open');
  $('refTitle').textContent = kind === 'log' ? 'Registro da prática' : 'Material técnico';
  const stages = [
    ['partida', 'Partida'],
    ['retencao', 'Retenção após soltar partida'],
    ['parada', 'Parada'],
    ['protecao', 'Atuação do relé'],
    ['rearme', 'Rearme sem partida'],
    ['retorno', 'Retorno sem partida'],
  ];
  $('refContent').innerHTML =
    kind === 'log'
      ? `<h3>Testes do comando</h3>${stages.map(([id, t]) => '<p>' + (s.tests.includes(id) ? '✓ ' : '○ ') + t + '</p>').join('')}<h3>Operações recentes</h3>${s.logs.map(l => '<p>' + l + '</p>').join('')}`
      : `<h3>Esquema elétrico</h3>${schematicSVG(s.wires, M.required, M.key).html}<h3>Partida direta com retenção</h3><p>Comando 24 Vcc. Parada NF e proteção NF em série. Partida NA e contato de retenção NA em paralelo. A bobina retorna a 0 V.</p><p><b>Montagem:</b> monte KM1, FT1, botoeiras e os quatro blocos no trilho. X1 distribui +24 V; X2 distribui 0 V. X3 reúne o potencial após FT1:96; X4 reúne a partida/retenção antes de KM1:A1. Cada bloco tem seis pontos internamente comuns, porém os quatro blocos são isolados entre si. Não há ponte entre X1 e X2.</p><h3>Fiação pelo percurso físico</h3><ol><li>Consulte a tabela e escolha um fio em Cabos. Toque nos bornes de origem e destino; esses pontos são referências, sem conexão elétrica nesta fase.</li><li>Pegue a ponta na origem e conduza o cabo pelas canaletas até o destino. O cabo aparece à medida que você avança. Solte para pausar, ajuste a câmera e retome na ponta. Fora da canaleta, o avanço é interrompido. Mostrar dica revela a trilha completa; Recomeçar percurso permite outra tentativa.</li><li>Na bancada, corte na marca e decape A e B. A referência de bloco é a família PTFIX de seis conexões push-in, montada em adaptador DIN. Para esta família, a faixa de decapagem dos pontos de 2,5 mm² é 8–10 mm; a animação simplifica a regulagem. Os demais componentes exigem sua própria ficha técnica.</li><li>Aplique um terminal tubular em cada ponta, crimpe e identifique. Use terminais compatíveis com o condutor e com o borne.</li><li>Após definir o percurso, prepare as duas pontas na bancada. O trajeto da porta inclui o laço flexível e as fixações de alívio de tração já representados.</li><li>Pegue cada ponta e insira no ponto da tabela. Nos blocos X1–X4, a conexão push-in fixa a ponta por inserção. Nos dispositivos com parafuso, pegue a chave e mantenha pressionado até concluir o aperto.</li><li>Após conferir todos os fios, toque na canaleta para encaixar as tampas. Use Verificar etapa e realize os testes do comando.</li><li>Há um condutor por ponto. Use as saídas individuais dos blocos; não coloque vários fios no mesmo parafuso da fonte ou de KM1.</li></ol><p>A canaleta organiza os fios, sem criar conexão elétrica. As junções elétricas são feitas dentro dos blocos. O encaminhamento exige seguir o trajeto físico com tolerância de movimento; a colocação no fundo da canaleta é simplificada. O comprimento é representado pelo percurso visual, sem escala dimensional validada. Fonte de 24 V protegida e equipotencialização do gabinete/porta são condições pré-montadas deste recorte. O circuito de potência e a ligação da fonte à rede não são executados nesta prática.</p><p>Referências: <a href="https://www.phoenixcontact.com/en-us/products/distributor-terminal-block-ptfix-6x25-bk-3273278?type=pdf" target="_blank" rel="noopener">PTFIX 6X2,5 — dados de conexão</a>; <a href="https://www.phoenixcontact.com/en-pc/products/control-cabinet-accessories/cable-routing-and-cable-protection" target="_blank" rel="noopener">encaminhamento e passagem para portas</a>. As geometrias são didáticas, sem representar certificação do conjunto. Bitola, proteção, capacidade e torque de um painel físico dependem do projeto e dos modelos efetivamente empregados.</p>${connectionTable(s.wires, M.required, names, wireCell)}<p>O circuito de potência do motor não faz parte deste recorte. Os modelos 3D são representações geométricas dos componentes.</p><p><b>VR:</b> no navegador do headset, use Entrar em VR. Aponte com um dos controles e pressione o gatilho para operar. Segure para levar uma peça ao encaixe, apertar um parafuso ou conduzir o cabo pelas canaletas. Solte o gatilho para pausar; mire na ponta para retomar. A bancada lateral oferece componentes, ferramentas e material técnico. As posições Painel, Bancada e Porta são mudanças instantâneas; Recentralizar retorna à frente do painel. Use Sair de VR para voltar ao modo convencional. Esta versão utiliza os controles rastreados.</p><p><b>Câmera:</b> arraste para girar; Shift + arrastar ou dois dedos para deslocar; roda do mouse ou pinça para ampliar. Use Alternar visão, no menu, para enquadrar o painel, os bornes ou a bancada.</p>`;
}
$('refContent').addEventListener('click', e => {
  const fig = e.target.closest('.schematic');
  if (fig) zoomSchematic(fig);
});
function toggleDoor() {
  if (!ready) return;
  const open = scene.doorTarget === 0;
  scene.setDoor(open);
  sounds.play(open ? 'press' : 'snap');
  status(
    open
      ? 'Porta aberta. Arraste uma peça da bandeja até o encaixe.'
      : 'Porta fechada. Toque no puxador para acessar o interior.',
  );
}
function dragTarget(item, a) {
  if (!a) return false;
  if (item.startsWith('body:')) return a.kind === 'slot' && a.id === item.slice(5);
  if (item.startsWith('label:'))
    return (
      (a.kind === 'mount' && a.op === 'label' && a.id === item.slice(6)) ||
      (a.kind === 'wire' && a.op === 'label' && item.slice(6) === s.pending?.code)
    );
  if (['flange', 'NA', 'NF'].includes(item)) return a.kind === 'mount' && ['S0', 'S1'].includes(a.id);
  return item === 'ferrule' && a.kind === 'wire' && a.op === 'tip';
}
// Pointer events preserve both mouse/touch dragging and the existing two-click interaction.
let trayDrag = null,
  suppressTrayClick = 0;
$('items').addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-draggable]');
  if (trayDrag || !b || b.disabled || e.button !== 0 || !ready || s.power) return;
  trayDrag = {
    id: e.pointerId,
    item: b.dataset.item,
    label: b.innerText,
    x: e.clientX,
    y: e.clientY,
    pointerType: e.pointerType,
    started: false,
  };
});
function finishTrayDrag(e, cancel = false) {
  const d = trayDrag;
  if (!d || (e && e.pointerId !== d.id)) return;
  trayDrag = null;
  if (!d.started) return;
  scene.endPartDrag();
  scene.controls.enabled = true;
  document.getElementById('tooltip').hidden = true;
  $('lab').classList.remove('dragging-part');
  suppressTrayClick = performance.now() + 250;
  try {
    $('lab').releasePointerCapture(d.id);
  } catch {}
  if (e) {
    e.preventDefault();
    e.stopImmediatePropagation();
  }
  if (cancel) {
    status('Arraste cancelado. A peça continua selecionada.');
    return;
  }
  const below = document.elementFromPoint(e.clientX, e.clientY),
    hit = below?.closest('#viewport') ? scene.pick(e) : null;
  if (dragTarget(d.item, hit?.action)) onAction(hit.action);
  else
    status(
      'Solte a peça sobre o encaixe correspondente. Você também pode clicar no encaixe para posicionar.',
    );
}
window.addEventListener(
  'pointermove',
  e => {
    const d = trayDrag;
    if (!d || d.id !== e.pointerId) return;
    if (!d.started) {
      const intent = trayGesture(d.pointerType, e.clientX - d.x, e.clientY - d.y);
      if (intent === 'pending') return;
      if (intent === 'scroll') {
        trayDrag = null;
        return;
      }
      d.started = true;
      choose(d.item);
      scene.controls.enabled = false;
      $('lab').setPointerCapture(d.id);
      $('lab').classList.add('dragging-part');
      scene.beginPartDrag(d.item);
      status('Arraste até o encaixe destacado e solte.');
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    const below = document.elementFromPoint(e.clientX, e.clientY),
      hit = below?.closest('#viewport') ? scene.pick(e) : null;
    const valid = dragTarget(d.item, hit?.action);
    scene.movePartDrag(e, valid ? hit.action : null);
  },
  { capture: true, passive: false },
);
window.addEventListener('pointerup', e => finishTrayDrag(e), true);
window.addEventListener('pointercancel', e => finishTrayDrag(e, true), true);
window.addEventListener('blur', () => finishTrayDrag(null, true));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') finishTrayDrag(null, true);
});
document.addEventListener(
  'click',
  e => {
    if (e.detail && performance.now() < suppressTrayClick) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true,
);
function updateTrayNavigation() {
  const strip = $('items'),
    overflow = strip.scrollWidth > strip.clientWidth + 2;
  $('trayNavigation').hidden = !overflow;
  $('trayPrevious').disabled = strip.scrollLeft <= 2;
  $('trayNext').disabled = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 2;
  const cards = [...strip.children],
    bounds = strip.getBoundingClientRect(),
    visible = cards
      .map((card, i) => {
        const r = card.getBoundingClientRect();
        return r.right > bounds.left + 8 && r.left < bounds.right - 8 ? i + 1 : 0;
      })
      .filter(Boolean);
  $('trayPosition').textContent = visible.length
    ? visible[0] + '–' + visible.at(-1) + ' de ' + cards.length
    : '';
}
function scrollTray(direction) {
  const strip = $('items');
  strip.scrollBy({
    left: direction * Math.max(90, strip.clientWidth * 0.75),
    behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
  });
}
$('trayPrevious').onclick = () => scrollTray(-1);
$('trayNext').onclick = () => scrollTray(1);
$('items').addEventListener('scroll', updateTrayNavigation, { passive: true });
new ResizeObserver(updateTrayNavigation).observe($('items'));
new ResizeObserver(entries => {
  $('lab').style.setProperty('--tray-height', entries[0].target.getBoundingClientRect().height + 'px');
}).observe($('tray'));
function checkpoint() {
  undo = JSON.parse(JSON.stringify(s));
}
$('verify').onclick = () => {
  if (s.pending) {
    status('Termine a preparação e a fixação do condutor da bancada.');
    return;
  }
  if (s.step === 0) {
    if (s.installed.length < Object.keys(parts).length) {
      status('Conclua a fixação, retenção e identificação de todos os componentes.');
      return;
    }
    s.step = 1;
    tab = 'wires';
    actionDone();
    status(
      'Montagem conferida. Consulte a tabela em Material técnico; selecione um fio em Cabos e toque na origem e no destino.',
    );
    log('Montagem mecânica conferida.');
  } else if (s.step === 1) {
    const r = M.inspect(s.wires);
    if (r.missing.length || r.extra.length) {
      status(
        r.missing.length +
          ' conexões pendentes e ' +
          r.extra.length +
          ' divergentes. Consulte o material técnico.',
      );
      return;
    }
    const off = s.wires.filter(w => w[2] !== WIRE_CONTROL_DC).length;
    if (off) log('Atenção: ' + off + ' condutor(es) fora da cor padrão do comando 24 Vcc.');
    if (!s.covers) {
      status('Toque na canaleta para encaixar as tampas após conferir a fiação.');
      return;
    }
    s.step = 2;
    s.verified = true;
    s.tests = [];
    actionDone();
    status('Conexões conferidas. Energize e teste o comando.');
    log('Conexões conferidas.');
  } else if (s.tests.length === 6 && !s.power) {
    status('Prática concluída: seis testes registrados e comando desenergizado.');
    log('Prática concluída.');
    ui.showCompletion(s);
  } else
    status(
      s.tests.length === 6
        ? 'Desenergize o comando para finalizar.'
        : 'Teste partida, retenção, parada, proteção, rearme e retorno da alimentação.',
    );
  redraw();
};
$('reset').onclick = () => {
  actionDone();
  checkpoint();
  ui.resetStats();
  s = {
    ...s,
    mounts: {},
    installed: [],
    wires: [],
    wireMeta: {},
    pending: null,
    held: null,
    selected: null,
    active: null,
    tool: 'hand',
    step: 0,
    power: false,
    k: false,
    start: false,
    stop: false,
    trip: false,
    covers: false,
    tests: [],
    logs: [],
    verified: false,
  };
  status('Nova montagem iniciada. Use Desfazer para recuperar a anterior.');
  redraw();
};
$('undo').onclick = () => {
  if (!undo) return;
  s = { ...undo, power: false, k: false, start: false, stop: false };
  undo = null;
  status('Montagem anterior restaurada, com alimentação desligada.');
  redraw();
};
$('power').onchange = e => {
  actionDone('press');
  s.power = e.target.checked;
  s.start = s.stop = false;
  if (!s.power) s.k = false;
  recalc(s.power ? 'powerOn' : 'powerOff');
  log(s.power ? 'Alimentação ligada.' : 'Alimentação desligada.');
  status(s.power ? 'Comando energizado. Montagem bloqueada.' : 'Comando desenergizado.');
  renderUI();
  scene.rebuild(s);
  updateGuide();
  persist();
};
pulse('start', 'start');
pulse('stop', 'stop');
$('trip').onclick = () => {
  actionDone('press');
  s.trip = true;
  recalc('trip');
  log('Teste do relé.');
  renderUI();
  scene.rebuild(s);
  updateGuide();
  persist();
};
$('rearm').onclick = () => {
  actionDone('press');
  s.trip = false;
  recalc('rearm');
  log('Relé rearmado.');
  renderUI();
  scene.rebuild(s);
  updateGuide();
  persist();
};
window.addEventListener('blur', () => {
  if (s.start || s.stop) {
    s.start = s.stop = false;
    recalc();
    if (ready) redraw();
  }
});
for (const b of document.querySelectorAll('[data-tab]'))
  b.onclick = () => {
    tab = b.dataset.tab;
    $('tray').classList.remove('folded');
    renderUI();
    updateGuide();
  };
$('release').onclick = () => {
  actionDone();
  s.held = s.selected = null;
  s.tool = 'hand';
  status('Ferramenta guardada. Clique diretamente no objeto.');
  redraw();
};
$('fold').onclick = () => $('tray').classList.toggle('folded');
$('doc').onclick = () => reference();
$('logOpen').onclick = () => reference('log');
$('closeRef').onclick = () => {
  $('reference').hidden = true;
  $('lab').classList.remove('reference-open');
};
$('menu').onclick = () => {
  if (matchMedia('(max-width:900px),(max-height:600px)').matches) $('lab').classList.toggle('menu-open');
  else $('lab').classList.toggle('menu-collapsed');
};
$('resources').onclick = e => {
  if (e.target.closest('button') && !e.target.closest('#camCycle, #viewMenu'))
    $('lab').classList.remove('menu-open');
};
$('commandsToggle').onclick = () => {
  const open = $('lab').classList.toggle('commands-open');
  $('commandsToggle').setAttribute('aria-expanded', String(open));
};
$('soundToggle').onclick = () => {
  sounds.enabled = !sounds.enabled;
  sounds.save();
  renderSound();
  if (sounds.enabled) sounds.play('press');
};
function renderSound() {
  $('soundToggle').textContent = sounds.enabled ? 'Sons: ligados' : 'Sons: desligados';
  $('soundToggle').setAttribute('aria-pressed', String(sounds.enabled));
}
renderSound();
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $('lab').requestFullscreen();
  } catch {
    status('Tela cheia não está disponível neste navegador.');
  }
};
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    s.held = s.selected = null;
    s.tool = 'hand';
    $('reference').hidden = true;
    $('lab').classList.remove('reference-open', 'menu-open');
    redraw();
  }
});
try {
  scene = new LabScene($('viewport'), onAction, onHold, status);
  scene.names = names;
  scene.vr = new ImmersiveLab(scene, {
    state: () => s,
    choose,
    draggable: isDraggableItem,
    status,
    unlock: () => sounds.unlock(),
    setCommand,
    referenceLines: () => [
      'Comando 24 Vcc · um condutor por ponto.',
      'X1: +24 V · X2: 0 V · X3: após FT1 · X4: bobina.',
      'Selecione origem e destino; conduza o cabo pelas canaletas.',
      'Prepare A e B: corte, decapagem, terminal, crimpagem, etiqueta.',
      'Insira as pontas; aperte apenas os bornes a parafuso.',
      ...M.required.map(
        (w, i) => 'C' + String(i + 1).padStart(2, '0') + ' · ' + names[w[0]] + ' / ' + names[w[1]],
      ),
      'Teste partida, retenção, parada, proteção, rearme e retorno.',
    ],
  });
  ready = true;
  $('loading').remove();
  redraw();
  ui.maybeShowTutorial();
  if (scene.fallback) status('Modo de compatibilidade 3D · arraste para girar o cenário.');
  if (s.migrated) {
    status(
      'Projeto atualizado: montagem preservada. Monte X1–X4 e refaça os cabos com distribuição e canaletas. A prática anterior foi guardada em backup local.',
    );
    delete s.migrated;
    persist();
  }
} catch (error) {
  $('loading').textContent =
    'Não foi possível iniciar o laboratório. Recarregue a página para tentar novamente.';
  status('Falha na inicialização do cenário 3D.');
  console.error(error);
}
