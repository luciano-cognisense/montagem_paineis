// Tests actual model factories and world-space dragging without a GPU.
const { mkdtempSync, readFileSync, writeFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
(async () => {
  const temp = mkdtempSync(join(tmpdir(), 'panel-drag-'));
  try {
    const files = {
      'cable-trace.js': 'dist/cable-trace.js',
      'environment.js': 'dist/environment.js',
      'weg-models.js': 'dist/weg-models.js',
      'ad-models.js': 'dist/ad-models.js',
      'three.mjs': 'dist/vendor/three.module.js',
      'OrbitControls.mjs': 'dist/vendor/OrbitControls.js',
      'SVGRenderer.mjs': 'dist/vendor/SVGRenderer.js',
      'Projector.mjs': 'dist/vendor/Projector.js',
      'scene.mjs': 'dist/scene.js',
    };
    for (const [name, file] of Object.entries(files)) {
      let source = readFileSync(file, 'utf8')
        .replaceAll("from 'three'", "from './three.mjs'")
        .replaceAll("'./vendor/OrbitControls.js'", "'./OrbitControls.mjs'")
        .replaceAll("'./vendor/SVGRenderer.js'", "'./SVGRenderer.mjs'")
        .replaceAll("'./Projector.js'", "'./Projector.mjs'");
      writeFileSync(join(temp, name), source);
    }
    global.document = {
      createElement() {
        return {
          getContext() {
            return { fillRect() {}, fillText() {} };
          },
        };
      },
    };
    const T = await import(pathToFileURL(join(temp, 'three.mjs'))),
      { LabScene } = await import(pathToFileURL(join(temp, 'scene.mjs')));
    const assert = require('node:assert/strict');
    const lab = Object.create(LabScene.prototype);
    Object.assign(lab, {
      scene: new T.Scene(),
      camera: new T.PerspectiveCamera(42, 1, 0.03, 40),
      controls: { target: new T.Vector3(0, 1.5, 0), enabled: true },
      dragRoot: new T.Group(),
      ghost: new T.Group(),
      state: { k: false, installed: [] },
      terminals: { kept: true },
      hosts: { kept: true },
      pointer: new T.Vector2(),
      ray: new T.Raycaster(),
      renderer: {
        domElement: {
          getBoundingClientRect() {
            return { left: 0, top: 0, width: 800, height: 800 };
          },
        },
      },
    });
    lab.scene.add(lab.dragRoot);
    lab.camera.position.set(0, 1.5, 3);
    lab.camera.lookAt(0, 1.5, 0);
    lab.camera.updateMatrixWorld(true);
    const count = g => {
      let n = 0;
      g.traverse(o => {
        if (o.isMesh) n++;
      });
      return n;
    };
    for (const id of ['KM1', 'FT1', 'X1', 'X2', 'X3', 'X4']) {
      const installed = new T.Group();
      const terminals = lab.terminals,
        hosts = lab.hosts;
      lab.component(installed, id, new T.Vector3(), { body: true });
      lab.terminals = terminals;
      lab.hosts = hosts;
      lab.beginPartDrag('body:' + id);
      assert.equal(count(lab.dragRoot), count(installed));
      assert.equal(lab.terminals, terminals);
      assert.equal(lab.hosts, hosts);
      lab.movePartDrag({ clientX: 500, clientY: 300 });
      const point = lab.dragRoot.position.clone().project(lab.camera);
      assert.ok(Math.abs(point.x - 0.25) < 1e-6 && Math.abs(point.y - 0.25) < 1e-6);
      assert.equal(lab.visibleObject(lab.dragRoot.children[0]), false);
      lab.endPartDrag();
      assert.equal(lab.dragRoot.children.length, 0);
      assert.equal(lab.controls.enabled, true);
    }
    for (const id of ['body:S0', 'body:S1', 'flange', 'NA', 'NF', 'label:KM1', 'ferrule']) {
      lab.beginPartDrag(id);
      assert.ok(count(lab.dragRoot) > 0, id);
      lab.endPartDrag();
    }
    lab.ductCovers = [];
    const duct = new T.Group();
    lab.duct(duct, 0, 0, 0.075, 1.72);
    assert.ok(count(duct) < 15, 'Static duct teeth are batched for headset rendering');
    assert.equal(lab.ductCovers.length, 1);
    assert.equal(lab.ductCovers[0].visible, false);
    lab.ductCovers[0].visible = true;
    assert.equal(duct.children[0].userData.action.kind, 'route');
    lab.cab = new T.Group();
    lab.cab.scale.setScalar(0.4);
    lab.cab.position.set(0.196,0.619,0.364);
    lab.scene.add(lab.cab);
    lab.component(lab.cab,'X3',new T.Vector3(-0.52,0.9775,0.01),{body:true});
    lab.component(lab.cab,'FT1',new T.Vector3(-0.43,1.997,0.016),{body:true});
    lab.scene.updateMatrixWorld(true);
    const route = lab.routePoints('F96','X3_0');
    assert.equal(route[1].y,1.12);
    assert.equal(route[1].x,route[0].x);
    assert.ok(route.every(p=>p.x>-1 && p.x<0),'No detour to side ducts');
    for(let i=0;i<6;i++) assert.ok(lab.terminals['X3_'+i].children.some(m=>m.userData.driverSeat));
    const old = lab.routePoints('F96','X3_0',0,true);
    assert.ok(lab.resolveCablePath('F96','X3_0',0,[{edge:'route-0',t:0},{edge:'route-0',t:1}])[1].distanceTo(old[1])<1e-6);
    console.log(
      'Modelos de arraste verificados: geometria compartilhada, projeção do cursor, limpeza e preservação de bornes/peças.',
    );
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
