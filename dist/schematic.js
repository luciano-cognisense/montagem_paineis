/* Esquema elétrico do comando 24 Vcc (diagrama em escada) e tabela de ligações com estado. */
const GREEN = '#1f9d55',
  PENDING = '#9aa1ab',
  INK = '#222';
const t = (x, y, s, o = {}) =>
  `<text x="${x}" y="${y}" font-size="${o.size || 10}" text-anchor="${o.anchor || 'middle'}" fill="${o.fill || INK}" stroke="#fff" stroke-width="3" paint-order="stroke" font-family="sans-serif"${o.bold ? ' font-weight="700"' : ''}>${s}</text>`;
const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="3" fill="${INK}"/>`;

/* Condutores: índice em PanelModel.required → trecho desenhado (pontos x,y). */
const SEGMENTS = {
  0: [
    [70, 40],
    [110, 40],
  ],
  1: [
    [70, 380],
    [110, 380],
  ],
  2: [
    [160, 40],
    [160, 78],
  ],
  3: [
    [160, 112],
    [160, 130],
  ],
  4: [
    [160, 164],
    [160, 200],
  ],
  5: [
    [160, 200],
    [120, 200],
    [120, 215],
  ],
  6: [
    [160, 200],
    [200, 200],
    [200, 215],
  ],
  7: [
    [120, 255],
    [120, 275],
    [160, 275],
  ],
  8: [
    [200, 255],
    [200, 275],
    [160, 275],
  ],
  9: [
    [160, 275],
    [160, 300],
  ],
  10: [
    [160, 345],
    [160, 380],
  ],
  11: [
    [440, 40],
    [440, 190],
  ],
  12: [
    [440, 240],
    [440, 380],
  ],
  13: [
    [320, 40],
    [320, 100],
  ],
  14: [
    [320, 140],
    [320, 190],
  ],
  15: [
    [320, 240],
    [320, 380],
  ],
  16: [
    [560, 40],
    [560, 100],
  ],
  17: [
    [560, 140],
    [560, 190],
  ],
  18: [
    [560, 240],
    [560, 380],
  ],
};
const LABEL_AT = { 0: [90, 33], 1: [90, 373] };

function contact(x, y, nc, top, bottom, name) {
  /* contato de 40 px: terminais em y e y+40 */
  const blade = nc
    ? `<path d="M${x} ${y + 8}V${y + 14}L${x - 10} ${y + 26}" fill="none" stroke="${INK}" stroke-width="1.6"/><path d="M${x - 7} ${y + 14}H${x + 4}" stroke="${INK}" stroke-width="1.6"/>`
    : `<path d="M${x} ${y + 8}V${y + 14}L${x - 10} ${y + 26}" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
  return `<path d="M${x} ${y}V${y + 8}M${x} ${y + 26}V${y + 40}" stroke="${INK}" stroke-width="1.6" fill="none"/>${blade}${nc ? `<path d="M${x - 10} ${y + 26}H${x + 3}" stroke="${INK}" stroke-width="1.6"/>` : ''}
    ${t(x + 8, y + 7, top, { size: 8, anchor: 'start' })}${t(x + 8, y + 37, bottom, { size: 8, anchor: 'start' })}${t(x - 16, y + 24, name, { size: 9, anchor: 'end', bold: true })}`;
}
function pushbutton(x, y, nc, top, bottom, name) {
  return (
    contact(x, y, nc, top, bottom, name) +
    `<path d="M${x - 14} ${y + 20}H${x - 22}M${x - 12} ${y + 14}V${y + 28}" stroke="${INK}" stroke-width="1.2" stroke-dasharray="2 2"/>`
  );
}
function lamp(x, y, name, fill) {
  return `<circle cx="${x}" cy="${y}" r="15" fill="${fill}" stroke="${INK}" stroke-width="1.6"/><path d="M${x - 10.6} ${y - 10.6}L${x + 10.6} ${y + 10.6}M${x + 10.6} ${y - 10.6}L${x - 10.6} ${y + 10.6}" stroke="${INK}" stroke-width="1.4"/>${t(x + 22, y + 4, name, { size: 10, anchor: 'start', bold: true })}${t(x - 8, y - 19, '+', { size: 9, anchor: 'end' })}`;
}
function coil(x, y) {
  return `<rect x="${x - 22}" y="${y}" width="44" height="45" fill="#fff" stroke="${INK}" stroke-width="1.6"/>${t(x, y + 28, 'KM1', { size: 11, bold: true })}${t(x + 6, y + 10, 'A1', { size: 8, anchor: 'start' })}${t(x + 6, y + 42, 'A2', { size: 8, anchor: 'start' })}`;
}
function block(x, y, name) {
  return `<rect x="${x - 15}" y="${y - 7}" width="30" height="14" rx="2" fill="#e9edf0" stroke="${INK}"/>${t(x, y + 4, name, { size: 9, bold: true })}`;
}

export function schematicSVG(wires, required, key) {
  const have = new Set(wires.map(w => key(w[0], w[1])));
  const done = required.map(w => have.has(key(w[0], w[1])));
  const seg = i => {
    const pts = SEGMENTS[i];
    const d = pts.map((p, k) => (k ? 'L' : 'M') + p[0] + ' ' + p[1]).join('');
    const label = LABEL_AT[i] || [pts[0][0] + 6, (pts[0][1] + pts[1][1]) / 2 + (pts.length === 2 ? 0 : 0)];
    const showLabel = pts.length === 2 && Math.abs(pts[0][1] - pts[1][1]) >= 30 && !LABEL_AT[i];
    return `<path d="${d}" fill="none" stroke="${done[i] ? GREEN : PENDING}" stroke-width="${done[i] ? 3 : 2.2}" ${done[i] ? '' : 'stroke-dasharray="5 4"'} stroke-linecap="round" stroke-linejoin="round"/>${
      showLabel || LABEL_AT[i]
        ? t(label[0], label[1] + (LABEL_AT[i] ? 0 : 3), 'C' + String(i + 1).padStart(2, '0'), {
            size: 8,
            anchor: 'start',
            fill: done[i] ? GREEN : '#6b7078',
          })
        : ''
    }`;
  };
  const body = `
    <rect x="8" y="30" width="62" height="360" rx="6" fill="#eef2f5" stroke="${INK}" stroke-width="1.2"/>
    ${t(39, 215, 'PS1', { size: 12, bold: true })}${t(39, 230, '24 Vcc', { size: 9 })}${t(39, 55, '+', { size: 16, bold: true })}${t(39, 375, '−', { size: 16, bold: true })}
    <path d="M110 40H620M110 380H620" stroke="${INK}" stroke-width="4"/>
    ${required.map((_, i) => seg(i)).join('')}
    ${t(625, 44, '+24 V · X1', { size: 9, anchor: 'start', bold: true })}${t(625, 384, '0 V · X2', { size: 9, anchor: 'start', bold: true })}
    ${block(160, 40, 'X1:1')}${block(320, 40, 'X1:3')}${block(440, 40, 'X1:2')}${block(560, 40, 'X1:4')}
    ${block(160, 380, 'X2:1')}${block(320, 380, 'X2:3')}${block(440, 380, 'X2:2')}${block(560, 380, 'X2:4')}
    ${pushbutton(160, 78, true, '1', '2', 'S0')}
    ${contact(160, 130, true, '95', '96', 'FT1')}
    ${block(160, 200, 'X3')}${block(160, 275, 'X4')}
    ${pushbutton(120, 215, false, '3', '4', 'S1')}
    ${contact(200, 215, false, '13', '14', 'KM1')}
    ${coil(160, 300)}
    ${contact(320, 100, false, '23', '24', 'KM1')}${lamp(320, 215, 'H2', '#cfe9d6')}
    ${lamp(440, 215, 'H1', '#f4f0e0')}
    ${contact(560, 100, false, '97', '98', 'FT1')}${lamp(560, 215, 'H3', '#f6dfb1')}
    ${t(320, 58, 'Retenção', { size: 8, fill: '#555' })}${t(440, 58, 'Energizado', { size: 8, fill: '#555' })}${t(560, 58, 'Falha térmica', { size: 8, fill: '#555' })}
    ${t(160, 20, 'Partida com retenção', { size: 9, fill: '#555' })}`;
  const n = done.filter(Boolean).length;
  return {
    done,
    html: `<figure class="schematic"><svg viewBox="0 0 700 400" role="img" aria-label="Esquema elétrico do comando 24 Vcc em diagrama de escada">${body}</svg><figcaption>Esquema do comando 24 Vcc · <b>${n}/${required.length}</b> ligações feitas. Linha verde = conectada; cinza tracejada = pendente. Símbolos conforme IEC 60617 (a confirmar na norma adotada).</figcaption></figure>`,
  };
}

export function connectionTable(wires, required, names, colorOf) {
  const have = new Map(wires.map(w => [[w[0], w[1]].sort().join('|'), w[2]]));
  const rows = required.map((w, i) => {
    const color = have.get([w[0], w[1]].sort().join('|'));
    return (
      `<tr class="${color ? 'ok' : ''}"><td>C${String(i + 1).padStart(2, '0')}</td><td>${names[w[0]]}</td><td>${names[w[1]]}</td>` +
      `<td>${colorOf ? colorOf(color) : ''}</td><td class="state">${color ? '✓' : '○'}</td></tr>`
    );
  });
  return `<table class="wiring"><thead><tr><th>Fio</th><th>Origem</th><th>Destino</th><th>Cor</th><th>Feito</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}
