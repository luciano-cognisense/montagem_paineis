import { CableTrace } from './cable-trace.js';
import * as T from 'three';
import { SVGRenderer, SVGObject } from './vendor/SVGRenderer.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { buildWorkshop } from './environment.js';
import { CWC, RW17, buildWegModel } from './weg-models.js';
import { GCX_FLANGE, GCX_BLOCK, GCX_HEAD, GCX_PILOT, GCX_LAMP, DNT12, PSB24, BFC0 } from './ad-models.js';
let fallbackMode = false;
/* Escala 1:1. O gabinete (cab) vive em unidades de 400 mm (1 unidade = 0,4 m no mundo); os componentes CAD têm
   0,0066 por mm internamente e o grupo de cada um é reduzido a 0,0025 por mm nas três direções (1 mm = 1 mm). */
const CAB_S = 0.4;
const COMP = 0.379;
const DEPTH_FIT = {
  KM1: { k: 1.94, z: 0.0227 },
  FT1: { k: 1.94, z: 0.016 },
  S0: { k: 1.2, z: 0 },
  S1: { k: 1.2, z: 0 },
};
for (const id of ['X1', 'X2', 'X3', 'X4']) DEPTH_FIT[id] = { k: 1.94, z: 0.0028 };
const matCache = new Map(),
  texCache = new Map();
function mat(color, metalness = 0, roughness = 0.58) {
  const key = [color, metalness, roughness].join();
  if (!matCache.has(key))
    matCache.set(
      key,
      fallbackMode
        ? new T.MeshBasicMaterial({ color })
        : new T.MeshStandardMaterial({ color, metalness, roughness }),
    );
  return matCache.get(key);
}
function box(parent, x, y, z, w, h, d, color, metal = 0) {
  const m = new T.Mesh(
    new T.BoxGeometry(
      w,
      h,
      d,
      ...(fallbackMode && Math.max(w, h, d) > 1
        ? [
            Math.min(12, Math.max(1, Math.ceil(w / 0.15))),
            Math.min(12, Math.max(1, Math.ceil(h / 0.15))),
            Math.min(4, Math.max(1, Math.ceil(d / 0.15))),
          ]
        : [1, 1, 1]),
    ),
    mat(color, metal),
  );
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function cyl(parent, x, y, z, r, h, color, axis = 'z', metal = 0.3) {
  const m = new T.Mesh(new T.CylinderGeometry(r, r, h, fallbackMode ? 10 : 24), mat(color, metal));
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function label(parent, text, x, y, z, w = 0.15, h = 0.045, color = '#243f51', bg = '#e4ebee', rotation = 0) {
  const key = [text, color, bg].join('|');
  if (!texCache.has(key)) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = color;
    ctx.font = 'bold 52px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 68, 490);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    texCache.set(key, t);
  }
  const m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: texCache.get(key), side: T.DoubleSide }),
  );
  m.userData.labelMaterial = true;
  m.position.set(x, y, z);
  m.rotation.x = rotation;
  parent.add(m);
  if (fallbackMode) {
    m.material = new T.MeshBasicMaterial({ transparent: true, opacity: 0, side: T.DoubleSide });
    const ns = 'http://www.w3.org/2000/svg',
      node = document.createElementNS(ns, 'g'),
      inner = document.createElementNS(ns, 'g'),
      rect = document.createElementNS(ns, 'rect'),
      t = document.createElementNS(ns, 'text');
    rect.setAttribute('fill', bg);
    rect.setAttribute('x', '-50');
    rect.setAttribute('y', '-13');
    rect.setAttribute('width', '100');
    rect.setAttribute('height', '26');
    t.setAttribute('fill', color);
    t.setAttribute('text-anchor', 'middle');
    t.setAttribute('dominant-baseline', 'central');
    t.setAttribute('font-family', 'Arial,sans-serif');
    t.setAttribute('font-size', '17');
    t.textContent = text;
    inner.append(rect, t);
    node.append(inner);
    const obj = new SVGObject(node);
    obj.userData.svgLabel = { mesh: m, width: w, inner };
    m.add(obj);
  }
  return m;
}
function screw(parent, x, y, z, action, fixed = false, r = 0.016) {
  const base = cyl(parent, x, y, z, r, 0.012, fixed ? '#69a699' : '#afbcc4', 'z', 0.85);
  const a = box(parent, x, y, z + 0.008, r * 1.45, 0.003, 0.003, '#3c5361', 0.6),
    b = box(parent, x, y, z + 0.009, 0.003, r * 1.45, 0.003, '#3c5361', 0.6);
  if (action) {
    base.userData.driverSeat = true;
    base.userData.fixed = fixed;
    base.userData.action = action;
    a.userData.action = action;
    b.userData.action = action;
  }
  return base;
}
function line(parent, points, color, r = 0.006) {
  const pts = points
    .map(p => (p.isVector3 ? p.clone() : new T.Vector3(...p)))
    .filter((p, i, all) => !i || p.distanceTo(all[i - 1]) > 0.0001);
  const curve = new T.CurvePath();
  let cursor = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const before = pts[i - 1],
      corner = pts[i],
      after = pts[i + 1],
      radius = Math.min(0.035, corner.distanceTo(before) * 0.3, corner.distanceTo(after) * 0.3);
    const enter = corner.clone().addScaledVector(before.clone().sub(corner).normalize(), radius),
      leave = corner.clone().addScaledVector(after.clone().sub(corner).normalize(), radius);
    curve.add(new T.LineCurve3(cursor, enter));
    curve.add(new T.QuadraticBezierCurve3(enter, corner, leave));
    cursor = leave;
  }
  curve.add(new T.LineCurve3(cursor, pts.at(-1)));
  const m = new T.Mesh(
    new T.TubeGeometry(curve, Math.max(40, pts.length * 10), r, 6, false),
    mat(color, 0.04, 0.56),
  );
  parent.add(m);
  m.castShadow = true;
  return m;
}

function disposeGroup(g) {
  for (const c of [...g.children]) {
    g.remove(c);
    c.traverse(m => {
      m.geometry?.dispose();
      if (m.userData.labelMaterial || m.userData.affordance) m.material.dispose();
    });
  }
}
// Batch static duct teeth by material: preserve the duct hit target and separate cover.
function batchDuct(group, cover) {
  if (fallbackMode) return;
  const batches = new Map();
  for (const child of group.children) {
    if (!child.isMesh || child === cover || child.userData.action) continue;
    const list = batches.get(child.material) || [];
    list.push(child);
    batches.set(child.material, list);
  }
  for (const [material, meshes] of batches) {
    if (meshes.length < 2) continue;
    const attributes = { position: [], normal: [], uv: [] },
      indices = [];
    let offset = 0;
    for (const mesh of meshes) {
      mesh.updateMatrix();
      const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrix);
      for (const key of Object.keys(attributes)) attributes[key].push(...geometry.attributes[key].array);
      const index =
        geometry.index?.array || Array.from({ length: geometry.attributes.position.count }, (_, i) => i);
      for (const n of index) indices.push(n + offset);
      offset += geometry.attributes.position.count;
      geometry.dispose();
      group.remove(mesh);
      mesh.geometry.dispose();
    }
    const geometry = new T.BufferGeometry();
    for (const [key, values] of Object.entries(attributes))
      geometry.setAttribute(key, new T.Float32BufferAttribute(values, key === 'uv' ? 2 : 3));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    const mesh = new T.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
export class LabScene {
  constructor(container, onAction, onHold, onStatus) {
    this.el = container;
    this.onAction = onAction;
    this.onHold = onHold;
    this.onStatus = onStatus;
    this.scene = new T.Scene();
    this.scene.background = new T.Color('#c2cdd2');
    this.scene.fog = new T.Fog('#c2cdd2', 9, 19);
    this.camera = new T.PerspectiveCamera(42, 1, 0.01, 40);
    this.camera.position.set(2.5, 2.4, 4.4);
    try {
      this.renderer = new T.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      fallbackMode = true;
      this.renderer = new SVGRenderer();
      this.renderer.setQuality('low');
      this.renderer.setPrecision(2);
      this.renderer.sortObjects = true;
      this.renderer.sortElements = true;
    }
    this.fallback = fallbackMode;
    this.dirty = true;
    this.renderer.setPixelRatio?.(Math.min(devicePixelRatio, 1.6));
    if (this.renderer.shadowMap) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    }
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.domElement.dataset.renderer = fallbackMode ? 'compatibility' : 'webgl';
    container.append(this.renderer.domElement);
    this.renderer.domElement.setAttribute(
      'aria-label',
      'Painel elétrico 3D: arraste para girar, use dois dedos para mover e ampliar.',
    );
    this.renderer.domElement.tabIndex = 0;
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(-0.2, 1.36, 0.2);
    this.controls.addEventListener('change', () => (this.dirty = true));
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.12;
    this.controls.maxDistance = 8;
    this.controls.maxPolarAngle = Math.PI * 0.51;
    this.controls.minPolarAngle = 0.12;
    this.controls.enablePan = true;
    this.controls.listenToKeyEvents(window);
    this.ray = new T.Raycaster();
    this.pointer = new T.Vector2();
    this.doorAngle = 2.48;
    this.doorTarget = 2.48;
    this.terminals = {};
    this.hosts = {};
    this.lights = [];
    this.animatingTool = null;
    this.scene.add(new T.HemisphereLight('#eef5fb', '#7d8a90', 1.45));
    if (fallbackMode) this.scene.add(new T.AmbientLight('#ffffff', 0.5));
    const sun = new T.DirectionalLight('#fff4e3', fallbackMode ? 0.7 : 3.1);
    sun.position.set(-3, 6, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    sun.shadow.camera.left = -4;
    sun.shadow.camera.right = 4;
    sun.shadow.camera.top = 4;
    sun.shadow.camera.bottom = -3;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);
    const fill = new T.DirectionalLight('#bedff4', fallbackMode ? 0.25 : 1.2);
    fill.position.set(4, 3, 1);
    this.scene.add(fill);
    this.hintMarker = document.createElement('div');
    this.hintMarker.className = 'scene-hint';
    this.hintMarker.hidden = true;
    this.hintMarker.innerHTML = '<span></span><b>Toque aqui</b>';
    container.append(this.hintMarker);
    this.ductCovers = [];
    this.cab = new T.Group();
    this.cab.position.set(0.196, 0.619, 0.364);
    this.cab.scale.setScalar(CAB_S);
    this.scene.add(this.cab);
    this.staticScene();
    this.fit('general');
    this.main = new T.Group();
    this.cab.add(this.main);
    this.doorParts = new T.Group();
    this.door.add(this.doorParts);
    this.wireRoot = new T.Group();
    this.cab.add(this.wireRoot);
    this.dragRoot = new T.Group();
    this.dragRoot.scale.setScalar(CAB_S);
    this.scene.add(this.dragRoot);
    this.ghost = new T.Group();
    this.ghost.scale.setScalar(CAB_S);
    this.scene.add(this.ghost);
    this.tightenMarker = document.createElement('div');
    this.tightenMarker.className = 'tighten-marker';
    this.tightenMarker.hidden = true;
    this.tightenMarker.innerHTML = '<span></span><b></b>';
    container.append(this.tightenMarker);
    this.traceRoot = new T.Group();
    this.cab.add(this.traceRoot);
    this.traceBadge = document.createElement('div');
    this.traceBadge.className = 'cable-head';
    this.traceBadge.hidden = true;
    this.traceBadge.textContent = 'Pegue a ponta';
    container.append(this.traceBadge);
    this.bindTrace();
    this.bind();
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    if (this.fallback) this.animate();
    else this.renderer.setAnimationLoop(time => this.animate(time));
  }
  staticScene() {
    const w = this.scene,
      s = this.cab;
    if (!fallbackMode) {
      /* Oficina completa: sala, piso, parede, bancadas e luminárias (environment.js). */
      this.workshop = buildWorkshop({ scene: w, box, cyl, mat });
      this.controls.minAzimuthAngle = -Math.PI * 0.46;
      this.controls.maxAzimuthAngle = Math.PI * 0.46;
      this.scene.background = new T.Color('#dfe5e8');
      this.scene.fog = new T.Fog('#dfe5e8', 14, 30);
    }
    /* Bancada de montagem: tampo 1800 × 900 × 40 mm a 0,90 m do piso, estrutura de aço. */
    box(w, 0, 0.88, 0.7, 1.8, 0.04, 0.9, '#cfd6d9', 0.1);
    for (const x of [-0.82, 0.82])
      for (const z of [0.3, 1.1]) box(w, x, 0.43, z, 0.05, 0.86, 0.05, '#4a5760', 0.6);
    for (const z of [0.3, 1.1]) box(w, 0, 0.8, z, 1.7, 0.04, 0.04, '#4a5760', 0.6);
    for (const x of [-0.82, 0.82]) box(w, x, 0.8, 0.7, 0.04, 0.04, 0.8, '#4a5760', 0.6);
    /* Gabinete 600 × 800 × 250 mm em chapa de aço (2 mm): fundo, laterais, topo e base. */
    const cx = -0.49,
      cy = 1.73;
    box(s, cx, cy, -0.157, 1.5, 2.0, 0.006, '#d0d9df', 0.55);
    box(s, cx - 0.747, cy, 0.1525, 0.006, 2.0, 0.625, '#b3c1cc', 0.6);
    box(s, cx + 0.747, cy, 0.1525, 0.006, 2.0, 0.625, '#a4b6c2', 0.6);
    box(s, cx, cy + 0.997, 0.1525, 1.5, 0.006, 0.625, '#ced8df', 0.6);
    box(s, cx, cy - 0.997, 0.1525, 1.5, 0.006, 0.625, '#aabcc8', 0.6);
    /* Placa de montagem de aço zincado 576 × 772 × 3 mm sobre quatro espaçadores. */
    box(s, cx, cy, -0.0663, 1.44, 1.93, 0.0075, '#d9a441', 0.6);
    for (const x of [-1.18, 0.2])
      for (const y of [0.795, 2.665]) {
        cyl(s, x, y, -0.112, 0.008, 0.084, '#9aa5ab', 'z', 0.6);
        screw(s, x, y, -0.0625, null, false, 0.012);
      }
    for (const y of [2.08, 0.91]) this.rail(s, -0.505, y, 1.2);
    for (const x of [-1.16, 0.15]) this.duct(s, x, 1.73, 0.1, 1.72);
    for (const y of [2.39, 1.12, 0.83]) this.duct(s, -0.505, y, 1.2, 0.1);
    /* Porta de chapa de 2 mm com abas de retorno de 16 mm. */
    this.door = new T.Group();
    this.door.position.set(0.29, 1.73, 0.465);
    this.door.rotation.y = this.doorAngle;
    s.add(this.door);
    box(this.door, -0.75, 0, 0, 1.48, 2.0, 0.005, '#c3d0da', 0.65);
    for (const x of [-1.4875, -0.0125]) box(this.door, x, 0, -0.0225, 0.005, 1.99, 0.04, '#b3c1cc', 0.6);
    for (const y of [-0.9975, 0.9975]) box(this.door, -0.75, y, -0.0225, 1.47, 0.005, 0.04, '#b3c1cc', 0.6);
    for (const y of [-0.65, 0.65]) cyl(s, 0.29, 1.73 + y, 0.465, 0.01, 0.25, '#849eae', 'y', 0.8);
    /* Maçaneta de giro: placa e alavanca. */
    for (const [z, hh, ww, dd] of [
      [0.0055, 0.2, 0.07, 0.006],
      [0.0175, 0.15, 0.03, 0.018],
    ]) {
      const handle = box(this.door, -1.32, -0.1, z, ww, hh, dd, '#2c414e', 0.3);
      handle.userData.action = { kind: 'door' };
    }
    const handleHit = box(this.door, -1.32, -0.1, 0.015, 0.1, 0.22, 0.05, '#2c414e');
    handleHit.material = new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    handleHit.userData.action = { kind: 'door' };
    label(this.door, 'PORTA', -1.32, -0.26, 0.0035, 0.1, 0.03);
    const rearLabel = label(this.door, 'PORTA', -1.32, -0.26, -0.0035, 0.1, 0.03);
    rearLabel.rotation.y = Math.PI;
    label(s, 'COMANDO 24 Vcc', -0.5, 2.55, -0.06, 0.24, 0.035);
    label(this.door, 'PARADA', -1.02, -0.72, 0.0035, 0.22, 0.045);
    label(this.door, 'PARTIDA', -0.49, -0.72, 0.0035, 0.22, 0.045);
    /* Canaletas 25 × 25 mm no verso da porta, abertas para o interior. */
    this.duct(this.door, -0.12, 0, 0.0625, 1.7, { d: 0.0625, flip: true });
    this.duct(this.door, -0.68, -0.68, 1.06, 0.0625, { d: 0.0625, flip: true });
    this.makeSupply();
    this.makeLamps();
  }
  rail(p, x, y, w) {
    /* Trilho DIN 35 × 7,5 mm sobre a placa de montagem (face em z = -0,0625). */
    box(p, x, y, -0.0535, w, 0.0875, 0.018, '#a8bcc9', 0.85);
    box(p, x, y + 0.0385, -0.0445, w, 0.012, 0.004, '#e3eaf0', 0.8);
    box(p, x, y - 0.0385, -0.0445, w, 0.012, 0.004, '#8399a9', 0.8);
    for (let xx = x - w / 2 + 0.03; xx < x + w / 2; xx += 0.0375)
      box(p, xx, y, -0.0443, 0.0275, 0.0175, 0.004, '#526b78', 0.4);
  }
  duct(p, x, y, w, h, { z0 = -0.0625, d = 0.15, flip = false } = {}) {
    // Canaleta aberta (40 × 60 mm na placa): base de 2 mm, parede baixa contínua e dedos nas laterais.
    const g = new T.Group();
    g.userData.action = { kind: 'route' };
    g.position.set(x, y, flip ? -0.0025 : 0);
    if (flip) g.rotation.y = Math.PI;
    p.add(g);
    const base = flip ? 0 : z0,
      top = base + d,
      t = 0.004,
      vertical = h > w,
      length = vertical ? h : w,
      width = vertical ? w : h;
    const part = (u, v, z, a, b, dd, color) =>
      vertical ? box(g, u, v, z, a, b, dd, color) : box(g, v, u, z, b, a, dd, color);
    part(0, 0, base + 0.0025, width, length, 0.005, '#c3c5bf');
    const cover = vertical
      ? box(g, 0, 0, top + 0.002, width, length, 0.004, '#c8cac4')
      : box(g, 0, 0, top + 0.002, length, width, 0.004, '#c8cac4');
    cover.visible = false;
    this.ductCovers.push(cover);
    const low = Math.min(0.025, d / 2);
    for (const side of [-1, 1]) {
      part(side * (width / 2 - t / 2), 0, base + low / 2, t, length, low, '#b6b9b3');
      for (let k = -length / 2 + 0.01; k < length / 2 - 0.005; k += 0.02)
        part(side * (width / 2 - t / 2), k, (base + low + top) / 2, t, 0.0125, top - base - low, '#c8cac4');
    }
    for (let k = -length / 2 + 0.12; k < length / 2; k += 0.34) {
      const xx = vertical ? 0 : k,
        yy = vertical ? k : 0;
      screw(g, xx, yy, base + 0.0055, null, true, 0.008);
    }
    batchDuct(g, cover);
  }

  makeSupply() {
    const p = this.cab;
    if (!fallbackMode) {
      /* Fonte Rhino PSB24-060S (STEP do AutomationDirect) fixada no trilho DIN superior. */
      const m = buildWegModel(T, PSB24, (c, role) => mat(c, role === 'metal' ? 0.6 : 0, 0.5));
      m.scale.set(0.0025, 0.0025, 0.0025);
      m.position.set(-0.95, 2.094, -0.0435);
      p.add(m);
      label(p, 'PS1', -0.95, 1.915, -0.06, 0.07, 0.02);
      label(p, '24 Vcc', -0.95, 1.89, -0.06, 0.07, 0.018);
      return;
    }
    box(p, -0.95, 1.94, 0.09, 0.29, 0.43, 0.17, '#acbecb', 0.6);
    box(p, -0.95, 1.94, 0.18, 0.26, 0.4, 0.02, '#d6e0e7', 0.4);
    for (let i = 0; i < 9; i++) box(p, -1.055 + i * 0.026, 1.98, 0.194, 0.009, 0.2, 0.005, '#4e697c');
    /* Fonte fixada em trilho DIN, com bornes de entrada (L N PE) e saída (+V −V), LED DC OK e ajuste de tensão. */
    box(p, -0.95, 1.745, 0.012, 0.5, 0.035, 0.012, '#c6c9cc', 0.5);
    for (const dx of [-0.2, 0.2]) box(p, -0.95 + dx, 1.745, 0.019, 0.07, 0.01, 0.004, '#7f858b');
    for (let i = 0; i < 3; i++) {
      box(p, -1.02 + i * 0.045, 2.135, 0.17, 0.03, 0.03, 0.03, '#2d3a44');
      box(p, -0.9 + i * 0.035 + 0.045, 1.755, 0.17, 0.026, 0.03, 0.03, '#2d3a44');
    }
    cyl(p, -0.9, 2.0, 0.196, 0.012, 0.006, '#2aa84a', 'z', 0.3);
    label(p, 'DC OK', -0.9, 2.03, 0.2, 0.08, 0.022);
    cyl(p, -1.0, 2.0, 0.196, 0.014, 0.008, '#e0a21a', 'z', 0.6);
    label(p, 'PS1 · 24 Vcc', -0.95, 2.09, 0.199, 0.24, 0.04);
    label(p, 'FONTE CC', -0.95, 1.82, 0.199, 0.22, 0.036);
    label(p, 'L N PE', -1.0, 2.105, 0.2, 0.1, 0.02);
    label(p, '+V  −V', -0.9, 1.78, 0.2, 0.1, 0.02);
  }
  makeLamps() {
    this.lampMeshes = [];
    for (const [i, x] of [-1.14, -0.75, -0.36].entries()) {
      const tint = ['#c8dfd4', '#218155', '#b59649'][i];
      let mesh;
      if (fallbackMode) {
        cyl(this.door, x, 0.56, 0.044, 0.073, 0.046, '#738c9c', 'z', 0.8);
        mesh = cyl(this.door, x, 0.56, 0.076, 0.058, 0.035, ['#b9d7c5', '#4da479', '#b79a51'][i], 'z', 0.1);
        mesh.material = new T.MeshStandardMaterial({
          color: tint,
          roughness: 0.28,
          emissive: '#000000',
          emissiveIntensity: 0,
        });
        box(this.door, x, 0.56, -0.069, 0.1, 0.13, 0.09, '#2b4351');
      } else {
        /* Sinaleiro: cabeça e suporte de lâmpada derivados do STEP GCX3201-24 (AutomationDirect). */
        const lensMat = new T.MeshStandardMaterial({
          color: tint,
          roughness: 0.28,
          emissive: '#000000',
          emissiveIntensity: 0,
        });
        const head = buildWegModel(T, GCX_PILOT, (c, role) =>
          role === 'lens' ? lensMat : mat(role === 'head' ? tint : c, 0, 0.35),
        );
        const base = buildWegModel(T, GCX_FLANGE, c => mat(c, 0, 0.55));
        const lamp = buildWegModel(T, GCX_LAMP, c => mat(c, 0, 0.55));
        /* O corpo do sinaleiro passa pelo furo da porta; o anel de fixação e a base de lâmpada ficam atrás da chapa. */
        for (const m of [head, base, lamp]) {
          m.scale.set(0.0025, 0.0025, 0.0025);
          m.position.set(x, 0.56, m === head ? -0.01 : -0.0025);
          this.door.add(m);
        }
        mesh = head.children.find(c => c.material === lensMat);
      }
      this.lampMeshes.push(mesh);
      label(this.door, 'H' + (i + 1), x, 0.7, 0.0035, 0.12, 0.04);
    }
  }
  resize() {
    const r = this.el.getBoundingClientRect();
    this.renderer.setSize(r.width, r.height, false);
    this.dirty = true;
    this.camera.aspect = r.width / r.height;
    this.camera.updateProjectionMatrix();
  }
  fit(mode = 'general') {
    if (this.vr?.active) return;
    this.cab.updateMatrixWorld(true);
    const view = (position, target) => {
      this.camera.position.copy(this.cab.localToWorld(new T.Vector3(...position)));
      this.controls.target.copy(this.cab.localToWorld(new T.Vector3(...target)));
    };
    if (mode === 'general') view([1.8, 2.2, 3.6], [-0.45, 1.55, 0.3]);
    if (mode === 'panel') {
      this.setDoor(true);
      view([-0.25, 2.0, 1.5], [-0.6, 2.0, 0.08]);
    }
    if (mode === 'distribution') {
      this.setDoor(true);
      view([-0.5, 1.1, 1.1], [-0.58, 0.95, 0.06]);
    }
    if (mode === 'bench') view([0.9, 1.7, 3.0], [-0.2, 0.7, 1.0]);
    if (mode === 'front') {
      this.setDoor(false);
      view([0.1, 2.05, 3.6], [-0.45, 1.7, 0.4]);
    }
    this.controls.update();
  }
  setDoor(open) {
    this.doorTarget = open ? 2.48 : 0;
    this.dirty = true;
    this.onDoorChange?.(open);
  }

  focus(id) {
    if (this.vr?.active) return;
    const g = this.hosts[id];
    if (!g) return;
    const p = g.getWorldPosition(new T.Vector3());
    this.controls.target.copy(p);
    const dir = new T.Vector3(0.8, 0.45, 1.6).multiplyScalar(CAB_S * 0.5);
    if (id === 'S0' || id === 'S1') {
      g.getWorldQuaternion(new T.Quaternion());
      dir.set(-0.45, 0.3, 1.45).multiplyScalar(CAB_S * 0.5);
    }
    this.camera.position.copy(p).add(dir);
    this.controls.update();
  }
  setHint(action) {
    this.traceHint = action?.kind === 'trace';
    if (this.traceSession) this.drawTrace();
    this.hintAction = action?.kind === 'trace' ? null : action;
    this.dirty = true;
    if (!action) this.hintMarker.hidden = true;
  }
  updateHint() {
    const a = this.hintAction;
    if (!a) {
      this.hintMarker.hidden = true;
      return;
    }
    let target = null;
    this.scene.traverse(o => {
      const b = o.userData.action;
      if (!target && b && Object.entries(a).every(([k, v]) => b[k] === v)) target = o;
    });
    if (!target) {
      this.hintMarker.hidden = true;
      return;
    }
    const p = target.getWorldPosition(new T.Vector3()).project(this.camera);
    this.hintMarker.hidden = p.z > 1 || p.z < -1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1;
    this.hintMarker.style.left = ((p.x + 1) * this.el.clientWidth) / 2 + 'px';
    this.hintMarker.style.top = ((1 - p.y) * this.el.clientHeight) / 2 + 'px';
  }

  zoom(f) {
    if (this.vr?.active) return;
    this.camera.position.sub(this.controls.target).multiplyScalar(f).add(this.controls.target);
    this.controls.update();
  }
  terminal(parent, id, x, y, z, owner = null, bare = false) {
    const distribution = /^X[1-4]_/.test(id);
    const g = new T.Group();
    g.position.set(x, y, z);
    parent.add(g);
    const ghost = typeof bare === 'string';
    if (ghost) {
      /* Terminal sobre um modelo real: só alvo de toque e sede da chave, sem desenhar peça por cima do CAD. */
      const clear = new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
      const hit = cyl(g, 0, 0, 0.01, distribution ? 0.016 : 0.032, 0.03, '#000000', 'z', 0);
      hit.material = clear;
      hit.castShadow = false;
      hit.userData.action = { kind: 'terminal', id };
      {
        hit.userData.driverSeat = true;
        hit.userData.fixed = false;
      }
      if (bare === 'ghost-label') label(g, id.replace(/^F/, ''), 0, 0.048, 0.002, 0.05, 0.022);
      g.userData.action = { kind: 'terminal', id };
      this.terminals[id] = g;
      return g;
    }
    if (!bare) box(g, 0, 0, 0, 0.055, 0.077, 0.035, '#293f4d');
    screw(g, 0, 0.014, 0.024, { kind: 'terminal', id }, false, 0.015);
    const mouth = cyl(g, 0, -0.022, 0.021, 0.016, 0.009, '#0d222d', 'z', 0.2);
    mouth.userData.action = { kind: 'terminal', id };
    label(
      g,
      id === 'P'
        ? '+24'
        : id === 'N'
          ? '0 V'
          : id.startsWith('H')
            ? id.endsWith('p')
              ? '+'
              : '−'
            : id.startsWith('X')
              ? id.split('_')[1]
              : id
                  .replace(/^STOP/, '')
                  .replace(/^START/, '')
                  .replace(/^K/, '')
                  .replace(/^F/, ''),
      0,
      0.06,
      0.022,
      0.066,
      0.028,
    );
    g.userData.action = { kind: 'terminal', id };
    this.terminals[id] = g;
    return g;
  }
  component(parent, id, pos, r) {
    const g = new T.Group();
    g.position.copy(pos);
    if (!fallbackMode && DEPTH_FIT[id]) {
      g.scale.set(COMP, COMP, COMP * DEPTH_FIT[id].k);
      if (pos.z) g.position.z = DEPTH_FIT[id].z;
    }
    parent.add(g);
    g.userData.action = { kind: 'mount', id, op: 'pull' };
    this.hosts[id] = g;
    if (/^X[1-4]$/.test(id)) {
      const colors = { X1: '#b75945', X2: '#468bb3', X3: '#aab3b6', X4: '#aab3b6' };
      if (fallbackMode) {
        box(g, 0, 0, 0, 0.22, 0.21, 0.12, colors[id]);
        box(g, 0, 0, 0.065, 0.2, 0.19, 0.014, '#d2d8d3');
      } else {
        /* Três blocos DINnector DN-T12-A (STEP do AutomationDirect), cada um com duas entradas de condutor. */
        for (let k = 0; k < 3; k++) {
          const m = buildWegModel(T, DNT12, (c, role) => mat(role === 'body' ? '#adb1b3' : c, 0, 0.5));
          m.scale.set(0.0066, 0.0066, 0.0034);
          m.position.set((k - 1) * 0.0345, 0, -0.045);
          g.add(m);
        }
      }
      // DN-3J2Y pré-instalado, une somente as três posições deste conjunto.
      const pitch = fallbackMode ? 0.068 : 0.0345;
      const bridgeZ = fallbackMode ? 0.084 : 0.089;
      box(g, 0, 0, bridgeZ, pitch*2+0.026, 0.027, 0.01, '#efba23');
      for(const k of [-1,0,1]) cyl(g,k*pitch,0,bridgeZ+0.006,0.007,0.004,'#807046');
      for (let i = 0; i < 6; i++)
        this.terminal(
          g,
          id + '_' + i,
          fallbackMode ? -0.068 + (i % 3) * 0.068 : -0.0345 + (i % 3) * 0.0345,
          fallbackMode ? (i < 3 ? 0.053 : -0.038) : i < 3 ? 0.106 : -0.106,
          fallbackMode ? 0.09 : 0.085,
          null,
          fallbackMode ? false : 'ghost',
        );
      if (fallbackMode) {
        const latch = box(g, 0, -0.13, 0.045, 0.075, 0.025, 0.055, r.lock ? '#4e9f87' : '#b59866');
        latch.userData.action = { kind: 'mount', id, op: 'latch' };
      } else for (let k = 0; k < 3; k++) this.dinTab(g, id, (k - 1) * 0.0345, -0.178, -0.035, 0.033, r.lock);
      label(
        g,
        id === 'X1' ? '+24 V' : id === 'X2' ? '0 V' : id === 'X3' ? '96 / RAMOS' : 'A1 / RAMOS',
        0,
        fallbackMode ? 0.16 : 0.24,
        0.06,
        0.19,
        0.038,
      );
    } else if (id === 'KM1') {
      if (fallbackMode) this.kmSimple(g, id, r);
      else this.kmModel(g, id, r);
    } else if (id === 'FT1') {
      if (fallbackMode) this.ftSimple(g, id, r);
      else this.ftModel(g, id, r);
    } else {
      if (fallbackMode) cyl(g, 0, 0, 0, 0.043, 0.08, '#698391');
      else if (!r.flange)
        cyl(
          g,
          0,
          0,
          -0.01,
          0.07,
          0.044,
          '#4a545c',
          'z',
          0.3,
        ); /* corpo do atuador atrás da porta: alvo de toque da flange */
      if (r.flange) this.flangeModel(g, id, r);
      if (r.block) this.blockModel(g, id, r);
    }
    const sticker = label(
      g,
      r.label || 'Etiqueta',
      0,
      id === 'FT1' ? -0.22 : id === 'KM1' ? 0.285 : id.startsWith('X') && !fallbackMode ? -0.275 : -0.18,
      0.12,
      0.16,
      0.038,
    );
    sticker.userData.action = { kind: 'mount', id, op: 'label' };
    return g;
  }
  kmSimple(g, id, r) {
    box(g, 0, 0, 0, 0.3, 0.43, 0.18, '#243541');
    box(g, 0, 0, 0.098, 0.27, 0.38, 0.025, '#d0d1c8');
    for (const side of [-1, 1])
      for (let i = 0; i < 7; i++) box(g, side * 0.153, -0.12 + i * 0.04, 0.015, 0.006, 0.016, 0.1, '#101b22');
    /* Polos de potência: L1/L3/L5 em cima e T1/T2/T3 embaixo (6 bornes, 3 polos), sem uso neste comando. */
    [
      ['1/L1', '3/L2', '5/L3', 0.155],
      ['2/T1', '4/T2', '6/T3', -0.155],
    ].forEach(([a, b, c, yy]) =>
      [a, b, c].forEach((n, i) => {
        const x = -0.1 + i * 0.062;
        box(g, x, yy, 0.108, 0.04, 0.05, 0.03, '#161f26');
        screw(g, x, yy, 0.126, null, false, 0.016);
        label(g, n, x, yy + (yy > 0 ? 0.04 : -0.04), 0.12, 0.05, 0.022, '#243541', '#cbd2d6');
      }),
    );
    label(g, 'CWC', -0.055, 0.085, 0.115, 0.12, 0.04, '#36566f', '#d0d1c8');
    label(g, '24 Vcc', -0.04, -0.075, 0.116, 0.16, 0.035, '#375a70', '#d0d1c8');
    box(g, 0.065, 0.015, 0.125, 0.065, 0.07, 0.024, '#445f74');
    box(g, 0.065, 0.015, 0.141, 0.037, 0.04, 0.009, this.state.k ? '#cad8b9' : '#273e50');
    const latch = box(g, 0, -0.247, 0.13, 0.1, 0.035, 0.08, r.lock ? '#4e9f87' : '#b59866');
    latch.userData.action = { kind: 'mount', id, op: 'latch' };
    box(g, 0.23, 0, 0.01, 0.1, 0.38, 0.14, '#243947');
    label(g, '1 NA', 0.23, 0, 0.087, 0.078, 0.04);
    this.terminal(g, 'A1', 0.125, 0.18, 0.12);
    this.terminal(g, 'A2', 0.125, -0.18, 0.12);
    this.terminal(g, 'K13', 0.06, 0.18, 0.12);
    this.terminal(g, 'K14', 0.06, -0.18, 0.12);
    this.terminal(g, 'K23', 0.23, 0.18, 0.1);
    this.terminal(g, 'K24', 0.23, -0.18, 0.1);
    for (let i = 0; i < 3; i++) box(g, -0.11 + i * 0.065, -0.245, 0.02, 0.013, 0.07, 0.026, '#a28c70', 0.65);
  }
  ftSimple(g, id, r) {
    box(g, 0, 0, 0, 0.31, 0.29, 0.17, '#263b4b');
    box(g, 0, 0, 0.094, 0.28, 0.26, 0.025, '#cbcfc7');
    for (let i = 0; i < 9; i++) {
      const angle = (i * Math.PI * 2) / 9;
      box(
        g,
        0.082 + Math.sin(angle) * 0.049,
        0.01 + Math.cos(angle) * 0.049,
        0.113,
        0.004,
        0.007,
        0.005,
        '#4a5457',
      );
    }
    label(g, 'RW17', 0, 0.09, 0.111, 0.22, 0.035, '#335773', '#b2c4d4');
    box(g, -0.085, 0.015, 0.117, 0.035, 0.035, 0.025, '#ab4439');
    box(g, -0.03, 0.015, 0.117, 0.035, 0.035, 0.025, '#347ca9');
    cyl(g, 0.082, 0.01, 0.12, 0.037, 0.015, '#d6e0e6');
    box(g, 0.083, 0.018, 0.131, 0.006, 0.032, 0.005, '#3b5c70');
    label(g, '1,68 A', 0.08, -0.054, 0.114, 0.09, 0.026);
    for (let i = 0; i < 3; i++) {
      const x = -0.105 + i * 0.105;
      box(g, x, 0.18, 0.015, 0.014, 0.08, 0.025, '#a58a69', 0.7);
      screw(g, x, 0.14, 0.15, { kind: 'mount', id, op: 'screw', index: i }, !!r.screws?.[i]);
      screw(g, x, -0.105, 0.12, null);
    }
    this.terminal(g, 'F95', -0.195, 0.045, 0.08);
    this.terminal(g, 'F96', -0.195, -0.1, 0.08);
    this.terminal(g, 'F97', 0.195, 0.045, 0.08);
    this.terminal(g, 'F98', 0.195, -0.1, 0.08);
  }
  /* Contator WEG CWC (modelo CAD oficial). Bornes conforme o folheto WEG 50098600, vista frontal:
     cima 1/L1 3/L2 5/L3 13NO A1+ · baixo 2/T1 4/T2 6/T3 14NO A2−. */
  kmModel(g, id, r) {
    const m = buildWegModel(T, CWC, c => mat(c, 0, 0.55));
    m.scale.set(0.0066, 0.0066, 0.0034);
    m.position.z = -0.074;
    g.add(m);
    const col = i => (-16.9 + i * 8.6) * 0.0066,
      row = 0.1195,
      zf = 0.1;
    const names = [
      ['1/L1', '3/L2', '5/L3', '13', 'A1'],
      ['2/T1', '4/T2', '6/T3', '14', 'A2'],
    ];
    names.forEach((line, k) =>
      line.forEach((n, i) => {
        if (n === 'A1' || n === 'A2' || n === '13' || n === '14') {
          this.terminal(
            g,
            n === '13' ? 'K13' : n === '14' ? 'K14' : n,
            col(i),
            k ? -row : row,
            zf,
            null,
            'ghost',
          );
        }
        label(g, n === 'A1' ? 'A1+' : n === 'A2' ? 'A2−' : n, col(i), (k ? -1 : 1) * (row + 0.062), 0.095, 0.05, 0.022, '#243541', '#cbd2d6');
      }),
    );
    /* Aba da trava do trilho DIN: fica na base do conjunto (sob o relé, quando montado). */
    if (fallbackMode)
      this.dinTab(g, id, 0, this.state?.mounts?.FT1?.body ? -0.6 : -0.21, -0.05, 0.08, r.lock);
    /* O relé cobre a trava sob o contator: com FT1 montado a trava aparece ao lado do corpo, ainda sobre o trilho. */ else
      this.dinTab(g, id, this.state?.mounts?.FT1?.body ? -0.22 : 0, -0.21, -0.05, 0.08, r.lock);
    /* Bloco frontal de contatos auxiliares BFC0-11 (STEP do AutomationDirect), encaixado no centro da face do contator. */
    if (fallbackMode) {
      box(g, 0.23, 0, 0.01, 0.1, 0.38, 0.14, '#243947');
      label(g, 'BFC0 · 1 NA', 0.23, 0, 0.087, 0.09, 0.04);
      this.terminal(g, 'K23', 0.23, 0.18, 0.1);
      this.terminal(g, 'K24', 0.23, -0.18, 0.1);
    } else {
      const b = buildWegModel(T, BFC0, c => mat(c, 0, 0.5));
      b.scale.set(0.0066, 0.0066, 0.0034);
      b.position.z = 0.0927;
      g.add(b);
      label(g, 'BFC0-11', 0, 0, 0.16, 0.14, 0.028);
      this.terminal(g, 'K23', -0.086, 0.06, 0.158, null, 'ghost');
      this.terminal(g, 'K24', -0.086, -0.06, 0.158, null, 'ghost');
    }
  }
  /* Relé de sobrecarga WEG RW17-1D3 (modelo CAD oficial), encaixado direto nos bornes inferiores do contator. */
  ftModel(g, id, r) {
    const m = buildWegModel(T, RW17, c => mat(c, 0, 0.55));
    m.scale.set(0.0066, 0.0066, 0.0034);
    m.position.set(-0.009, 0.021, 0.113);
    g.add(m);
    const sx = 0.0066,
      sy = 0.0066;
    const x = mm => mm * sx - 0.009;
    /* Posições medidas no STEP do RW17-1D3: bornes 95-98 e os três parafusos de potência (rebaixados). */
    [
      ['F95', -15.5],
      ['F96', -5.5],
      ['F97', 5.5],
      ['F98', 15.5],
    ].forEach(([n, mm]) => this.terminal(g, n, x(mm), -5.1 * sy + 0.021, 0.185, null, 'ghost-label'));
    for (let i = 0; i < 3; i++) {
      const xs = x([-15, 0, 15][i]),
        ys = -15.1 * sy + 0.021,
        fixed = !!r.screws?.[i],
        action = { kind: 'mount', id, op: 'screw', index: i };
      const seat = cyl(g, xs, ys, 0.1, 0.03, 0.012, '#000000', 'z', 0);
      seat.material = new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
      seat.castShadow = false;
      Object.assign(seat.userData, { action, driverSeat: true, fixed });
      /* Anel sobre o parafuso real: âmbar = a apertar, verde = apertado. */
      const ring = new T.Mesh(
        new T.RingGeometry(0.023, 0.032, 28),
        new T.MeshBasicMaterial({ color: fixed ? '#3fae93' : '#e0a83a' }),
      );
      ring.position.set(xs, ys, 0.108);
      ring.userData.action = action;
      g.add(ring);
    }
  }
  /* Aba de metal da trava do trilho DIN, com fenda para a chave: recolhida quando travado, puxada para baixo quando solto. */
  dinTab(g, id, x, y, z, w, locked) {
    const ext = locked ? 0 : 0.03,
      action = { kind: 'mount', id, op: 'latch' };
    const tab = box(g, x, y - ext, z, w, 0.034, 0.012, locked ? '#aab3b9' : '#d1a65a', 0.6);
    const slot = box(g, x, y - ext - 0.006, z + 0.0075, w * 0.5, 0.008, 0.003, '#262d33');
    tab.userData.action = action;
    slot.userData.action = action;
  }
  /* Ponto de aperto sem desenho próprio: o parafuso real é o do CAD; só um anel fino indica o estado. */
  ghostScrew(g, id, index, x, y, z, fixed, r = 0.03) {
    const action = { kind: 'mount', id, op: 'screw', index };
    const seat = cyl(g, x, y, z, r, 0.012, '#000000', 'z', 0);
    seat.material = new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    seat.castShadow = false;
    Object.assign(seat.userData, { action, driverSeat: true, fixed });
    const ring = new T.Mesh(
      new T.RingGeometry(r * 0.75, r, 28),
      new T.MeshBasicMaterial({ color: fixed ? '#3fae93' : '#e0a83a' }),
    );
    ring.position.set(x, y, z + 0.008);
    ring.userData.action = action;
    g.add(ring);
  }
  flangeModel(g, id, r) {
    if (!fallbackMode) {
      /* Base e travas da botoeira GCX (STEP GCX3101); o modelo está no referencial frontal, então gira 180°. */
      const m = buildWegModel(T, GCX_FLANGE, (c, role) => mat(c, role === 'latch' ? 0.6 : 0, 0.55));
      m.scale.set(0.0066, 0.0066, 0.0055);
      m.rotation.y = Math.PI;
      m.position.z = fallbackMode ? -0.0325 : 0;
      g.add(m);
      this.ghostScrew(g, id, 0, 0.065, 0.09, 0.092, !!r.screws?.[0], 0.024);
      this.ghostScrew(g, id, 1, 0.065, -0.09, 0.092, !!r.screws?.[1], 0.024);
      return;
    }
    box(g, 0, 0, 0.037, 0.14, 0.21, 0.05, '#253947');
    cyl(g, 0, 0, 0.067, 0.04, 0.012, '#6e8697');
    screw(g, -0.045, 0.075, 0.072, { kind: 'mount', id, op: 'screw', index: 0 }, !!r.screws?.[0]);
    screw(g, 0.045, -0.075, 0.072, { kind: 'mount', id, op: 'screw', index: 1 }, !!r.screws?.[1]);
  }
  blockModel(g, id, r) {
    if (!fallbackMode) {
      /* Bloco de contato (STEP GCX3101) encaixado atrás da base; NF/NA indicado por faixa colorida e rótulo. */
      const m = buildWegModel(T, GCX_BLOCK, c => mat(c, 0, 0.55));
      m.scale.set(0.0066, 0.0066, 0.0055);
      m.rotation.y = Math.PI;
      m.position.z = fallbackMode ? -0.0325 : 0;
      m.userData.action = { kind: 'mount', id, op: r.snapped ? 'pull' : 'snap' };
      g.add(m);
      if (this.state.installed.includes(id)) {
        this.terminal(g, id === 'S0' ? 'STOP1' : 'START3', -0.05, 0.075, 0.19, null, 'ghost');
        this.terminal(g, id === 'S0' ? 'STOP2' : 'START4', -0.05, -0.075, 0.19, null, 'ghost');
      }
      return;
    }
    const b = box(g, 0, 0, 0.103, 0.047, 0.19, 0.08, '#273a47');
    b.userData.action = { kind: 'mount', id, op: r.snapped ? 'pull' : 'snap' };
    box(g, 0.032, 0, 0.115, 0.02, 0.025, 0.025, r.block === 'NF' ? '#b43e36' : '#36886b');
    label(g, r.block, 0, 0.025, 0.146, 0.041, 0.025, '#dce7ec', '#273a47');
    screw(g, 0, 0.068, 0.15, null);
    screw(g, 0, -0.068, 0.15, null);
    if (this.state.installed.includes(id)) {
      this.terminal(g, id === 'S0' ? 'STOP1' : 'START3', 0, 0.075, 0.16);
      this.terminal(g, id === 'S0' ? 'STOP2' : 'START4', 0, -0.075, 0.16);
    }
  }

  buttonFront(id, r, parent = this.doorParts, x = id === 'S0' ? -1.02 : -0.49, y = -0.37) {
    if (!r?.body) return;
    if (!fallbackMode) {
      /* Atuador da botoeira GCX (STEP GCX3101); o plano da porta fica em z = -0.0225 (face traseira). */
      const m = buildWegModel(T, GCX_HEAD, (c, role) =>
        mat(role === 'head' ? (id === 'S0' ? '#b9372f' : '#2f8f64') : c, 0, 0.35),
      );
      m.scale.set(0.0025, 0.0025, 0.0025);
      m.position.set(x, y, -0.01);
      m.userData.action = { kind: 'button', id };
      parent.add(m);
      const zt = -0.01 + 19.2 * 0.0025 + 0.002;
      const marks =
        id === 'S0'
          ? [
              cyl(parent, x, y, zt, 0.022, 0.004, '#f4f4f4', 'z', 0.1),
              cyl(parent, x, y, zt + 0.002, 0.014, 0.004, '#a93d37', 'z', 0.1),
            ]
          : [box(parent, x, y, zt, 0.012, 0.045, 0.004, '#f4f4f4')];
      marks.forEach(mk => (mk.userData.action = { kind: 'button', id }));
      label(parent, id, x, y - 0.19, 0.0035, 0.11, 0.035);
      return;
    }
    const face = cyl(parent, x, y, 0.055, 0.077, 0.045, '#8ba1b0', 'z', 0.8);
    const b = cyl(parent, x, y, 0.085, 0.061, 0.04, id === 'S0' ? '#a93d37' : '#297955', 'z', 0.1);
    b.userData.action = { kind: 'button', id };
    face.userData.action = { kind: 'button', id };
    /* Marcação normalizada: parada = O (vermelho), partida = I (verde). */
    const marks =
      id === 'S0'
        ? [
            cyl(parent, x, y, 0.1055, 0.022, 0.004, '#f4f4f4', 'z', 0.1),
            cyl(parent, x, y, 0.1075, 0.014, 0.004, '#a93d37', 'z', 0.1),
          ]
        : [box(parent, x, y, 0.1055, 0.012, 0.045, 0.004, '#f4f4f4')];
    marks.forEach(m => (m.userData.action = { kind: 'button', id }));
    label(parent, id, x, y - 0.19, 0.0035, 0.11, 0.035);
  }
  slot(parent, id, x, y, z, w, h, back = false) {
    const g = new T.Group();
    g.position.set(x, y, z);
    if (back) g.rotation.y = Math.PI;
    parent.add(g);
    g.userData.action = { kind: 'slot', id };
    const m = box(g, 0, 0, 0, w, h, 0.025, '#5cc0cc');
    m.material = new T.MeshBasicMaterial({
      color: '#70cad4',
      transparent: true,
      opacity: this.state.held === 'body:' + id ? 0.2 : 0.055,
      depthWrite: false,
    });
    const edges = new T.LineSegments(
      new T.EdgesGeometry(m.geometry),
      new T.LineBasicMaterial({
        color: this.state.held === 'body:' + id ? '#1a8699' : '#7f9ea8',
        transparent: true,
        opacity: 0.65,
      }),
    );
    g.add(edges);
    m.userData.action = { kind: 'slot', id };
    label(g, id, 0, 0, 0.016, Math.min(0.15, w * 0.8), Math.min(0.045, w * 0.3), '#537b8d', '#d2e0e5');
  }
  rebuild(state) {
    this.dirty = true;
    this.state = state;
    disposeGroup(this.main);
    disposeGroup(this.doorParts);
    this.terminals = {};
    this.hosts = {};
    const p = this.main;
    if (fallbackMode) {
      this.terminal(p, 'P', -0.995, 1.63, 0.2);
      this.terminal(p, 'N', -0.82, 1.63, 0.2);
    } else {
      /* Saída 24 Vcc da fonte (bloco superior do PSB24); numeração a confirmar. */
      this.terminal(p, 'P', -0.96, 2.2, 0.27, null, 'ghost');
      this.terminal(p, 'N', -0.935, 2.2, 0.27, null, 'ghost');
    }
    for (let i = 0; i < 3; i++) {
      const g = new T.Group();
      g.position.set([-1.14, -0.75, -0.36][i], 0.56, fallbackMode ? -0.13 : -0.08);
      g.rotation.y = Math.PI;
      this.doorParts.add(g);
      if (fallbackMode) {
        this.terminal(g, 'H' + (i + 1) + 'p', -0.043, -0.015, 0);
        this.terminal(g, 'H' + (i + 1) + 'n', 0.043, -0.015, 0);
      } else {
        this.terminal(g, 'H' + (i + 1) + 'p', -0.015, -0.006, 0, null, 'ghost');
        this.terminal(g, 'H' + (i + 1) + 'n', 0.015, -0.006, 0, null, 'ghost');
      }
    }
    for (const id of ['KM1', 'FT1', 'S0', 'S1', 'X1', 'X2', 'X3', 'X4']) {
      const r = state.mounts[id] || {};
      if (id === 'KM1' || id === 'FT1' || id.startsWith('X')) {
        const pos = fallbackMode
          ? id.startsWith('X')
            ? new T.Vector3(-0.97 + (Number(id[1]) - 1) * 0.29, 0.95, 0.13)
            : new T.Vector3(-0.43, id === 'KM1' ? 1.96 : 1.53, 0.13)
          : id.startsWith('X')
            ? new T.Vector3(-0.8 + (Number(id[1]) - 1) * 0.14, 0.9775, DEPTH_FIT[id].z)
            : new T.Vector3(-0.43, id === 'KM1' ? 2.16 : 1.997, DEPTH_FIT[id].z);
        if (r.body) this.component(p, id, pos, r);
        else if (fallbackMode) this.slot(p, id, pos.x, pos.y, 0.08, 0.46, id === 'KM1' ? 0.48 : 0.34);
        else {
          const dims = id.startsWith('X') ? [0.1, 0.16] : id === 'KM1' ? [0.14, 0.17] : [0.14, 0.19];
          this.slot(p, id, pos.x, pos.y + (id === 'FT1' ? 0.02 : 0), 0.04, dims[0], dims[1]);
        }
      } else {
        const x = id === 'S0' ? -1.02 : -0.49;
        if (r.body) {
          const anchor = new T.Group();
          anchor.position.set(x, -0.37, fallbackMode ? -0.055 : -0.0025);
          anchor.rotation.y = Math.PI;
          this.doorParts.add(anchor);
          this.component(anchor, id, new T.Vector3(), r);
          this.buttonFront(id, r);
        } else if (fallbackMode) this.slot(this.doorParts, id, x, -0.37, -0.075, 0.22, 0.28, true);
        else this.slot(this.doorParts, id, x, -0.37, -0.012, 0.075, 0.075, true);
      }
    }
    if (state.pending && state.pending.state.routed) this.makeWireBench(state.pending);
    else {
      label(p, 'PREPARAÇÃO DOS CONDUTORES', 0, 0.677, 1.1, 0.76, 0.055, '#4b6779', '#a6b9c4', -Math.PI / 2);
    }
    this.scene.updateMatrixWorld(true);
    this.redrawWires();
    this.updateLights();
    this.setTool(state.tool);
    for (const cover of this.ductCovers) cover.visible = !!state.covers;
    this.highlightDirectActions();
    this.syncTrace();
  }
  highlightDirectActions() {
    if (this.state.power || this.state.held) return;
    const actions = [];
    for (const id of ['KM1', 'FT1', 'S0', 'S1', 'X1', 'X2', 'X3', 'X4']) {
      const r = this.state.mounts[id];
      if (!r?.body) continue;
      let op = null;
      if ((id === 'KM1' || id.startsWith('X')) && !r.lock) op = 'latch';
      else if (['S0', 'S1'].includes(id) && r.block && !r.snapped) op = 'snap';
      else if (
        !r.retained &&
        (id === 'KM1' || id.startsWith('X')
          ? r.lock
          : id === 'FT1'
            ? [0, 1, 2].every(i => r.screws?.[i])
            : r.snapped)
      )
        op = 'pull';
      if (op) actions.push({ kind: 'mount', id, op });
    }
    const highlighted = new Set();
    this.main.traverse(o => this.tintAction(o, actions, highlighted));
    this.doorParts.traverse(o => this.tintAction(o, actions, highlighted));
  }
  tintAction(o, actions, seen) {
    const a = o.userData.action;
    if (!a || !actions.some(b => b.id === a.id && b.op === a.op) || seen.has(a.id)) return;
    const mesh = o.isMesh ? o : o.children.find(m => m.isMesh);
    if (!mesh) return;
    seen.add(a.id);
    mesh.material = mesh.material.clone();
    mesh.userData.affordance = true;
    mesh.material.color.lerp(new T.Color('#69c9cf'), 0.3);
    if (mesh.material.emissive) {
      mesh.material.emissive.set('#215d64');
      mesh.material.emissiveIntensity = 0.35;
    }
    const border = new T.LineSegments(
      new T.EdgesGeometry(mesh.geometry),
      new T.LineBasicMaterial({ color: '#69e3e4', transparent: true, opacity: 0.85 }),
    );
    border.userData.affordance = true;
    mesh.add(border);
  }

  makeWireBench(w) {
    const p = this.main,
      s = w.state,
      y = 0.7,
      z = 1.1;
    color: {
      line(
        p,
        [
          [-0.6, y, z],
          [0, y, z],
          [0.6, y, z],
        ],
        w.color,
        0.015,
      );
      if (!s.cut) {
        const marker = box(p, 0, y + 0.008, z, 0.012, 0.02, 0.13, '#d5ba64');
        marker.userData.action = { kind: 'wire', op: 'cut' };
      }
      for (const [end, x] of [
        ['A', -0.6],
        ['B', 0.6],
      ]) {
        if (s['strip' + end])
          cyl(
            p,
            x + (end === 'A' ? -0.045 : 0.045),
            y,
            z,
            0.008,
            0.09,
            s['terminal' + end] ? '#b9cad5' : '#b59358',
            'x',
            0.75,
          );
        const hit = box(p, x, y + 0.025, z, 0.15, 0.07, 0.16, '#67b3c4');
        hit.material = new T.MeshBasicMaterial({
          color: s['crimp' + end] ? '#4fac95' : '#78acbf',
          transparent: true,
          opacity: 0.09,
          depthWrite: false,
        });
        hit.userData.action = { kind: 'wire', op: 'tip', end };
        const tag = label(
          p,
          s['label' + end] || end,
          x * 0.65,
          y + 0.016,
          z,
          0.13,
          0.055,
          '#38576a',
          s['label' + end] ? '#eee8cc' : '#b8cad6',
          -Math.PI / 2,
        );
        tag.userData.action = { kind: 'wire', op: 'label', end };
        label(p, 'PONTA ' + end, x, y + 0.006, z + 0.19, 0.2, 0.045, '#3f5c70', '#a6b9c4', -Math.PI / 2);
      }
      label(
        p,
        w.code + ' · ' + w.names,
        0,
        y + 0.009,
        z - 0.25,
        0.95,
        0.05,
        '#284858',
        '#a6b9c4',
        -Math.PI / 2,
      );
      const bin = box(p, 0.94, 0.78, 1.05, 0.16, 0.14, 0.16, '#536f7f', 0.4);
      bin.userData.action = { kind: 'wire', op: 'discard' };
      label(p, 'DESCARTE', 0.94, 0.855, 1.05, 0.16, 0.035, '#e4edf2', '#536f7f', -Math.PI / 2);
    }
  }

  /* Posição de um objeto no sistema do gabinete (onde ficam cabos e trilhos de rota). */
  lp(o) {
    return this.cab.worldToLocal(o.getWorldPosition(new T.Vector3()));
  }
  routePoints(a, b, i = 0, legacy = false) {
    const aa = this.lp(this.terminals[a]),
      bb = this.lp(this.terminals[b]);
    const z = 0.025 + (i % 6) * 0.003;
    const doorPoint = (x, y, d = -0.04) =>
      this.cab.worldToLocal(this.door.localToWorld(new T.Vector3(x, y, d)));
    const chain = id => {
      const terminal = this.lp(this.terminals[id]);
      if (/^(H|STOP|START)/.test(id)) {
        const local = terminal.clone().applyMatrix4(this.door.matrix.clone().invert());
        return [
          new T.Vector3(0.15, 1.12, z),
          new T.Vector3(0.15, 1.06, 0.035),
          new T.Vector3(0.2, 0.98, 0.31 + Math.sin(this.doorAngle / 2) * 0.2),
          doorPoint(-0.06, -0.62),
          doorPoint(-0.12, -0.68),
          doorPoint(-0.12, local.y),
          doorPoint(local.x, local.y),
          terminal,
        ];
      }
      // Entrada pelo rasgo da canaleta que atende a face do borne.
      if (!legacy && !fallbackMode && /^(F9[5-8]|K13|K23|A1|P|N)$/.test(id)) {
        const top = !id.startsWith('F');
        const y = top ? 2.39 : 1.12;
        const side = terminal.x < -0.505 ? -1.16 : 0.15;
        return [
          new T.Vector3(side, 1.12, z),
          new T.Vector3(side, y, z),
          new T.Vector3(terminal.x, y, z),
          new T.Vector3(terminal.x, y, terminal.z + 0.018),
          terminal,
        ];
      }
      if (id.startsWith('X')) {
        const side = Math.abs(terminal.x + 1.16) < Math.abs(terminal.x - 0.15) ? -1.16 : 0.15,
          y = Number(id.split('_')[1]) < 3 ? 1.12 : 0.83;
        return [
          new T.Vector3(side, 1.12, z),
          new T.Vector3(side, y, z),
          new T.Vector3(terminal.x, y, z),
          new T.Vector3(terminal.x, y, terminal.z + 0.035),
          terminal,
        ];
      }
      const x = Math.abs(terminal.x + 1.16) < Math.abs(terminal.x - 0.15) ? -1.16 : 0.15;
      return [
        new T.Vector3(x, 1.12, z),
        new T.Vector3(x, terminal.y, z),
        new T.Vector3(x, terminal.y, terminal.z + 0.035),
        terminal,
      ];
    };
    const isDoor = id => /^(H|STOP|START)/.test(id);
    if ((legacy || fallbackMode) && !isDoor(a) && !isDoor(b) && !a.startsWith('X') && !b.startsWith('X')) {
      const xA = Math.abs(aa.x + 1.16) < Math.abs(aa.x - 0.15) ? -1.16 : 0.15,
        xB = Math.abs(bb.x + 1.16) < Math.abs(bb.x - 0.15) ? -1.16 : 0.15;
      if (xA === xB)
        return [
          aa,
          new T.Vector3(xA, aa.y, aa.z + 0.035),
          new T.Vector3(xA, aa.y, z),
          new T.Vector3(xB, bb.y, z),
          new T.Vector3(xB, bb.y, bb.z + 0.035),
          bb,
        ];
    }
    const left = chain(a).reverse(),
      right = chain(b);
    if (!legacy && !fallbackMode) {
      // Saídas no mesmo trecho horizontal dispensam a volta pela lateral.
      const horizontal = points => points.findIndex((p,j) => j > 0 && p.z === z && [0.83,1.12,2.39].includes(p.y) && Math.abs(p.x+1.16)>.001 && Math.abs(p.x-.15)>.001);
      const start = horizontal([...left].reverse()), finish = horizontal(right);
      if (start >= 0 && finish >= 0 && left[left.length-1-start].y === right[finish].y)
        return [...left.slice(0,left.length-start), ...right.slice(finish)].filter((p,j,arr)=>!j||p.distanceTo(arr[j-1])>.0001);
    }
    return [...left, ...right].filter((p, j, arr) => !j || p.distanceTo(arr[j - 1]) > 0.004);
  }
  redrawWires() {
    if (!this.state) return;
    disposeGroup(this.wireRoot);
    this.scene.updateMatrixWorld(true);
    const wires = this.state.wires;
    wires.forEach((w, i) => {
      const a = this.terminals[w[0]],
        b = this.terminals[w[1]];
      if (!a || !b) return;
      const m = line(
        this.wireRoot,
        this.resolveCablePath(w[0], w[1], i, this.state.wireMeta?.[window.PanelModel.key(w[0], w[1])]?.path),
        w[2],
        0.0045,
      );
      m.userData.action = { kind: 'wirePath', index: i };
    });
    // Pre-mounted flexible guide and bonding lead follow the door hinge instead of stretching across it.
    const end = this.cab.worldToLocal(this.door.localToWorld(new T.Vector3(-0.06, -0.62, -0.04)));
    const loop = [
      new T.Vector3(0.15, 1.12, 0.035),
      new T.Vector3(0.15, 1.06, 0.035),
      new T.Vector3(0.2, 0.98, 0.31 + Math.sin(this.doorAngle / 2) * 0.2),
      end,
    ];
    line(this.wireRoot, loop, '#38494f', 0.024);
    const pe = loop.map(p => p.clone().add(new T.Vector3(-0.027, -0.015, 0)));
    line(this.wireRoot, pe, '#6d9c36', 0.006);
    line(
      this.wireRoot,
      pe.map(p => p.clone().add(new T.Vector3(0.003, 0.002, 0))),
      '#e6cb47',
      0.002,
    );
    if (this.state.pending) {
      const w = this.state.pending;
      if (w.state.routed && this.terminals[w.a] && this.terminals[w.b]) {
        const preview = line(
          this.wireRoot,
          this.resolveCablePath(w.a, w.b, wires.length, w.path),
          w.color,
          0.004,
        );
        preview.material = preview.material.clone();
        preview.material.transparent = true;
        preview.material.opacity = 0.35;
        preview.userData.labelMaterial = true;
      }
      for (const [end, x] of [
        ['A', -0.6],
        ['B', 0.6],
      ])
        if (w.state['insert' + end]) {
          const t = this.terminals[end === 'A' ? w.a : w.b];
          if (t) {
            const pt = this.lp(t);
            const collar = cyl(this.wireRoot, pt.x, pt.y - 0.02, pt.z + 0.025, 0.008, 0.03, w.color, 'z');
          }
        }
    }
  }

  updateLights() {
    const r = this.state.result || {};
    [r.h1, r.h2, r.h3].forEach((on, i) => {
      this.lampMeshes[i].material.emissive.set(['#b9e7d1', '#32be77', '#e6ad35'][i]);
      this.lampMeshes[i].material.emissiveIntensity = on ? 1.3 : 0;
    });
  }
  setTool(tool) {
    if (this.toolId === tool) return;
    disposeGroup(this.ghost);
    this.toolId = tool;
    this.ghost.visible = false;
    if (tool === 'hand' || tool === 'wire' || !tool) return;
    const g = this.ghost;
    if (tool === 'driver') {
      cyl(g, 0, 0.13, 0, 0.023, 0.14, '#ac4036', 'y', 0.05);
      cyl(g, 0, 0.015, 0, 0.005, 0.13, '#adbeca', 'y', 0.85);
      box(g, 0, -0.06, 0, 0.013, 0.02, 0.004, '#9eafbb', 0.8);
    } else {
      box(g, -0.024, 0.13, 0, 0.022, 0.12, 0.022, tool === 'stripper' ? '#287d8b' : '#a83d36');
      box(g, 0.024, 0.13, 0, 0.022, 0.12, 0.022, tool === 'stripper' ? '#287d8b' : '#a83d36');
      box(g, 0, 0.045, 0, 0.07, 0.055, 0.025, '#a8bbc7', 0.7);
      cyl(g, 0, 0.065, 0.018, 0.012, 0.012, '#647e90');
    }
    if (tool === 'driver') for (const child of g.children) child.position.y += 0.07;
    g.rotation.x = Math.PI / 2;
  }
  cableNetwork(a, b, i = 0, legacy = false) {
    const p = this.routePoints(a, b, i, legacy).map(v => v.toArray()),
      edges = p.slice(1).map((point, j) => ({
        id: (legacy ? 'route-' : 'duct2-') + j,
        a: p[j],
        b: point,
        destination: j === p.length - 2,
        duct: p[j][2] < 0.08 && point[2] < 0.08,
      }));
    const z = 0.025 + (i % 6) * 0.003;
    for (const [name, x] of [
      ['L', -1.16],
      ['R', 0.15],
    ]) {
      const ys = [
        0.83,
        1.12,
        2.39,
        ...p.filter(q => Math.abs(q[0] - x) < 0.001 && q[2] < 0.08).map(q => q[1]),
      ].sort((a, b) => a - b);
      for (let j = 1; j < ys.length; j++)
        if (ys[j] - ys[j - 1] > 0.001)
          edges.push({
            id: 'vertical-' + name + '-' + j,
            a: [x, ys[j - 1], z],
            b: [x, ys[j], z],
            duct: true,
          });
    }
    for (const y of [0.83, 1.12, 2.39])
      edges.push({ id: 'cross-' + y, a: [-1.16, y, z], b: [0.15, y, z], duct: true });
    return edges;
  }
  resolveCablePath(a, b, i, path) {
    if (!path?.length) return this.routePoints(a, b, i);
    const edges = this.cableNetwork(a, b, i, path[0]?.edge?.startsWith('route-')),
      points = path
        .map(sample => {
          const edge = edges.find(e => e.id === sample.edge);
          return edge ? new T.Vector3(...edge.a).lerp(new T.Vector3(...edge.b), sample.t) : null;
        })
        .filter(Boolean);
    return points.length > 1 ? points : this.routePoints(a, b, i);
  }
  syncTrace() {
    const w = this.state.pending,
      needed = w && !w.state.routed && !this.state.power;
    if (!needed) {
      this.traceSession = null;
      disposeGroup(this.traceRoot);
      this.traceBadge.hidden = true;
      return;
    }
    const key = w.a + '|' + w.b + '|' + w.code;
    if (this.traceSession?.key === key) return;
    this.traceSession = { key, a: w.a, b: w.b, index: this.state.wires.length, tracker: new CableTrace() };
    if (w.routeDraft) {
      Object.assign(this.traceSession.tracker, {
        path: w.routeDraft.path,
        started: true,
        usedDuct: !!w.routeDraft.usedDuct,
      });
    }
    this.drawTrace();
  }
  traceEdges() {
    const t = this.traceSession;
    return this.cableNetwork(t.a, t.b, t.index, t.tracker.path[0]?.edge?.startsWith('route-'));
  }
  projectTrace(point) {
    const p = this.cab.localToWorld(new T.Vector3(...point)).project(this.camera),
      r = this.renderer.domElement.getBoundingClientRect();
    return p.z > -1 && p.z < 1
      ? [r.left + ((p.x + 1) * r.width) / 2, r.top + ((1 - p.y) * r.height) / 2]
      : null;
  }
  drawTrace() {
    disposeGroup(this.traceRoot);
    const t = this.traceSession;
    if (!t) return;
    const edges = this.traceEdges(),
      w = this.state.pending;
    if (this.traceHint) {
      const reference = this.routePoints(t.a, t.b, t.index, t.tracker.path[0]?.edge?.startsWith('route-'));
      const guide = line(this.traceRoot, reference, '#dfbc54', 0.009);
      guide.material = new T.MeshBasicMaterial({
        color: '#dfbc54',
        transparent: true,
        opacity: 0.6,
        depthTest: false,
      });
      guide.userData.affordance = true;
      guide.renderOrder = 50;
    } else {
      for (const edge of edges.filter(
        e => (e.duct && e.id.startsWith('cross')) || (e.duct && e.id.startsWith('vertical')),
      )) {
        const g = line(this.traceRoot, [edge.a, edge.b], '#64c6cc', 0.007);
        g.material = new T.MeshBasicMaterial({
          color: '#64c6cc',
          transparent: true,
          opacity: 0.22,
          depthTest: false,
        });
        g.userData.affordance = true;
        g.renderOrder = 45;
      }
    }
    const points = t.tracker.path.map(sample => t.tracker.position(edges, sample)).filter(Boolean);
    if (points.length > 1) {
      const cable = line(this.traceRoot, points, w.color, 0.006);
      cable.renderOrder = 60;
    }
    const head = t.tracker.head(edges),
      tip = cyl(this.traceRoot, ...head, 0.017, 0.025, '#e3c260', 'z');
    tip.material = new T.MeshBasicMaterial({ color: '#f5d36f', depthTest: false });
    tip.userData.affordance = true;
    tip.renderOrder = 80;
    this.updateTraceBadge();
    this.dirty = true;
  }
  updateTraceBadge() {
    if (!this.traceSession) {
      this.traceBadge.hidden = true;
      return;
    }
    const p = this.projectTrace(this.traceSession.tracker.head(this.traceEdges())),
      r = this.el.getBoundingClientRect();
    this.traceBadge.hidden = !p;
    if (p) {
      this.traceBadge.style.left = p[0] - r.left + 'px';
      this.traceBadge.style.top = p[1] - r.top + 'px';
      this.traceBadge.textContent = this.traceSession.tracker.started ? 'Retome aqui' : 'Inicie na origem';
    }
  }
  fitCableRoute() {
    if (this.vr?.active) return;
    const w = this.state.pending;
    if (!w) return;
    this.setDoor(true);
    const points = this.routePoints(w.a, w.b, this.state.wires.length),
      box3 = new T.Box3().setFromPoints(points);
    const center = box3.getCenter(new T.Vector3()),
      size = box3.getSize(new T.Vector3());
    this.controls.target.copy(center);
    const height = Math.max(size.y + 0.55, (size.x + 0.6) / Math.max(0.4, this.camera.aspect)),
      distance = (height / (2 * Math.tan((this.camera.fov * Math.PI) / 360))) * 1.4;
    this.camera.position.copy(center).add(new T.Vector3(0.3, 0.3, Math.max(1.5, distance)));
    this.controls.update();
    this.dirty = true;
  }
  bindTrace() {
    const c = this.renderer.domElement;
    let gesture = null;
    const pause = () => {
      if (!gesture) return;
      gesture = null;
      this.controls.enabled = true;
      if (this.traceSession) {
        this.traceBadge.classList.remove('off-path');
        this.onAction({
          kind: 'tracePause',
          path: this.traceSession.tracker.path.map(p => ({ ...p })),
          usedDuct: this.traceSession.tracker.usedDuct,
        });
        this.onStatus('Percurso pausado. Ajuste a câmera e retome na ponta do cabo.');
        this.drawTrace();
      }
    };
    c.addEventListener(
      'pointerdown',
      e => {
        const t = this.traceSession;
        if (!t || e.button !== 0) return;
        if (gesture) {
          pause();
          return;
        }
        const head = this.projectTrace(t.tracker.head(this.traceEdges()));
        if (
          !head ||
          Math.hypot(e.clientX - head[0], e.clientY - head[1]) > (e.pointerType === 'touch' ? 46 : 32)
        )
          return;
        e.preventDefault();
        e.stopImmediatePropagation();
        this.controls.enabled = false;
        c.setPointerCapture(e.pointerId);
        gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' };
        this.traceBadge.textContent = 'Conduza pela canaleta';
      },
      true,
    );
    c.addEventListener(
      'pointermove',
      e => {
        if (!gesture || e.pointerId !== gesture.id || !this.traceSession) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const t = this.traceSession,
          edges = this.traceEdges(),
          steps = Math.ceil(Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) / 5) || 1;
        let result = null;
        for (let n = 1; n <= steps; n++) {
          const x = gesture.x + ((e.clientX - gesture.x) * n) / steps,
            y = gesture.y + ((e.clientY - gesture.y) * n) / steps;
          result = t.tracker.advance([x, y], edges, p => this.projectTrace(p), gesture.touch ? 34 : 24);
          if (result.complete) break;
        }
        gesture.x = e.clientX;
        gesture.y = e.clientY;
        this.traceBadge.classList.toggle('off-path', !result?.accepted);
        this.drawTrace();
        if (result?.complete) {
          gesture = null;
          this.controls.enabled = true;
          const path = t.tracker.path.map(p => ({ ...p }));
          this.traceSession = null;
          this.onAction({ kind: 'traceComplete', path });
        }
      },
      true,
    );
    c.addEventListener(
      'pointerup',
      e => {
        if (!gesture || e.pointerId !== gesture.id) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        pause();
      },
      true,
    );
    c.addEventListener('pointercancel', pause, true);
    window.addEventListener('blur', pause);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') pause();
    });
  }

  beginPartDrag(item) {
    this.endPartDrag();
    this.dragItem = item;
    this.dragPlane = new T.Plane();
    const direction = this.camera.getWorldDirection(new T.Vector3());
    const origin = this.controls.target.clone().addScaledVector(direction, -0.25);
    this.dragPlane.setFromNormalAndCoplanarPoint(direction, origin);
    const terminals = this.terminals,
      hosts = this.hosts;
    this.terminals = {};
    this.hosts = {};
    try {
      if (item.startsWith('body:')) {
        const id = item.slice(5);
        this.component(this.dragRoot, id, new T.Vector3(), { body: true });
        if (['S0', 'S1'].includes(id)) this.buttonFront(id, { body: true }, this.dragRoot, 0, 0);
      } else if (item === 'flange') this.flangeModel(this.dragRoot, 'S0', {});
      else if (['NA', 'NF'].includes(item))
        this.blockModel(this.dragRoot, item === 'NF' ? 'S0' : 'S1', { block: item });
      else if (item.startsWith('label:')) {
        box(this.dragRoot, 0, 0, 0, 0.16, 0.038, 0.003, '#e4ebee');
        label(this.dragRoot, item.slice(6), 0, 0, 0.002, 0.16, 0.038);
      } else if (item === 'ferrule') {
        cyl(this.dragRoot, 0, 0, 0, 0.009, 0.07, '#aebfca', 'y', 0.8);
        cyl(this.dragRoot, 0, -0.04, 0, 0.015, 0.025, '#9cd4df', 'y');
      }
    } finally {
      this.terminals = terminals;
      this.hosts = hosts;
    }
    this.dragRoot.traverse(o => {
      delete o.userData.action;
      delete o.userData.driverSeat;
    });
    this.dragRoot.visible = true;
    this.controls.enabled = false;
    this.dirty = true;
  }
  movePartDrag(e, action = null) {
    if (!this.dragItem) return;
    const r = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, (-(e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.pointer, this.camera);
    const point = new T.Vector3();
    if (!this.ray.ray.intersectPlane(this.dragPlane, point)) return;
    this.dragRoot.position.copy(point);
    this.dragRoot.quaternion.copy(this.camera.quaternion);
    if (action) {
      let target = null;
      this.scene.traverse(o => {
        const a = o.userData.action;
        if (!target && a && Object.entries(action).every(([k, v]) => a[k] === v)) target = o;
      });
      if (target) {
        target.getWorldPosition(point);
        this.dragRoot.position.copy(point);
        this.dragRoot.quaternion.copy(target.getWorldQuaternion(new T.Quaternion()));
        const normal = new T.Vector3(0, 0, 1).applyQuaternion(this.dragRoot.quaternion);
        this.dragRoot.position.addScaledVector(
          normal,
          (this.dragItem.startsWith('body:') ? 0.05 : 0.008) * CAB_S,
        );
      }
    }
    this.dirty = true;
  }
  endPartDrag() {
    if (!this.dragRoot) return;
    disposeGroup(this.dragRoot);
    this.dragRoot.position.set(0, 0, 0);
    this.dragRoot.quaternion.identity();
    this.dragRoot.visible = false;
    this.dragItem = null;
    this.controls.enabled = true;
    this.dirty = true;
  }

  visibleObject(o) {
    for (let p = o; p; p = p.parent)
      if (!p.visible || p === this.ghost || p === this.dragRoot || p === this.traceRoot) return false;
    return true;
  }
  driverHit(e) {
    if (this.toolId !== 'driver') return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    this.scene.updateMatrixWorld(true);
    this.camera.updateMatrixWorld(true);
    let best = null;
    this.scene.traverse(o => {
      if (!o.userData.driverSeat || !this.visibleObject(o)) return;
      const action = o.userData.action;
      if (!this.onHold(action)) return;
      const point = o.getWorldPosition(new T.Vector3()),
        normal = new T.Vector3(0, 0, 1).applyQuaternion(o.parent.getWorldQuaternion(new T.Quaternion()));
      if (normal.dot(this.camera.position.clone().sub(point)) <= 0) return;
      const p = point.clone().project(this.camera);
      if (p.z < -1 || p.z > 1) return;
      const d = Math.hypot(
        e.clientX - r.left - ((p.x + 1) * r.width) / 2,
        e.clientY - r.top - ((1 - p.y) * r.height) / 2,
      );
      if (d > 24 || (best && d >= best.distance)) return;
      const direction = point.clone().sub(this.camera.position).normalize(),
        test = new T.Raycaster(this.camera.position, direction);
      const hit = test
        .intersectObjects(
          this.scene.children.filter(c => c !== this.ghost),
          true,
        )
        .find(h => h.object.isMesh && this.visibleObject(h.object));
      if (hit && hit.distance < point.distanceTo(this.camera.position) - 0.014) return;
      best = { action, point, normal, object: o, distance: d };
    });
    return best;
  }
  pick(e) {
    if (/^tip[AB]$/.test(this.state?.held || '') && this.state.pending && this.doorAngle > 0.3) {
      const id = this.state.held === 'tipA' ? this.state.pending.a : this.state.pending.b,
        target = this.terminals[id];
      if (target && this.visibleObject(target)) {
        this.camera.updateMatrixWorld(true);
        this.scene.updateMatrixWorld(true);
        const point = target.getWorldPosition(new T.Vector3()),
          p = point.clone().project(this.camera),
          r = this.renderer.domElement.getBoundingClientRect();
        if (
          p.z > -1 &&
          p.z < 1 &&
          Math.hypot(
            e.clientX - r.left - ((p.x + 1) * r.width) / 2,
            e.clientY - r.top - ((1 - p.y) * r.height) / 2,
          ) < 22
        )
          return { action: { kind: 'terminal', id }, point, object: target };
      }
    }
    const near = this.driverHit(e);
    if (near) return near;
    const r = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, (-(e.clientY - r.top) / r.height) * 2 + 1);
    this.camera.updateMatrixWorld(true);
    this.scene.updateMatrixWorld(true);
    this.ray.setFromCamera(this.pointer, this.camera);
    const hits = this.ray.intersectObjects(
      this.scene.children.filter(o => o !== this.ghost),
      true,
    );
    for (const h of hits) {
      if (!h.object.isMesh || !this.visibleObject(h.object)) continue;
      let o = h.object;
      while (o && !o.userData.action) o = o.parent;
      if (o?.userData.action) return { action: o.userData.action, point: h.point, object: o };
      return null;
    }
    return null;
  }
  placeDriver(h) {
    const normal =
      h.normal ||
      new T.Vector3(0, 0, 1).applyQuaternion(h.object.parent.getWorldQuaternion(new T.Quaternion()));
    this.toolQuaternion = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), normal);
    this.ghost.quaternion.copy(this.toolQuaternion);
    this.ghost.position.copy(h.point).addScaledVector(normal, 0.008 * CAB_S);
    this.ghost.visible = true;
    this.dirty = true;
  }
  workFeedback(point, text, progress) {
    const r = point.clone().project(this.camera);
    this.tightenMarker.hidden = false;
    this.tightenMarker.style.left = ((r.x + 1) * this.el.clientWidth) / 2 + 'px';
    this.tightenMarker.style.top = ((1 - r.y) * this.el.clientHeight) / 2 + 'px';
    this.tightenMarker.style.setProperty('--turn', Math.round(progress * 360) + 'deg');
    this.tightenMarker.querySelector('b').textContent = text;
  }
  bind() {
    const c = this.renderer.domElement;
    let down = null,
      hold = null,
      feedbackTimer = null;
    const stop = (cancelled = false) => {
      if (hold) {
        clearTimeout(hold);
        hold = null;
        if (cancelled) this.onStatus('Aperto interrompido. Mantenha pressionado o parafuso até completar.');
      }
      this.controls.enabled = true;
      this.animatingTool = null;
      this.ghost.visible = false;
      this.tightenMarker.hidden = true;
      this.dirty = true;
    };
    c.addEventListener(
      'pointerdown',
      e => {
        if (e.button !== 0) return;
        if (down && e.pointerId !== down.id) {
          down = null;
          stop(true);
          return;
        }
        const h = this.pick(e);
        down = { x: e.clientX, y: e.clientY, h, id: e.pointerId };
        if (h && this.onHold(h.action)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          clearTimeout(feedbackTimer);
          this.controls.enabled = false;
          c.setPointerCapture(e.pointerId);
          this.placeDriver(h);
          this.workPoint = h.point.clone();
          this.animatingTool = performance.now();
          this.workFeedback(this.workPoint, 'Apertando · mantenha pressionado', 0);
          this.onStatus('Chave encaixada. Mantenha pressionado para apertar.');
          hold = setTimeout(() => {
            hold = null;
            down = null;
            this.animatingTool = null;
            this.ghost.visible = false;
            this.onAction(h.action, true);
            this.controls.enabled = true;
            this.workFeedback(this.workPoint, 'Aperto concluído', 1);
            feedbackTimer = setTimeout(() => {
              this.tightenMarker.hidden = true;
              this.dirty = true;
            }, 1000);
          }, 850);
        }
      },
      true,
    );
    c.addEventListener('pointerup', e => {
      if (!down) return;
      const d = down;
      down = null;
      const wasHolding = !!hold;
      stop(wasHolding);
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 12 && !wasHolding) this.onAction(d.h?.action, false);
    });
    c.addEventListener('pointercancel', () => {
      down = null;
      stop(true);
    });
    c.addEventListener('lostpointercapture', () => {
      if (hold) {
        down = null;
        stop(true);
      }
    });
    window.addEventListener('pointerup', () => {
      if (hold) {
        down = null;
        stop(true);
      }
    });
    window.addEventListener('blur', () => {
      down = null;
      stop(true);
    });
    c.addEventListener('pointermove', e => {
      if (hold) {
        if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 34) {
          down = null;
          stop(true);
        }
        return;
      }
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) down = null;
      const h = this.pick(e);
      this.ghost.visible = false;
      if (h && this.toolId === 'driver' && this.onHold(h.action)) this.placeDriver(h);
      else if (h && this.toolId !== 'hand' && this.toolId !== 'wire' && this.toolId !== 'driver') {
        this.ghost.position.copy(h.point).add(new T.Vector3(0, 0, 0.08));
        this.ghost.visible = true;
      }
      this.dirty = true;
      const tip = document.getElementById('tooltip');
      if (h) {
        tip.textContent =
          this.actionName(h.action) + (this.onHold(h.action) ? ' · mantenha pressionado' : '');
        tip.style.left = e.clientX + 15 + 'px';
        tip.style.top = e.clientY + 12 + 'px';
        tip.hidden = false;
        c.style.cursor = 'pointer';
      } else {
        tip.hidden = true;
        c.style.cursor = 'grab';
      }
    });
    c.addEventListener('pointerleave', () => {
      if (!hold) {
        this.ghost.visible = false;
        this.dirty = true;
      }
      document.getElementById('tooltip').hidden = true;
    });
  }

  actionName(a) {
    if (a.kind === 'route') return 'Canaleta · acomodar o condutor no percurso';
    if (a.kind === 'terminal' && a.id.startsWith('X'))
      return (this.names?.[a.id] || a.id) + ' · DN-T12-A, aperto por parafuso';
    if (a.kind === 'door') return this.doorTarget > 0 ? 'Fechar porta do painel' : 'Abrir porta do painel';
    return a.kind === 'slot'
      ? a.id + ' · ponto de montagem'
      : a.kind === 'terminal'
        ? this.names?.[a.id] || a.id
        : a.kind === 'mount'
          ? a.id +
            ' · ' +
            ({
              screw: 'parafuso de fixação',
              latch: 'trava do trilho',
              label: 'porta-etiqueta',
              snap: 'bloco de contato',
              pull: 'corpo / retenção',
            }[a.op] || 'componente')
          : a.kind === 'wire'
            ? {
                cut: 'marca de corte',
                tip: 'ponta ' + a.end,
                label: 'identificação da ponta ' + a.end,
                discard: 'descarte de fio',
              }[a.op]
            : a.kind === 'button'
              ? a.id
              : a.kind === 'wirePath'
                ? 'Condutor · remover'
                : '';
  }
  animate(time = performance.now()) {
    if (this.fallback) requestAnimationFrame(() => this.animate());
    let moving = false;
    if (Math.abs(this.doorAngle - this.doorTarget) > 0.001) {
      this.doorAngle += (this.doorTarget - this.doorAngle) * 0.095;
      this.door.rotation.y = this.doorAngle;
      moving = true;
      this.dirty = true;
    }
    if (moving && this.state) {
      this.redrawWires();
      if (this.traceSession) this.drawTrace();
    }
    if (this.animatingTool) {
      const progress = Math.min(1, (performance.now() - this.animatingTool) / 850);
      this.ghost.quaternion.copy(this.toolQuaternion);
      this.ghost.rotateY(progress * Math.PI * 6);
      this.workFeedback(this.workPoint, 'Apertando · ' + Math.round(progress * 100) + '%', progress);
      this.dirty = true;
    }
    if (!this.vr?.active) this.controls.update();
    this.vr?.update(time);
    this.updateHint();
    this.updateTraceBadge();
    if (!this.fallback) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    if (!this.dirty || performance.now() - (this.lastFrame || 0) < 70) return;
    this.lastFrame = performance.now();
    this.dirty = false;
    this.scene.updateMatrixWorld(true);
    this.main.visible = this.doorAngle > 0.3;
    this.wireRoot.visible = this.doorAngle > 0.3;
    const h = this.el.clientHeight,
      cam = this.camera.position;
    this.scene.traverse(o => {
      if (!o.userData.svgLabel) return;
      const info = o.userData.svgLabel,
        p = info.mesh.getWorldPosition(new T.Vector3()),
        normal = new T.Vector3(0, 0, 1).applyQuaternion(info.mesh.getWorldQuaternion(new T.Quaternion()));
      let inDoor = false;
      for (let parent = info.mesh; parent; parent = parent.parent) if (parent === this.door) inDoor = true;
      const behindClosedDoor =
        this.doorAngle < 0.3 && !inDoor && p.x > -1.26 && p.x < 0.3 && p.y > 0.7 && p.y < 2.8 && p.z < 0.3;
      o.visible =
        (() => {
          for (let parent = info.mesh; parent; parent = parent.parent) if (!parent.visible) return false;
          return true;
        })() &&
        !behindClosedDoor &&
        normal.dot(cam.clone().sub(p)) > 0;
      const size = Math.min(
        110,
        ((info.width / (p.distanceTo(cam) * Math.tan((this.camera.fov * Math.PI) / 360))) * h) / 2,
      );
      info.inner.setAttribute('transform', `scale(${size / 100})`);
    });
    this.renderer.render(this.scene, this.camera);
  }
}
