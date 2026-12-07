// Geometric input shared by the two tracked controllers. No screen coordinates.
export function rayProjection(origin, direction) {
  const length = Math.hypot(...direction),
    z = direction.map(v => v / length),
    seed = Math.abs(z[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
  let x = cross(z, seed);
  const xl = Math.hypot(...x);
  x = x.map(v => v / xl);
  const y = cross(x, z);
  return p => {
    const v = p.map((n, i) => n - origin[i]),
      depth = dot(v, z);
    return depth > 0.02 ? [(dot(v, x) / depth) * 1000, (dot(v, y) / depth) * 1000] : null;
  };
}
export function validDrop(item, a, code) {
  if (!a) return false;
  if (item.startsWith('body:')) return a.kind === 'slot' && a.id === item.slice(5);
  if (item.startsWith('label:'))
    return (
      (a.kind === 'mount' && a.op === 'label' && a.id === item.slice(6)) ||
      (a.kind === 'wire' && a.op === 'label' && item.slice(6) === code)
    );
  if (['flange', 'NA', 'NF'].includes(item)) return a.kind === 'mount' && ['S0', 'S1'].includes(a.id);
  return item === 'ferrule' && a.kind === 'wire' && a.op === 'tip';
}
