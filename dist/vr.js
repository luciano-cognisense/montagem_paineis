import * as T from 'three';
import { rayProjection, validDrop } from './xr-input.js';
const $ = id => document.getElementById(id);
const dispose = root => {
  for (const c of [...root.children]) {
    root.remove(c);
    c.traverse(o => {
      o.geometry?.dispose();
      if (o.material) {
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
  }
};
function wrap(ctx, text, width) {
  const lines = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/)) {
      if (ctx.measureText(line + ' ' + word).width > width && line) {
        lines.push(line);
        line = word;
      } else line += (line ? ' ' : '') + word;
    }
    lines.push(line);
  }
  return lines;
}
export class ImmersiveLab {
  constructor(lab, api) {
    this.lab = lab;
    this.api = api;
    this.active = false;
    this.controllers = [];
    this.page = 0;
    this.referencePage = 0;
    this.reference = false;
    this.root = new T.Group();
    this.root.visible = false;
    lab.scene.add(this.root);
    this.board = new T.Group();
    this.board.position.set(1.5, 1.65, 0.72);
    this.root.add(this.board);
    this.raycaster = new T.Raycaster();
    this.matrix = new T.Matrix4();
    this.dot = new T.Mesh(
      new T.SphereGeometry(0.009, 10, 8),
      new T.MeshBasicMaterial({ color: '#f7d67a', depthTest: false }),
    );
    this.dot.visible = false;
    this.dot.renderOrder = 100;
    this.root.add(this.dot);
    this.hint = new T.Mesh(
      new T.SphereGeometry(0.022, 12, 8),
      new T.MeshBasicMaterial({ color: '#f7d67a', transparent: true, opacity: 0.65, depthTest: false }),
    );
    this.hint.visible = false;
    this.root.add(this.hint);
    const button = $('enterVR');
    button.onclick = () => this.enter();
    this.checkSupport();
    if (lab.fallback) return;
    this.rig = new T.Group();
    lab.scene.add(this.rig);
    this.rig.add(lab.camera);
    const xr = lab.renderer.xr;
    xr.enabled = true;
    xr.setReferenceSpaceType('local-floor');
    for (let i = 0; i < 2; i++) {
      const controller = xr.getController(i),
        beam = new T.Line(
          new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3(0, 0, -1)]),
          new T.LineBasicMaterial({ color: i ? '#9cd9e5' : '#e9cc7c' }),
        );
      beam.scale.z = 3;
      controller.add(beam);
      this.rig.add(controller);
      const c = { controller, beam, pressed: false, gesture: null, source: null };
      this.controllers.push(c);
      controller.addEventListener('connected', e => {
        c.source = e.data;
      });
      controller.addEventListener('disconnected', () => {
        this.release(c, true);
        c.source = null;
      });
      controller.addEventListener('selectstart', () => this.press(c));
      controller.addEventListener('selectend', () => this.release(c));
    }
    xr.addEventListener('sessionstart', () => this.start());
    xr.addEventListener('sessionend', () => this.stop());
  }
  async checkSupport() {
    const b = $('enterVR');
    if (this.lab.fallback || !window.isSecureContext || !navigator.xr) {
      b.disabled = true;
      b.title = 'VR exige WebGL, HTTPS e navegador com WebXR.';
      return;
    }
    try {
      const supported = await navigator.xr.isSessionSupported('immersive-vr');
      b.disabled = !supported;
      b.title = supported
        ? 'Entrar no ambiente com os controles do headset'
        : 'Nenhum headset VR disponível neste navegador';
    } catch {
      b.disabled = true;
      b.title = 'Não foi possível verificar o acesso ao headset.';
    }
  }
  async enter() {
    if (this.active) return;
    const b = $('enterVR');
    b.disabled = true;
    try {
      this.api.unlock();
      const session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor'],
      });
      session.addEventListener('visibilitychange', () => {
        if (session.visibilityState !== 'visible') for (const c of this.controllers) this.release(c, true);
      });
      try {
        await this.lab.renderer.xr.setSession(session);
      } catch (e) {
        await session.end();
        throw e;
      }
    } catch (e) {
      this.api.status(
        e.name === 'NotAllowedError'
          ? 'A entrada em VR não foi autorizada. Tente novamente pelo botão Entrar em VR.'
          : 'Não foi possível iniciar VR. Confira o headset e o suporte a WebXR no navegador.',
      );
    } finally {
      this.checkSupport();
    }
  }
  start() {
    const l = this.lab;
    this.saved = {
      position: l.camera.position.clone(),
      quaternion: l.camera.quaternion.clone(),
      target: l.controls.target.clone(),
      shadows: l.renderer.shadowMap.enabled,
    };
    this.active = true;
    for (const c of this.controllers) {
      c.hit = null;
      c.lastPick = 0;
      c.pressed = false;
      c.gesture = null;
    }
    this.root.visible = true;
    l.controls.enabled = false;
    l.renderer.shadowMap.enabled = false;
    l.renderer.xr.setFoveation(1);
    this.rig.position.set(-0.15, 0, 2.45);
    l.camera.position.set(0, 0, 0);
    l.camera.quaternion.identity();
    this.reference = false;
    this.signature = '';
    this.page = 0;
    this.api.status(
      'VR: aponte e pressione o gatilho. Segure para mover peças, apertar parafusos ou conduzir o cabo.',
    );
    $('lab').classList.add('in-vr');
    this.refresh();
  }
  stop() {
    for (const c of this.controllers) this.release(c, true);
    this.active = false;
    this.root.visible = false;
    this.lab.endPartDrag();
    this.lab.ghost.visible = false;
    this.lab.animatingTool = null;
    if (this.saved) {
      this.rig.position.set(0, 0, 0);
      this.lab.camera.position.copy(this.saved.position);
      this.lab.camera.quaternion.copy(this.saved.quaternion);
      this.lab.controls.target.copy(this.saved.target);
      this.lab.renderer.shadowMap.enabled = this.saved.shadows;
    }
    this.lab.controls.enabled = true;
    this.lab.controls.update();
    $('lab').classList.remove('in-vr');
    this.lab.dirty = true;
    this.api.status('Modo VR encerrado. A montagem foi preservada.');
    this.checkSupport();
  }
  panelText(text, x, y, w, h, { size = 34, bg = '#17343f', color = '#edf5f5', command = null } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = Math.max(64, Math.round((1024 * h) / w));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = color;
    ctx.font = `${size}px Arial`;
    ctx.textBaseline = 'top';
    let yy = 20;
    for (const line of wrap(ctx, text, 984)) {
      ctx.fillText(line, 20, yy);
      yy += size * 1.27;
    }
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }),
    );
    mesh.position.set(x, y, 0.01);
    if (command) mesh.userData.vrCommand = command;
    this.board.add(mesh);
    return mesh;
  }
  button(text, command, x, y, w = 0.36, h = 0.085) {
    return this.panelText(text, x, y, w, h, { size: 62, bg: '#355a66', command });
  }
  refresh() {
    const state = this.api.state(),
      items = [...$('items').querySelectorAll('button')].filter(b => !b.disabled),
      names = items.map(b => [b.dataset.item, b.innerText]);
    const sig = JSON.stringify([
      $('stage').textContent,
      $('instruction').textContent,
      $('status').textContent,
      $('hand').textContent,
      $('hint').textContent,
      names,
      this.page,
      this.reference,
      this.referencePage,
      state.power,
      state.trip,
      state.tests,
    ]);
    if (sig === this.signature) return;
    this.signature = sig;
    dispose(this.board);
    this.panelText('LABORATÓRIOS DIGITAIS · VR', 0, 0.67, 1.18, 0.09, { size: 44 });
    if (this.reference) {
      const lines = this.api.referenceLines();
      const total = Math.ceil(lines.length / 8);
      this.referencePage = Math.min(this.referencePage, Math.max(0, total - 1));
      this.panelText(
        'Material técnico · ' +
          (this.referencePage + 1) +
          '/' +
          total +
          '\n' +
          lines.slice(this.referencePage * 8, (this.referencePage + 1) * 8).join('\n'),
        0,
        0.18,
        1.18,
        0.84,
        { size: 36 },
      );
      this.button('Anterior', 'refPrevious', -0.4, -0.32);
      this.button('Próxima', 'refNext', 0, -0.32);
      this.button('Voltar', 'reference', 0.4, -0.32);
    } else {
      this.panelText($('stage').textContent + '\n' + $('instruction').textContent, 0, 0.43, 1.18, 0.34, {
        size: 34,
      });
      for (const [i, [name, tab]] of [
        ['Componentes', 'parts'],
        ['Ferramentas', 'tools'],
        ['Cabos', 'wires'],
      ].entries())
        this.button(name, 'tab:' + tab, (i - 1) * 0.4, 0.2);
      const total = Math.max(1, Math.ceil(items.length / 6));
      this.page = Math.min(this.page, total - 1);
      items.slice(this.page * 6, this.page * 6 + 6).forEach((b, i) => {
        this.button(
          b.innerText.replaceAll('\n', ' '),
          'item:' + b.dataset.item,
          ((i % 3) - 1) * 0.4,
          0.075 - Math.floor(i / 3) * 0.13,
          0.37,
          0.11,
        );
      });
      this.button('Anterior', 'previous', -0.4, -0.2);
      this.panelText(this.page + 1 + ' / ' + total, 0, -0.2, 0.36, 0.085, { size: 70 });
      this.button('Próximos', 'next', 0.4, -0.2);
      this.button($('hint').textContent, 'hint', -0.4, -0.31);
      this.button('Guardar', 'release', 0, -0.31);
      this.button('Verificar etapa', 'verify', 0.4, -0.31);
      this.button(state.power ? 'Desenergizar' : 'Ligar 24 V', 'power', -0.4, -0.42);
      this.button('Teste do relé', 'trip', 0, -0.42);
      this.button('Rearmar', 'rearm', 0.4, -0.42);
      this.button('Material técnico', 'reference', -0.4, -0.53);
      this.button('Recomeçar cabo', 'restartRoute', 0, -0.53);
      this.button('Porta', 'door', 0.4, -0.53);
    }
    this.panelText($('hand').textContent + '\n' + $('status').textContent, 0, -0.69, 1.18, 0.23, {
      size: 32,
      bg: '#24434d',
    });
    this.button('Painel', 'view:panel', -0.4, -0.87);
    this.button('Bancada', 'view:bench', 0, -0.87);
    this.button('Porta / verso', 'view:door', 0.4, -0.87);
    this.button('Posição inicial', 'view:home', -0.4, -0.98);
    this.button('Recentralizar', 'recenter', 0, -0.98);
    this.button('Sair de VR', 'exit', 0.4, -0.98);
    this.panelText(
      'Gatilho: pegar / operar · Segure: mover / apertar / passar cabo\nSolte para pausar o cabo. Mire na ponta para retomar.',
      0,
      -1.1,
      1.18,
      0.13,
      { size: 30 },
    );
  }
  ray(c) {
    c.controller.updateWorldMatrix(true, false);
    const origin = c.controller.getWorldPosition(new T.Vector3()),
      direction = new T.Vector3(0, 0, -1).applyQuaternion(
        c.controller.getWorldQuaternion(new T.Quaternion()),
      );
    this.raycaster.set(origin, direction);
    return this.raycaster.ray;
  }
  pick(c) {
    const l = this.lab;
    l.scene.updateMatrixWorld(true);
    this.ray(c);
    const hits = this.raycaster.intersectObjects(l.scene.children, true);
    for (const h of hits) {
      const obj = h.object;
      if (!obj.isMesh || obj === this.dot || obj === this.hint || !l.visibleObject(obj)) continue;
      let o = obj;
      while (o && !o.userData.vrCommand && !o.userData.action) o = o.parent;
      if (o?.userData.vrCommand) return { ...h, command: o.userData.vrCommand };
      if (o?.userData.action) return { ...h, action: o.userData.action, object: o };
      return null;
    }
    return null;
  }
  pulse(c) {
    try {
      c.source?.gamepad?.hapticActuators?.[0]?.pulse(0.25, 35)?.catch(() => {});
    } catch {}
  }
  command(cmd, c) {
    if (cmd === 'exit') {
      this.lab.renderer.xr.getSession()?.end();
      return;
    }
    if (cmd === 'recenter') {
      this.recenter();
      return;
    }
    if (cmd.startsWith('view:')) {
      this.view(cmd.slice(5));
      return;
    }
    if (cmd === 'reference') {
      this.reference = !this.reference;
      this.referencePage = 0;
    } else if (cmd === 'refNext') this.referencePage++;
    else if (cmd === 'refPrevious') this.referencePage = Math.max(0, this.referencePage - 1);
    else if (cmd === 'next') this.page++;
    else if (cmd === 'previous') this.page = Math.max(0, this.page - 1);
    else if (cmd.startsWith('tab:')) {
      document.querySelector('[data-tab="' + cmd.slice(4) + '"]').click();
      this.page = 0;
    } else if (cmd.startsWith('item:')) {
      const item = cmd.slice(5);
      this.api.choose(item);
      if (this.api.draggable(item) && this.api.state().held === item) {
        this.lab.beginPartDrag(item);
        c.gesture = { kind: 'part', item, distance: 0.65 };
      }
      return;
    } else if (cmd === 'power') {
      const b = $('power');
      b.checked = !b.checked;
      b.dispatchEvent(new Event('change', { bubbles: true }));
    } else $(cmd)?.click();
    this.refresh();
  }
  press(c) {
    if (!this.active || this.controllers.some(other => other !== c && other.pressed)) return;
    c.pressed = true;
    this.api.unlock();
    const l = this.lab,
      ray = this.ray(c),
      trace = l.traceSession;
    if (trace) {
      const edges = l.traceEdges(),
        head = l.cab.localToWorld(new T.Vector3(...trace.tracker.head(edges))),
        project = rayProjection(ray.origin.toArray(), ray.direction.toArray()),
        p = project(head.toArray());
      if (p && Math.hypot(...p) < 40) {
        c.gesture = { kind: 'trace' };
        this.pulse(c);
        return;
      }
    }
    const h = this.pick(c);
    if (!h) return;
    if (h.command) {
      this.command(h.command, c);
      this.pulse(c);
      return;
    }
    if (l.onHold(h.action)) {
      l.placeDriver(h);
      c.gesture = { kind: 'tighten', hit: h, start: performance.now() };
      l.workPoint = h.point.clone();
      l.animatingTool = performance.now();
      this.pulse(c);
      return;
    }
    if (h.action?.kind === 'button' && this.api.state().power) {
      const prop = h.action.id === 'S0' ? 'stop' : 'start';
      this.api.setCommand(prop, true);
      c.gesture = { kind: 'button', prop };
      return;
    }
    l.onAction(h.action, false);
    this.pulse(c);
    this.refresh();
  }
  release(c, cancel = false) {
    const g = c.gesture;
    c.gesture = null;
    c.pressed = false;
    if (!g) return;
    const l = this.lab;
    if (g.kind === 'button') this.api.setCommand(g.prop, false);
    if (g.kind === 'tighten') {
      l.animatingTool = null;
      l.ghost.visible = false;
      if (!g.done)
        this.api.status('Aperto interrompido. Aponte no parafuso e mantenha o gatilho pressionado.');
    }
    if (g.kind === 'part') {
      const h = cancel ? null : this.pick(c);
      l.endPartDrag();
      if (h?.action && validDrop(g.item, h.action, this.api.state().pending?.code)) l.onAction(h.action);
      else if (!cancel)
        this.api.status('Peça selecionada. Aponte no encaixe e pressione o gatilho para posicionar.');
    }
    if (g.kind === 'trace' && l.traceSession) {
      l.onAction({
        kind: 'tracePause',
        path: l.traceSession.tracker.path.map(p => ({ ...p })),
        usedDuct: l.traceSession.tracker.usedDuct,
      });
      this.api.status('Percurso pausado. Mire na ponta e segure o gatilho para retomar.');
    }
    l.controls.enabled = !this.active;
    this.refresh();
  }
  view(mode) {
    if (this.controllers.some(c => c.gesture)) {
      this.api.status('Solte a peça ou o cabo antes de mudar de posição.');
      return;
    }
    const positions = {
      home: [-0.15, 0, 2.45],
      panel: [-0.5, 0, 1.25],
      bench: [0, 0, 1.65],
      door: [1.55, 0, 2.25],
    };
    this.rig.position.set(...positions[mode]);
  }
  recenter() {
    if (this.controllers.some(c => c.gesture)) return;
    const l = this.lab,
      head = l.renderer.xr.getCamera().getWorldPosition(new T.Vector3());
    this.rig.position.x += -0.15 - head.x;
    this.rig.position.z += 2.45 - head.z;
    this.api.status('Posição recentralizada diante do painel.');
  }
  update(time) {
    if (!this.active) return;
    const l = this.lab;
    this.dot.visible = false;
    l.ghost.visible = false;
    for (const c of this.controllers) {
      if (!c.source) continue;
      const g = c.gesture,
        ray = this.ray(c);
      if (time - (c.lastPick || 0) > 35) {
        c.lastPick = time;
        c.hit = this.pick(c);
      }
      const h = c.hit;
      c.beam.scale.z = h ? Math.min(4, h.distance) : 3;
      if (h) {
        this.dot.position.copy(h.point);
        this.dot.visible = true;
      }
      if (g?.kind === 'part') {
        l.dragRoot.position.copy(ray.at(g.distance, new T.Vector3()));
        l.dragRoot.quaternion.copy(c.controller.getWorldQuaternion(new T.Quaternion()));
        if (h?.action && validDrop(g.item, h.action, this.api.state().pending?.code)) {
          l.dragRoot.position.copy(h.point);
          l.dragRoot.quaternion.copy(h.object.getWorldQuaternion(new T.Quaternion()));
        }
      }
      if (g?.kind === 'tighten' && !g.done) {
        l.placeDriver(g.hit);
        this.dot.scale.setScalar(1 + Math.min(1, (time - g.start) / 850));
        if (!h?.action || JSON.stringify(h.action) !== JSON.stringify(g.hit.action)) {
          this.release(c, true);
          continue;
        }
        if (time - g.start >= 850) {
          g.done = true;
          l.animatingTool = null;
          l.ghost.visible = false;
          l.onAction(g.hit.action, true);
          this.pulse(c);
        }
      }
      if (g?.kind === 'trace' && l.traceSession) {
        const t = l.traceSession,
          project = rayProjection(ray.origin.toArray(), ray.direction.toArray()),
          result = t.tracker.advance([0, 0], l.traceEdges(), p => project(l.cab.localToWorld(new T.Vector3(...p)).toArray()), 18);
        if (result.accepted && time - (this.lastTraceDraw || 0) > 40) {
          this.lastTraceDraw = time;
          l.drawTrace();
        }
        if (result.complete) {
          const path = t.tracker.path.map(p => ({ ...p }));
          c.gesture = null;
          l.traceSession = null;
          l.onAction({ kind: 'traceComplete', path });
          this.pulse(c);
        }
      }
      if (
        !g &&
        !this.controllers.some(other => other.gesture) &&
        h?.action &&
        l.toolId !== 'hand' &&
        l.toolId !== 'wire'
      ) {
        if (l.toolId === 'driver' && l.onHold(h.action)) l.placeDriver(h);
        else if (l.toolId !== 'driver') {
          l.ghost.position.copy(h.point);
          l.ghost.quaternion.copy(c.controller.getWorldQuaternion(new T.Quaternion()));
          l.ghost.visible = true;
        }
      }
    }
    this.hint.visible = false;
    if (l.hintAction) {
      l.scene.traverse(o => {
        const a = o.userData.action;
        if (!this.hint.visible && a && Object.entries(l.hintAction).every(([k, v]) => a[k] === v)) {
          o.getWorldPosition(this.hint.position);
          this.hint.visible = true;
        }
      });
    }
    if (!this.controllers.some(c => c.gesture?.kind === 'tighten')) this.dot.scale.setScalar(1);
    if (time - (this.lastUI || 0) > 120) {
      this.lastUI = time;
      this.refresh();
    }
  }
}
