/* Oficina de treinamento ao redor do painel: sala, piso, bancadas, armários, luminárias e sinalização.
   Tudo procedural (sem arquivos de modelo). No modo de compatibilidade (SVG) não é construída. */
import * as T from 'three';

const WALL = '#e8ecee',
  BLUE = '#2260d3';
const ROOM = { x0: -6.5, x1: 6.5, y1: 4.6, z0: -0.305, z1: 9.5 };

function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat) {
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(...repeat);
  }
  return tex;
}

function floorTexture() {
  return canvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#b4bcc0';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) {
        const v = 168 + Math.random() * 30;
        ctx.fillStyle = `rgba(${v},${v + 4},${v + 6},0.28)`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3);
      }
      ctx.strokeStyle = '#8f999e';
      ctx.lineWidth = 3;
      for (const p of [0, w / 2]) {
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, h);
        ctx.moveTo(0, p);
        ctx.lineTo(w, p);
        ctx.stroke();
      }
    },
    [ROOM.x1 / 0.6, (ROOM.z1 - ROOM.z0) / 1.2],
  );
}

function signTexture(lines, bg, fg, w = 256, h = 192) {
  return canvasTexture(w, h, (ctx, W, H) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((t, i) => {
      ctx.font = (i === 0 ? 'bold 34px' : 'bold 24px') + ' Arial';
      ctx.fillText(t, W / 2, H * (0.3 + i * 0.26));
    });
  });
}

function boardTexture() {
  return canvasTexture(512, 320, (ctx, w, h) => {
    ctx.fillStyle = '#f7f9fa';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#2260d3';
    ctx.fillStyle = '#2260d3';
    ctx.lineWidth = 3;
    ctx.font = '20px Arial';
    ctx.beginPath();
    ctx.moveTo(40, 60);
    ctx.lineTo(470, 60);
    ctx.moveTo(40, 250);
    ctx.lineTo(470, 250);
    ctx.moveTo(110, 60);
    ctx.lineTo(110, 105);
    ctx.moveTo(110, 145);
    ctx.lineTo(110, 250);
    ctx.moveTo(250, 60);
    ctx.lineTo(250, 130);
    ctx.moveTo(250, 190);
    ctx.lineTo(250, 250);
    ctx.stroke();
    ctx.strokeRect(95, 105, 30, 40);
    ctx.beginPath();
    ctx.arc(250, 160, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillText('S0', 62, 130);
    ctx.fillText('KM1', 290, 165);
    ctx.fillStyle = '#c0392b';
    ctx.fillText('+24 V', 400, 50);
    ctx.fillStyle = '#222';
    ctx.fillText('0 V', 410, 272);
    ctx.font = 'bold 22px Arial';
    ctx.fillText('Partida direta', 330, 120);
  });
}

function screenTexture() {
  return canvasTexture(256, 160, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#1d4fb3');
    g.addColorStop(1, '#0d2c6b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Laboratório Digital', w / 2, h / 2);
    ctx.font = '12px Arial';
    ctx.fillText('Plataforma de Treinamento', w / 2, h / 2 + 20);
  });
}

export function buildWorkshop({ scene, box, cyl, mat }) {
  const g = new T.Group();
  g.name = 'oficina';
  scene.add(g);
  const W = ROOM.x1 - ROOM.x0,
    D = ROOM.z1 - ROOM.z0,
    H = ROOM.y1 + 0.01;
  const cx = (ROOM.x0 + ROOM.x1) / 2,
    cz = (ROOM.z0 + ROOM.z1) / 2;
  /* Decoração não projeta sombra: a luz principal só cobre a área de trabalho. */
  const b = (x, y, z, w, h, d, color, metal = 0) => {
    const m = box(g, x, y, z, w, h, d, color, metal);
    m.castShadow = false;
    return m;
  };
  const plane = (map, x, y, z, w, h, ry = 0, emissive = false) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      emissive
        ? new T.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.55 })
        : new T.MeshStandardMaterial({ map, roughness: 0.8 }),
    );
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };

  /* Casca da sala (visível por dentro) e piso. */
  const shell = new T.Mesh(
    new T.BoxGeometry(W, H, D),
    new T.MeshStandardMaterial({ color: WALL, roughness: 0.95, side: T.BackSide }),
  );
  shell.position.set(cx, H / 2 - 0.01, cz);
  shell.receiveShadow = true;
  g.add(shell);
  const floor = new T.Mesh(
    new T.PlaneGeometry(W, D),
    new T.MeshStandardMaterial({ map: floorTexture(), roughness: 0.5, metalness: 0.05 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, -0.01, cz);
  floor.receiveShadow = true;
  g.add(floor);

  /* Rodapé escuro e faixa azul nas quatro paredes. */
  const band = (x, z, w, d) => {
    b(x, 0.05, z, w, 0.1, d, '#4b5961');
    b(x, 1.0, z, w, 0.05, d, BLUE);
  };
  band(cx, ROOM.z0 + 0.01, W, 0.02);
  band(cx, ROOM.z1 - 0.01, W, 0.02);
  band(ROOM.x0 + 0.01, cz, 0.02, D);
  band(ROOM.x1 - 0.01, cz, 0.02, D);

  /* Teto: vigas, calha de cabos e luminárias. */
  for (const z of [1.2, 3.8, 6.4]) {
    b(cx, ROOM.y1 - 0.12, z, W, 0.2, 0.1, '#5d6a72', 0.5);
    b(cx, ROOM.y1 - 0.22, z, W, 0.025, 0.2, '#6c7981', 0.5);
  }
  for (const x of [-4.2, 4.2]) b(x, ROOM.y1 - 0.18, cz, 0.3, 0.05, D, '#9aa5ab', 0.5);
  const lamp = new T.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 1.6 });
  for (const x of [-3, 0, 3])
    for (const z of [0.9, 3.3, 5.7]) {
      b(x, ROOM.y1 - 0.06, z, 1.3, 0.04, 0.16, '#d4d9dc');
      const m = new T.Mesh(new T.BoxGeometry(1.2, 0.02, 0.1), lamp);
      m.position.set(x, ROOM.y1 - 0.09, z);
      g.add(m);
    }

  /* Parede dos fundos: quadro branco, avisos, extintor e caixa de distribuição. */
  plane(boardTexture(), -3.3, 2.1, -0.29, 1.5, 0.94);
  b(-3.3, 2.1, -0.298, 1.62, 1.06, 0.01, '#8d979d', 0.5);
  b(-3.3, 1.52, -0.27, 1.4, 0.03, 0.04, '#8d979d', 0.5);
  plane(signTexture(['AVISO', 'RISCO ELÉTRICO'], '#f5c518', '#202020'), -4.6, 2.0, -0.292, 0.34, 0.26);
  plane(signTexture(['USE EPI', 'NA OFICINA'], '#2a7d46', '#ffffff'), -4.6, 1.6, -0.292, 0.34, 0.26);
  plane(signTexture(['SAÍDA', '→'], '#2a7d46', '#ffffff'), 5.4, 2.6, -0.292, 0.5, 0.2);
  b(3.5, 1.75, -0.25, 0.5, 0.7, 0.1, '#aab3b8', 0.4);
  b(3.5, 1.75, -0.195, 0.44, 0.62, 0.015, '#c5ccd0', 0.4);
  cyl(g, 4.35, 0.46, -0.2, 0.09, 0.62, '#c0392b', 'y', 0.3).castShadow = false;
  cyl(g, 4.35, 0.82, -0.2, 0.035, 0.1, '#222a2e', 'y', 0.6).castShadow = false;
  plane(signTexture(['EXTINTOR', 'ABC'], '#c0392b', '#ffffff'), 4.35, 1.2, -0.292, 0.3, 0.22);

  /* Janelas na parede esquerda (luz natural). */
  const sky = canvasTexture(64, 64, (ctx, w, h) => {
    const gr = ctx.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#9fd0f5');
    gr.addColorStop(1, '#eaf5fd');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);
  });
  for (const z of [1.6, 4.2, 6.8]) {
    plane(sky, ROOM.x0 + 0.012, 2.55, z, 1.7, 1.2, Math.PI / 2, true);
    b(ROOM.x0 + 0.03, 2.55, z, 0.04, 1.3, 1.8, '#3d474d', 0.4);
    b(ROOM.x0 + 0.045, 2.55, z, 0.02, 1.2, 0.05, '#3d474d');
    b(ROOM.x0 + 0.045, 2.55, z, 0.02, 0.05, 1.7, '#3d474d');
  }

  /* Armários de aço e lixeiras coloridas, parede esquerda. */
  for (let i = 0; i < 6; i++) {
    const z = 0.6 + i * 0.5;
    b(ROOM.x0 + 0.28, 0.98, z, 0.5, 1.9, 0.46, '#1f8f96', 0.2);
    b(ROOM.x0 + 0.54, 1.5, z, 0.012, 0.5, 0.36, '#176d73');
    for (let k = 0; k < 4; k++) b(ROOM.x0 + 0.545, 1.52 + k * 0.05, z, 0.01, 0.015, 0.3, '#0f4f54');
    b(ROOM.x0 + 0.55, 1.0, z + 0.17, 0.02, 0.14, 0.02, '#cfd8dc', 0.6);
  }
  [
    ['#e6b800', 3.8],
    ['#2260d3', 4.35],
    ['#c0392b', 4.9],
    ['#2a9d4a', 5.45],
  ].forEach(([c, z]) => {
    b(ROOM.x0 + 0.4, 0.3, z, 0.42, 0.6, 0.42, c, 0.1);
    b(ROOM.x0 + 0.4, 0.62, z, 0.46, 0.05, 0.46, c, 0.1);
  });

  /* Mesas, computadores e cadeiras, parede direita. */
  const screen = screenTexture();
  for (const z of [1.0, 2.6, 4.2]) {
    const x = ROOM.x1 - 0.5;
    b(x, 0.74, z, 0.75, 0.04, 1.3, '#f2f4f5');
    for (const dz of [-0.6, 0.6]) {
      b(x, 0.36, z + dz, 0.7, 0.72, 0.04, '#9aa5ab', 0.4);
    }
    b(x, 0.6, z, 0.04, 0.3, 1.2, '#aab3b8', 0.4);
    b(x + 0.18, 0.78, z, 0.2, 0.025, 0.55, '#2b2f33');
    b(x + 0.12, 0.85, z, 0.04, 0.08, 0.14, '#23272b');
    b(x + 0.2, 1.1, z, 0.04, 0.5, 0.86, '#17191c');
    plane(screen, x + 0.175, 1.1, z, 0.78, 0.44, -Math.PI / 2, true);
    b(x - 0.1, 0.8, z, 0.28, 0.02, 0.28, '#2b2f33');
    const cxp = x - 0.85;
    cyl(g, cxp, 0.07, z, 0.22, 0.04, '#2b2f33', 'y', 0.4).castShadow = false;
    cyl(g, cxp, 0.25, z, 0.03, 0.34, '#4c555b', 'y', 0.6).castShadow = false;
    b(cxp, 0.47, z, 0.44, 0.07, 0.44, '#1f5fb8');
    b(cxp - 0.2, 0.75, z, 0.06, 0.5, 0.42, '#1f5fb8');
  }

  /* Demarcação de segurança ao redor da bancada. */
  const line = (x, z, w, d) => {
    const m = b(x, -0.005, z, w, 0.01, d, '#e0b41f');
    m.receiveShadow = true;
  };
  line(0, -0.02, 4.7, 0.07);
  line(0, 1.95, 4.7, 0.07);
  line(-2.35, 0.97, 0.07, 2.0);
  line(2.35, 0.97, 0.07, 2.0);

  /* Armário de ferramentas e bancada auxiliar ao fundo, à direita do painel. */
  b(3.4, 0.45, 0.35, 1.2, 0.9, 0.5, '#d9dfe2', 0.3);
  b(3.4, 0.92, 0.35, 1.26, 0.04, 0.56, '#5d6a72', 0.4);
  for (const k of [0, 1, 2]) b(3.4, 0.2 + k * 0.28, 0.61, 1.1, 0.22, 0.02, '#c3cbd0', 0.3);
  return { room: ROOM };
}
