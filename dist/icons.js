/* Miniaturas vetoriais da bandeja: componentes, ferramentas e acessórios, desenhadas no estilo dos modelos 3D. */
const svg = body => `<svg viewBox="0 0 64 44" aria-hidden="true">${body}</svg>`;
const screw = (x, y) =>
  `<circle cx="${x}" cy="${y}" r="2.4" fill="#c9ccd1" stroke="#6b7078" stroke-width=".8"/><path d="M${x - 1.5} ${y}h3" stroke="#6b7078" stroke-width=".8"/>`;
const terms = (x, y, n, gap, c = '#c9ccd1') =>
  Array.from(
    { length: n },
    (_, i) =>
      `<rect x="${x + i * gap}" y="${y}" width="5" height="4" rx="1" fill="${c}" stroke="#6b7078" stroke-width=".7"/>`,
  ).join('');
const ICONS = {
  KM1: svg(
    `<rect x="14" y="3" width="36" height="38" rx="3" fill="#2b3a55"/><rect x="18" y="14" width="28" height="15" rx="1.5" fill="#efe6cf"/><path d="M22 19h20M22 23h14" stroke="#7a6f55" stroke-width="1.4"/><text x="32" y="11" font-size="5.5" text-anchor="middle" fill="#cbd5e6" font-family="sans-serif" font-weight="700">CWC</text>${terms(18, 4.5, 4, 8)}${terms(18, 35, 4, 8)}`,
  ),
  FT1: svg(
    `<rect x="14" y="3" width="36" height="38" rx="3" fill="#d9dde2" stroke="#8a919b"/><rect x="18" y="7" width="12" height="7" rx="1.5" fill="#c0392b"/><rect x="34" y="7" width="12" height="7" rx="1.5" fill="#2f6fd0"/><circle cx="32" cy="24" r="7" fill="#fff" stroke="#6b7078"/><path d="M32 24l4-4" stroke="#262626" stroke-width="1.6"/>${terms(18, 35, 4, 8, '#e8ebef')}`,
  ),
  S0: svg(
    `<rect x="12" y="6" width="40" height="32" rx="4" fill="#e9eaec" stroke="#8a919b"/><circle cx="32" cy="22" r="12" fill="#d42b2b" stroke="#8f1b1b" stroke-width="1.5"/><ellipse cx="28" cy="17" rx="5" ry="3" fill="#ff7b7b" opacity=".6"/>`,
  ),
  S1: svg(
    `<rect x="12" y="6" width="40" height="32" rx="4" fill="#e9eaec" stroke="#8a919b"/><circle cx="32" cy="22" r="12" fill="#2aa84a" stroke="#17692c" stroke-width="1.5"/><ellipse cx="28" cy="17" rx="5" ry="3" fill="#8be3a2" opacity=".6"/>`,
  ),
  X: svg(
    `<rect x="6" y="9" width="52" height="26" rx="2.5" fill="#d9dde2" stroke="#8a919b"/>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${9 + i * 8.2}" y="12" width="6.4" height="20" rx="1.2" fill="#eef0f3" stroke="#9aa1ab" stroke-width=".7"/><circle cx="${12.2 + i * 8.2}" cy="17" r="1.6" fill="#555"/>`).join('')}`,
  ),
  flange: svg(
    `<rect x="9" y="6" width="46" height="32" rx="3" fill="#cfd3d9" stroke="#7d848e"/><circle cx="32" cy="22" r="11" fill="#eceef1" stroke="#7d848e"/>${screw(14, 11)}${screw(50, 33)}`,
  ),
  NF: svg(
    `<rect x="16" y="6" width="32" height="32" rx="2.5" fill="#262a30"/><rect x="21" y="11" width="22" height="9" rx="1" fill="#d42b2b"/><path d="M24 15.5h16" stroke="#fff" stroke-width="1.3"/><text x="32" y="33" font-size="7" text-anchor="middle" fill="#e5e7ea" font-family="sans-serif" font-weight="700">NF</text>`,
  ),
  NA: svg(
    `<rect x="16" y="6" width="32" height="32" rx="2.5" fill="#262a30"/><rect x="21" y="11" width="22" height="9" rx="1" fill="#2aa84a"/><path d="M24 15.5h6M34 15.5h6" stroke="#fff" stroke-width="1.3"/><text x="32" y="33" font-size="7" text-anchor="middle" fill="#e5e7ea" font-family="sans-serif" font-weight="700">NA</text>`,
  ),
  label: svg(
    `<rect x="8" y="14" width="48" height="16" rx="2" fill="#fff" stroke="#8a919b"/><path d="M13 22h26" stroke="#262626" stroke-width="2.2" stroke-linecap="round"/><path d="M44 17v10" stroke="#1ba3c0" stroke-width="3"/>`,
  ),
  ferrule: svg(
    `<path d="M8 22h14" stroke="#b87333" stroke-width="2.6" stroke-linecap="round"/><rect x="22" y="15" width="26" height="14" rx="2" fill="#e8e8e8" stroke="#8a919b"/><rect x="40" y="15" width="8" height="14" rx="1.5" fill="#c9ccd1" stroke="#8a919b"/><path d="M48 22h8" stroke="#b87333" stroke-width="2.6" stroke-linecap="round"/>`,
  ),
  driver: svg(
    `<rect x="6" y="17" width="26" height="11" rx="5.5" fill="#d87a1e"/><rect x="9" y="19" width="20" height="7" rx="3.5" fill="#f2a24a"/><rect x="32" y="21" width="22" height="3.2" fill="#aab0b8"/><path d="M54 19.5v6l5-3z" fill="#7d848e"/>`,
  ),
  cutter: svg(
    `<path d="M32 22L12 6M32 22L12 38" stroke="#aab0b8" stroke-width="5" stroke-linecap="round"/><path d="M32 22L54 36M32 22L54 8" stroke="#d42b2b" stroke-width="6" stroke-linecap="round"/><circle cx="32" cy="22" r="3" fill="#555"/>`,
  ),
  stripper: svg(
    `<path d="M10 10l22 12-22 12" fill="none" stroke="#aab0b8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M54 10L32 22l22 12" fill="none" stroke="#2f6fd0" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="22" r="3" fill="#555"/><rect x="14" y="19" width="10" height="6" rx="1" fill="#e8e8e8" stroke="#6b7078" stroke-width=".8"/>`,
  ),
  crimper: svg(
    `<path d="M8 8l24 14-24 14" fill="none" stroke="#6b7078" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M56 8L32 22l24 14" fill="none" stroke="#e0a21a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="22" r="3.2" fill="#333"/><rect x="25" y="17" width="14" height="10" rx="2" fill="none" stroke="#fff" stroke-width="1.3" stroke-dasharray="2 2"/>`,
  ),
  remove: svg(
    `<path d="M8 22l12-12h30a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H20z" fill="#e9eaec" stroke="#8a919b"/><path d="M29 17l12 10M41 17L29 27" stroke="#d42b2b" stroke-width="3" stroke-linecap="round"/>`,
  ),
};
export function icon(id) {
  if (/^X[1-4]$/.test(id)) return ICONS.X;
  if (id.startsWith('label:')) return ICONS.label;
  return ICONS[id] || '';
}
export function wireIcon(color) {
  return svg(
    `<path d="M6 32C20 32 20 12 34 12s14 10 20 10" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round"/><circle cx="56" cy="22" r="3" fill="#c9ccd1" stroke="#6b7078" stroke-width=".8"/>`,
  );
}
