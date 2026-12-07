const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t),
  distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
export class CableTrace {
  constructor() {
    this.path = [];
    this.started = false;
    this.complete = false;
    this.usedDuct = false;
  }
  position(edges, sample) {
    const edge = edges.find(e => e.id === sample.edge);
    return edge ? lerp(edge.a, edge.b, sample.t) : null;
  }
  head(edges) {
    return this.path.length ? this.position(edges, this.path.at(-1)) : edges[0].a;
  }
  advance(pointer, edges, project, tolerance = 30) {
    if (this.complete) return { accepted: false, complete: true };
    const previous = this.head(edges);
    let candidate = null;
    for (const edge of edges) {
      const a = project(edge.a),
        b = project(edge.b);
      if (!a || !b) continue;
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        len = dx * dx + dy * dy,
        t = len ? Math.max(0, Math.min(1, ((pointer[0] - a[0]) * dx + (pointer[1] - a[1]) * dy) / len)) : 0,
        point = lerp(edge.a, edge.b, t),
        screen = [a[0] + dx * t, a[1] + dy * t],
        gap = Math.hypot(pointer[0] - screen[0], pointer[1] - screen[1]);
      if (gap > tolerance || distance(point, previous) > 0.24) continue;
      const score = gap + distance(point, previous) * 10;
      if (!candidate || score < candidate.score)
        candidate = { edge: edge.id, t, point, score, duct: edge.duct };
    }
    if (!candidate) return { accepted: false, complete: false };
    this.started = true;
    if (!this.path.length) this.path.push({ edge: edges[0].id, t: 0 });
    const last = this.head(edges);
    if (distance(last, candidate.point) > 0.006) {
      const priorIndex = this.path.findLastIndex(
        (p, i) => i < this.path.length - 3 && distance(this.position(edges, p), candidate.point) < 0.012,
      );
      if (priorIndex >= 0) this.path.length = priorIndex + 1;
      this.path.push({ edge: candidate.edge, t: candidate.t });
    }
    this.usedDuct ||= !!candidate.duct;
    const target = edges.find(e => e.destination);
    if (target && this.usedDuct && candidate.edge === target.id && candidate.t > 0.94) {
      this.path.push({ edge: target.id, t: 1 });
      this.complete = true;
    }
    return { accepted: true, complete: this.complete };
  }
}
