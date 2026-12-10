// The perspective transform that puts a w×h rectangle onto four corners
// (openspec add-design-views, mockup scenes). Pure maths, browser-safe.

type Pt = [number, number];

/** Solves the 8×8 system for the homography from the unit-free rect (0,0)-(w,h) to `to`; null when the corners are degenerate. */
export function homography(w: number, h: number, to: Pt[]): number[] | null {
  if (to.length !== 4 || !(w > 0) || !(h > 0)) return null;
  const from: Pt[] = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
  const a: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = from[i];
    const [u, v] = to[i];
    a.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    a.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  // Gaussian elimination with partial pivoting.
  const n = 8;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    if (Math.abs(a[p][c]) < 1e-12) return null;
    [a[c], a[p]] = [a[p], a[c]];
    [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = a[r][c] / a[c][c];
      if (f === 0) continue;
      for (let k = c; k < n; k++) a[r][k] -= f * a[c][k];
      b[r] -= f * b[c];
    }
  }
  return b.map((v, i) => v / a[i][i]);
}

/** Applies a homography to a point. */
export function project(hm: number[], x: number, y: number): Pt {
  const d = hm[6] * x + hm[7] * y + 1;
  return [(hm[0] * x + hm[1] * y + hm[2]) / d, (hm[3] * x + hm[4] * y + hm[5]) / d];
}

/** CSS `matrix3d(...)` for transform-origin 0 0 that maps a w×h element onto `corners` (clockwise from top left). */
export function quadMatrix3d(w: number, h: number, corners: Pt[]): string | null {
  const m = homography(w, h, corners);
  if (!m) return null;
  const [a, b, c, d, e, f, g, hh] = m;
  // Column-major 4×4: x' = a x + b y + c, y' = d x + e y + f, w = g x + hh y + 1.
  const values = [a, d, 0, g, b, e, 0, hh, 0, 0, 1, 0, c, f, 0, 1];
  return `matrix3d(${values.map((v) => (Math.abs(v) < 1e-12 ? 0 : Number(v.toPrecision(10)))).join(',')})`;
}
