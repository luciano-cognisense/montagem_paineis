/* Camadas de interface do laboratório: objetivo, tutorial, conclusão, avisos, FPS e menu lateral. */
const $ = id => document.getElementById(id);
const P = () => window.PanelProgress;
const STATS_KEY = 'painel-industrial-3d-sessao';
const TUTORIAL_KEY = 'painel-industrial-3d-tutorial-visto';

const svg = body => `<svg viewBox="0 0 300 160" role="img" aria-hidden="true" class="tut-art">${body}</svg>`;
const ART = {
  welcome: svg(
    '<rect x="70" y="14" width="160" height="132" rx="6" fill="#cfd6db" stroke="#8a97a0" stroke-width="3"/>' +
      '<rect x="84" y="28" width="132" height="22" fill="#f4f6f7" stroke="#aab4bb"/><rect x="84" y="58" width="132" height="22" fill="#f4f6f7" stroke="#aab4bb"/><rect x="84" y="88" width="132" height="22" fill="#f4f6f7" stroke="#aab4bb"/>' +
      '<circle cx="104" cy="128" r="7" fill="#1aa3c0"/><circle cx="130" cy="128" r="7" fill="#35c26b"/><circle cx="156" cy="128" r="7" fill="#e5a93a"/>',
  ),
  camera: svg(
    '<rect x="20" y="16" width="130" height="128" rx="8" fill="#eef1f3" stroke="#8a97a0" stroke-width="3"/>' +
      '<path d="M85 40v30M70 55h30" stroke="#1aa3c0" stroke-width="4" stroke-linecap="round"/>' +
      '<rect x="190" y="30" width="56" height="86" rx="28" fill="#2d2d2d"/><path d="M190 70h56M218 30v40" stroke="#8a97a0" stroke-width="3"/><rect x="212" y="40" width="12" height="22" rx="6" fill="#1aa3c0"/>',
  ),
  tray: svg(
    '<rect x="20" y="70" width="260" height="74" rx="12" fill="#2d2d2d" stroke="#1aa3c0" stroke-width="4"/>' +
      [0, 1, 2, 3]
        .map(
          i =>
            `<rect x="${36 + i * 62}" y="88" width="50" height="42" rx="6" fill="#e4e8ea" stroke="#1aa3c0" stroke-width="2"/>`,
        )
        .join('') +
      '<path d="M100 20l60 56" stroke="#1aa3c0" stroke-width="4" stroke-dasharray="6 6"/><rect x="82" y="8" width="34" height="26" rx="4" fill="#cfd6db" stroke="#8a97a0" stroke-width="2"/>',
  ),
  wires: svg(
    '<rect x="14" y="20" width="110" height="90" rx="6" fill="#eef1f3" stroke="#8a97a0" stroke-width="3"/><rect x="176" y="20" width="110" height="90" rx="6" fill="#eef1f3" stroke="#8a97a0" stroke-width="3"/>' +
      '<circle cx="110" cy="60" r="7" fill="#2d2d2d"/><circle cx="190" cy="60" r="7" fill="#2d2d2d"/>' +
      '<path d="M110 60C140 130 160 130 190 60" fill="none" stroke="#e5622a" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M40 140h220" stroke="#8a97a0" stroke-width="3" stroke-dasharray="5 5"/>',
  ),
  goal: svg(
    '<rect x="160" y="10" width="130" height="86" rx="14" fill="#f4f6f7" stroke="#8a97a0" stroke-width="3"/><rect x="172" y="22" width="80" height="8" rx="4" fill="#2d2d2d"/><rect x="172" y="40" width="104" height="6" rx="3" fill="#aab4bb"/><rect x="172" y="54" width="90" height="6" rx="3" fill="#aab4bb"/><rect x="172" y="74" width="104" height="6" rx="3" fill="#1aa3c0"/>' +
      '<rect x="14" y="104" width="130" height="40" rx="14" fill="#2d2d2d"/><circle cx="40" cy="124" r="9" fill="none" stroke="#fff" stroke-width="3"/><rect x="58" y="119" width="72" height="9" rx="4" fill="#fff"/>',
  ),
  tests: svg(
    '<rect x="40" y="20" width="220" height="120" rx="10" fill="#eef1f3" stroke="#8a97a0" stroke-width="3"/>' +
      '<rect x="60" y="40" width="64" height="30" rx="6" fill="#2f9e5b"/><rect x="136" y="40" width="64" height="30" rx="6" fill="#c0392b"/>' +
      '<rect x="60" y="84" width="64" height="30" rx="6" fill="#b9c3ca"/><rect x="136" y="84" width="64" height="30" rx="6" fill="#b9c3ca"/><circle cx="232" cy="55" r="10" fill="#35c26b"/>',
  ),
};
const TUTORIAL = [
  {
    art: 'welcome',
    title: 'Bem-vindo ao laboratório',
    sub: 'Montagem de painéis industriais',
    text: 'Você vai montar e fixar os componentes de um comando 24 Vcc, conectar 19 condutores pelo percurso físico e testar o circuito. São três etapas: montagem, ligações e testes.',
  },
  {
    art: 'camera',
    title: 'Ajuste da câmera',
    sub: 'Ver o painel de qualquer ângulo',
    text: 'Computador: arraste com o botão esquerdo para girar, com o direito para mover e use a roda para ampliar. Toque: um dedo gira; dois dedos movem e ampliam. A câmera só se move quando você pede: o botão Alternar visão, no menu, percorre Geral, Painel, Bornes e Bancada.',
  },
  {
    art: 'tray',
    title: 'Bandeja de componentes',
    sub: 'Componentes, Ferramentas e Cabos',
    text: 'Arraste a peça até o encaixe destacado ou selecione-a e toque no local. Use Ferramentas para chave, alicates e decapador. Guardar devolve o item à bandeja.',
  },
  {
    art: 'wires',
    title: 'Cabos e ferramentas',
    sub: 'Do percurso à conexão',
    text: 'Em Cabos, escolha um fio e toque na origem e no destino. Conduza o fio pelas canaletas, prepare as pontas na bancada (corte, decapagem, terminal, crimpagem e etiqueta) e insira nos bornes.',
  },
  {
    art: 'goal',
    title: 'Objetivo e dicas',
    sub: 'Aba à direita',
    text: 'A aba de objetivo mostra a etapa e a subetapa atuais. Dica destaca o próximo ponto na cena. Material técnico traz a tabela de ligações e Verificar etapa confere o que já foi feito.',
  },
  {
    art: 'tests',
    title: 'Comandos e testes',
    sub: 'Energize só no final',
    text: 'Com tudo conferido, ligue a Alimentação 24 Vcc e use Partida, Parada, Teste do relé e Rearmar. Os seis testes registrados concluem a prática.',
  },
];

export function initUI({ getScene, getState, getContext, onReset, toggleDoor }) {
  const stats = { start: Date.now(), errors: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(STATS_KEY));
    if (saved && saved.start) Object.assign(stats, saved);
  } catch {}
  const saveStats = () => {
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch {}
  };

  /* ---------- Objetivo ---------- */
  function update(s) {
    const d = P().describe(s, getContext());
    $('stage').textContent = d.number + '. ' + d.title;
    $('substep').textContent = d.sub;
    $('progress').style.width = d.fraction * 100 + '%';
    $('progressLabel').textContent = d.label;
    return d;
  }
  function setObjectiveOpen(open) {
    const el = $('objective');
    el.classList.toggle('folded', !open);
    $('objFold').setAttribute('aria-expanded', String(open));
    $('objFold').setAttribute('aria-label', open ? 'Recolher objetivo' : 'Expandir objetivo');
    $('objToggle').setAttribute('aria-pressed', String(open));
  }
  $('objFold').onclick = () => setObjectiveOpen($('objective').classList.contains('folded'));
  $('objToggle').onclick = () => setObjectiveOpen($('objective').classList.contains('folded'));
  if (matchMedia('(max-width:1100px), (max-height:600px)').matches) setObjectiveOpen(false);

  /* ---------- Avisos ---------- */
  let toastTimer = 0;
  function toast(message, kind = 'error') {
    const t = $('toast');
    t.textContent = message;
    t.dataset.kind = kind;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), kind === 'error' ? 6500 : 3500);
  }
  function countError() {
    stats.errors += 1;
    saveStats();
  }

  /* ---------- Modais ---------- */
  let lastFocus = null;
  function closeModal() {
    $('modal').hidden = true;
    $('modal').innerHTML = '';
    lastFocus?.focus?.();
  }
  function openModal(html, cls) {
    lastFocus = document.activeElement;
    const m = $('modal');
    m.innerHTML = `<div class="modal-card ${cls || ''}" role="dialog" aria-modal="true">${html}</div>`;
    m.hidden = false;
    m.querySelector('[data-close]')?.addEventListener('click', closeModal);
    m.querySelector('button')?.focus();
    return m.firstElementChild;
  }
  $('modal').addEventListener('pointerdown', e => {
    if (e.target === $('modal')) closeModal();
  });
  document.addEventListener(
    'keydown',
    e => {
      if (e.key === 'Escape' && !$('modal').hidden) {
        closeModal();
        e.stopImmediatePropagation();
      }
    },
    true,
  );

  function showTutorial(page = 0) {
    let i = page;
    const card = openModal('', 'tutorial');
    const render = () => {
      const p = TUTORIAL[i];
      card.innerHTML = `<button class="modal-x" data-close aria-label="Fechar tutorial">×</button>
        <div class="tut-grid"><div class="tut-media">${ART[p.art]}</div>
        <div class="tut-text"><h2>${p.title}</h2><h3>${p.sub}</h3><p>${p.text}</p></div></div>
        <div class="tut-nav"><span class="tut-dots">${TUTORIAL.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</span>
        <button class="round" id="tutPrev" aria-label="Página anterior" ${i === 0 ? 'disabled' : ''}>◀</button>
        <button class="round" id="tutNext" aria-label="${i === TUTORIAL.length - 1 ? 'Concluir tutorial' : 'Próxima página'}">${i === TUTORIAL.length - 1 ? '✓' : '▶'}</button></div>`;
      card.querySelector('[data-close]').onclick = closeModal;
      card.querySelector('#tutPrev').onclick = () => {
        i = Math.max(0, i - 1);
        render();
      };
      card.querySelector('#tutNext').onclick = () => {
        if (i === TUTORIAL.length - 1) closeModal();
        else {
          i += 1;
          render();
        }
      };
      card.querySelector('#tutNext').focus();
    };
    render();
    try {
      localStorage.setItem(TUTORIAL_KEY, '1');
    } catch {}
  }
  function maybeShowTutorial() {
    try {
      if (localStorage.getItem(TUTORIAL_KEY)) return;
    } catch {}
    showTutorial();
  }
  $('tutorial').onclick = () => {
    $('lab').classList.remove('menu-open');
    showTutorial();
  };

  function showCompletion(s) {
    const elapsed = P().formatDuration(Date.now() - stats.start);
    const card = openModal(
      `<button class="modal-x" data-close aria-label="Fechar">×</button>
      <h2>Prática concluída!</h2>
      <div class="done-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
      <p>Parabéns! Você montou o painel, conectou os condutores e validou o comando 24 Vcc.</p>
      <dl class="done-stats"><div><dt>Tempo</dt><dd>${elapsed}</dd></div>
      <div><dt>Ligações</dt><dd>${s.wires.length}</dd></div>
      <div><dt>Testes</dt><dd>${s.tests.length}/6</dd></div>
      <div><dt>Avisos</dt><dd>${stats.errors}</dd></div></dl>
      <p class="done-note">Fique à vontade para reiniciar e montar novamente ou continuar explorando o painel.</p>
      <div class="done-actions"><button id="doneRestart" class="pill">${'⟳'} Reiniciar</button><button data-close class="pill ghost">Continuar explorando</button></div>`,
      'completion',
    );
    card.querySelector('#doneRestart').onclick = () => {
      closeModal();
      onReset();
    };
  }
  function resetStats() {
    stats.start = Date.now();
    stats.errors = 0;
    saveStats();
  }

  /* ---------- Ementa ---------- */
  function openSyllabus(s) {
    const ctx = getContext();
    const d = P().describe(s, ctx);
    const total = ctx.required.length;
    const done1 = s.installed.length === Object.keys(ctx.parts).length;
    const done2 = total - ctx.inspect(s.wires).missing.length === total && s.covers;
    const done3 = s.tests.length === 6;
    const rows = [
      [
        done1,
        '1. ' + P().STAGES[0],
        Object.keys(ctx.parts)
          .map(id => id + ' · ' + ctx.parts[id])
          .join(' · '),
      ],
      [
        done2,
        '2. ' + P().STAGES[1],
        total + ' ligações (C01 a C' + String(total).padStart(2, '0') + '), canaletas e tampas.',
      ],
      [
        done3,
        '3. ' + P().STAGES[2],
        P()
          .TESTS.map(t => t[1])
          .join(' · '),
      ],
    ];
    $('refTitle').textContent = 'Ementa da prática';
    $('refContent').innerHTML =
      `<p>Você está na etapa <b>${d.number}</b> · ${d.label}.</p>` +
      '<ol class="syllabus">' +
      rows
        .map(
          ([ok, t, text], i) =>
            `<li class="${ok ? 'done' : i === d.step ? 'current' : ''}"><b>${ok ? '✓ ' : ''}${t}</b><span>${text}</span></li>`,
        )
        .join('') +
      '</ol><p class="syl-link"><a href="https://painel-industrial-standard-lj.luciano-fpolis.chatgpt.site" target="_blank" rel="noopener">Abrir a versão original (2D)</a></p>';
    $('reference').hidden = false;
    $('lab').classList.add('reference-open');
  }
  $('syllabus').onclick = () => {
    $('lab').classList.remove('menu-open');
    openSyllabus(getState());
  };

  /* ---------- Atalhos do menu ---------- */
  /* Ângulos de visão: o botão abre uma lista; o ângulo atual fica destacado. */
  const VIEW_NAMES = {
    general: 'Visão geral',
    panel: 'Interior do painel',
    distribution: 'Bornes de distribuição',
    bench: 'Bancada',
    cable: 'Percurso do cabo',
  };
  let currentView = 'general';
  const viewMenu = $('viewMenu');
  function renderViewMenu() {
    const st = getState(),
      routing = !!(st.pending && !st.pending.state.routed);
    for (const b of viewMenu.querySelectorAll('[data-view]')) {
      const id = b.dataset.view;
      if (id === 'cable') b.hidden = !routing;
      if (id === 'door') b.textContent = getScene().doorTarget > 0 ? 'Fechar porta' : 'Abrir porta';
      else b.classList.toggle('current', id === currentView);
      b.setAttribute('aria-current', String(id === currentView));
    }
  }
  function setViewMenu(open) {
    if (open) renderViewMenu();
    viewMenu.hidden = !open;
    $('camCycle').classList.toggle('active', open);
    $('camCycle').setAttribute('aria-expanded', String(open));
  }
  $('camCycle').onclick = () => setViewMenu(viewMenu.hidden);
  viewMenu.addEventListener('click', e => {
    const b = e.target.closest('[data-view]');
    if (!b) return;
    const id = b.dataset.view;
    if (id === 'door') {
      toggleDoor();
      renderViewMenu();
      return;
    }
    currentView = id;
    if (id === 'cable') getScene().fitCableRoute();
    else getScene().fit(id);
    toast(VIEW_NAMES[id], 'info');
    setViewMenu(false);
    $('lab').classList.remove('menu-open');
  });
  document.addEventListener('pointerdown', e => {
    if (!viewMenu.hidden && !e.target.closest('.menu-item-wrap')) setViewMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !viewMenu.hidden) setViewMenu(false);
  });
  $('hintMenu').onclick = () => {
    $('hint').click();
    $('lab').classList.remove('menu-open');
  };
  const syncHint = () =>
    $('hintMenu').classList.toggle('active', $('hint').getAttribute('aria-pressed') === 'true');
  new MutationObserver(syncHint).observe($('hint'), { attributes: true, attributeFilter: ['aria-pressed'] });

  /* ---------- FPS ---------- */
  let frames = 0,
    last = performance.now();
  (function tick(now) {
    frames += 1;
    if (now - last >= 1000) {
      $('fps').textContent = 'FPS: ' + Math.round((frames * 1000) / (now - last));
      frames = 0;
      last = now;
    }
    requestAnimationFrame(tick);
  })(last);

  return {
    update,
    toast,
    countError,
    showCompletion,
    resetStats,
    openSyllabus,
    maybeShowTutorial,
    showTutorial,
  };
}
