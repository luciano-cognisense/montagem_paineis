const { mkdtempSync, readFileSync, writeFileSync, rmSync } = require('node:fs'),
  { tmpdir } = require('node:os'),
  { join } = require('node:path'),
  { pathToFileURL } = require('node:url'),
  assert = require('node:assert/strict');
(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'panel-vr-'));
  try {
    for (const name of ['xr-input', 'vr', 'cable-trace'])
      writeFileSync(
        join(dir, name + '.mjs'),
        readFileSync('dist/' + name + '.js', 'utf8')
          .replace("from 'three'", "from './three.mjs'")
          .replace("'./xr-input.js'", "'./xr-input.mjs'"),
      );
    writeFileSync(join(dir, 'three.mjs'), readFileSync('dist/vendor/three.module.js'));
    const T = await import(pathToFileURL(join(dir, 'three.mjs'))),
      { ImmersiveLab } = await import(pathToFileURL(join(dir, 'vr.mjs'))),
      { rayProjection, validDrop } = await import(pathToFileURL(join(dir, 'xr-input.mjs'))),
      { CableTrace } = await import(pathToFileURL(join(dir, 'cable-trace.mjs')));
    assert.deepEqual(rayProjection([0, 0, 2], [0, 0, -1])([0, 0, 0]), [0, 0]);
    assert.equal(rayProjection([0, 0, 2], [0, 0, -1])([0, 0, 3]), null);
    assert.ok(validDrop('body:X1', { kind: 'slot', id: 'X1' }));
    assert.ok(!validDrop('body:X1', { kind: 'slot', id: 'X2' }));
    const edges = [
        { id: 'a', a: [0, 0, 0], b: [0, 0.5, 0], duct: true },
        { id: 'b', a: [0, 0.5, 0], b: [0.5, 0.5, 0], duct: true, destination: true },
      ],
      trace = new CableTrace(),
      origin = [0, 0, 2];
    let result;
    for (let j = 0; j <= 100; j++) {
      const target = j <= 50 ? [0, j / 100, 0] : [(j - 50) / 100, 0.5, 0],
        direction = target.map((n, i) => n - origin[i]);
      result = trace.advance([0, 0], edges, rayProjection(origin, direction), 25);
    }
    assert.ok(result.complete, 'World-space controller ray completes a continuous route');
    const nodes = {};
    const node = id =>
      (nodes[id] ??= {
        textContent: id,
        innerText: id,
        disabled: false,
        classList: { add() {}, remove() {} },
        querySelectorAll() {
          return [];
        },
        click() {},
        dispatchEvent() {},
      });
    global.document = {
      getElementById: node,
      createElement() {
        return {
          getContext() {
            return {
              fillRect() {},
              fillText() {},
              measureText(s) {
                return { width: s.length * 17 };
              },
            };
          },
        };
      },
    };
    global.window = { isSecureContext: true };
    Object.defineProperty(global, 'navigator', {
      value: { xr: { isSessionSupported: async () => true } },
      configurable: true,
    });
    const xr = new T.EventDispatcher();
    xr.getController = () => new T.Group();
    xr.setReferenceSpaceType = () => {};
    xr.setFoveation = () => {};
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera();
    camera.position.set(3, 2, 4);
    const controls = { target: new T.Vector3(0, 1, 0), enabled: true, update() {} };
    let actions = [],
      state = { power: false, tests: [], held: null };
    const lab = {
      scene,
      camera,
      controls,
      renderer: { xr, shadowMap: { enabled: true } },
      ghost: new T.Group(),
      endPartDrag() {},
      onAction(a) {
        actions.push(a);
      },
      onHold() {
        return false;
      },
      visibleObject() {
        return true;
      },
    };
    const vr = new ImmersiveLab(lab, {
      state: () => state,
      status() {},
      unlock() {},
      setCommand() {},
      referenceLines: () => [],
    });
    vr.start();
    assert.ok(vr.active);
    assert.equal(controls.enabled, false);
    assert.deepEqual(vr.rig.position.toArray(), [-0.15, 0, 2.45]);
    assert.equal(camera.parent, vr.rig);
    assert.equal(vr.controllers[0].controller.parent, vr.rig);
    assert.equal(lab.renderer.shadowMap.enabled, false);
    vr.view('panel');
    assert.deepEqual(vr.rig.position.toArray(), [-0.5, 0, 1.25]);
    const c = vr.controllers[0];
    c.source = {};
    const hit = {
      action: { kind: 'mount', id: 'FT1', op: 'screw', index: 0 },
      point: new T.Vector3(0, 1, 0),
      object: new T.Group(),
      distance: 1,
    };
    vr.pick = () => hit;
    lab.placeDriver = () => {};
    lab.onHold = () => true;
    vr.press(c);
    assert.equal(c.gesture.kind, 'tighten');
    const before = actions.length;
    vr.release(c, true);
    assert.equal(actions.length, before, 'Interrupted tightening does not apply an action');
    vr.press(c);
    c.gesture.start = 0;
    vr.update(1000);
    assert.equal(actions.at(-1), hit.action);
    const after = actions.length;
    vr.update(1100);
    assert.equal(actions.length, after, 'A sustained trigger completes only once');
    vr.release(c);
    lab.onHold = () => false;
    state.power = true;
    vr.pick = () => ({ ...hit, action: { kind: 'button', id: 'S1' } });
    const commands = [];
    vr.api.setCommand = (...args) => commands.push(args);
    vr.press(c);
    vr.release(c);
    assert.deepEqual(
      commands,
      [
        ['start', true],
        ['start', false],
      ],
      'A real press/release operates the contact',
    );
    state.power = false;
    c.source = {};
    c.gesture = { kind: 'trace' };
    c.pressed = true;
    lab.traceSession = { tracker: trace };
    vr.release(c);
    assert.equal(actions.at(-1).kind, 'tracePause');
    assert.equal(c.pressed, false);
    vr.stop();
    assert.equal(vr.active, false);
    assert.equal(controls.enabled, true);
    assert.deepEqual(camera.position.toArray(), [3, 2, 4]);
    assert.equal(lab.renderer.shadowMap.enabled, true);
    assert.equal(vr.root.visible, false);
    console.log(
      'VR: raios 3D, trajeto contínuo, encaixes, rig compartilhado, sessão, pausa, restauração de câmera e sombras verificados.',
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
