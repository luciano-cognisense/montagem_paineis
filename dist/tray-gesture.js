// Horizontal touch swipes browse; upward touch movement lifts a part.
export function trayGesture(pointerType, dx, dy) {
  if (Math.hypot(dx, dy) < 9) return 'pending';
  if (pointerType !== 'touch') return 'drag';
  if (Math.abs(dx) > Math.abs(dy)) return 'scroll';
  return dy < 0 ? 'drag' : 'scroll';
}
