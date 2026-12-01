// Damped displacement field. The fixed step and ordered rows prevent mesh folds.
export function createMesh(N = 36) {
  const M = N + 1,
    count = M * M,
    span = 1.7 / N;
  const rest = new Float32Array(count * 2),
    indices = new Uint16Array(N * N * 6);
  const ux = new Float32Array(count),
    uy = new Float32Array(count),
    vx = new Float32Array(count),
    vy = new Float32Array(count);
  const sx = new Float32Array(count),
    sy = new Float32Array(count),
    dynamic = new Float32Array(count * 3);
  for (let j = 0, k = 0; j < M; j++)
    for (let i = 0; i < M; i++) {
      rest[k++] = -0.35 + i * span;
      rest[k++] = -0.35 + j * span;
    }
  for (let j = 0, k = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const a = j * M + i,
        b = a + 1,
        c = a + M,
        d = c + 1;
      indices[k++] = a;
      indices[k++] = c;
      indices[k++] = b;
      indices[k++] = b;
      indices[k++] = c;
      indices[k++] = d;
    }
  let brush = null;
  function hold(u, v) {
    const list = [];
    for (let j = 1; j < N; j++)
      for (let i = 1; i < N; i++) {
        const k = j * M + i,
          dx = rest[k * 2] - u,
          dy = rest[k * 2 + 1] - v;
        const weight = Math.exp(-(dx * dx + dy * dy) / 0.045);
        if (weight > 0.01) list.push([k, weight, ux[k], uy[k]]);
      }
    brush = { u, v, px: 0, py: 0, list };
  }
  function pull(u, v) {
    if (!brush) return 0;
    const x = u - brush.u,
      y = v - brush.v,
      distance = Math.hypot(x, y),
      factor = distance
        ? (0.24 * (1 - Math.exp(-distance / 0.24))) / distance
        : 0;
    brush.px = x * factor;
    brush.py = y * factor;
    return Math.hypot(brush.px, brush.py);
  }
  function poke(u, v, dx, dy, radius = 0.1) {
    for (let k = 0; k < count; k++) {
      const x = rest[k * 2] - u,
        y = rest[k * 2 + 1] - v,
        w = Math.exp(-(x * x + y * y) / (radius * radius));
      vx[k] += dx * w;
      vy[k] += dy * w;
    }
  }
  function step(dt = 1 / 240) {
    for (let j = 1; j < N; j++)
      for (let i = 1; i < N; i++) {
        const k = j * M + i,
          l = k - 1,
          r = k + 1,
          t = k - M,
          b = k + M;
        vx[k] +=
          ((ux[l] + ux[r] + ux[t] + ux[b] - 4 * ux[k]) * 480 -
            ux[k] * 110 -
            vx[k] * 7) *
          dt;
        vy[k] +=
          ((uy[l] + uy[r] + uy[t] + uy[b] - 4 * uy[k]) * 480 -
            uy[k] * 110 -
            vy[k] * 7) *
          dt;
      }
    if (brush)
      for (const [k, w, x, y] of brush.list) {
        vx[k] += ((x + brush.px * w - ux[k]) * 2400 * w - vx[k] * 70 * w) * dt;
        vy[k] += ((y + brush.py * w - uy[k]) * 2400 * w - vy[k] * 70 * w) * dt;
      }
    for (let k = 0; k < count; k++) {
      ux[k] += vx[k] * dt;
      uy[k] += vy[k] * dt;
    }
  }
  function frame() {
    for (let j = 0; j < M; j++)
      for (let i = 0; i < M; i++) {
        const k = j * M + i,
          edge = i === 0 || j === 0 || i === N || j === N;
        sx[k] = edge
          ? ux[k]
          : (ux[k] * 4 + ux[k - 1] + ux[k + 1] + ux[k - M] + ux[k + M]) / 8;
        sy[k] = edge
          ? uy[k]
          : (uy[k] * 4 + uy[k - 1] + uy[k + 1] + uy[k - M] + uy[k + M]) / 8;
      }
    // Enforce a positive gap in each direction in two symmetric passes.
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < M; j++)
        for (let i = 1; i < M; i++) {
          const k = j * M + i;
          sx[k] = Math.max(sx[k], sx[k - 1] - span * 0.8);
        }
      for (let j = 0; j < M; j++)
        for (let i = N - 1; i >= 0; i--) {
          const k = j * M + i;
          sx[k] = Math.min(sx[k], sx[k + 1] + span * 0.8);
        }
      for (let i = 0; i < M; i++)
        for (let j = 1; j < M; j++) {
          const k = j * M + i;
          sy[k] = Math.max(sy[k], sy[k - M] - span * 0.8);
        }
      for (let i = 0; i < M; i++)
        for (let j = N - 1; j >= 0; j--) {
          const k = j * M + i;
          sy[k] = Math.min(sy[k], sy[k + M] + span * 0.8);
        }
    }
    for (let k = 0; k < count; k++) {
      dynamic[k * 3] = sx[k];
      dynamic[k * 3 + 1] = sy[k];
      dynamic[k * 3 + 2] = 1;
    }
    return dynamic;
  }
  return {
    rest,
    indices,
    dynamic,
    hold,
    pull,
    poke,
    step,
    frame,
    release: () => {
      brush = null;
    },
    get pullDistance() {
      return brush ? Math.hypot(brush.px, brush.py) : 0;
    },
  };
}
