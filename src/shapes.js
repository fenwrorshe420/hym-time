// Основни облици: секој дел од салата и справите се гради од нив, директно во низите за графичката.
// Секој облик е затворена мрежа со заоблени рабови и заеднички темиња (мазно, а лесно за телефон).
import { Vector2, Vector3, Matrix4, Quaternion, Euler, ShapeUtils } from "three";

export const PI = Math.PI, HP = PI / 2, S2 = [-1, 1];
export const UP = new Vector3(0, 1, 0), ZV = new Vector3(0, 0, 1);

// ниво на детали: true = целосно (одблиску), false = лесна верзија на истата справа (од далеку, сенки, огледала)
export let FINE = true;
export const setFine = (v) => { FINE = v; };

// ---------- Каде се запишуваат темињата ----------
// p = едноставни бои, t = со слика (конзоли, постери), s = површини со шара (плочки, малтер, трева)
class Buf {
  constructor(uv) { this.nv = this.ni = 0; this.P = new Float32Array(9e3); this.N = new Int8Array(12e3); this.U = uv ? new Float32Array(6e3) : null; this.I = new Uint32Array(18e3); }
  need(v, i) {
    const grow = (a, n) => { if (a.length >= n) return a; const b = new a.constructor(Math.max(n, a.length * 1.7 | 0)); b.set(a); return b; };
    this.P = grow(this.P, (this.nv + v) * 3); this.N = grow(this.N, (this.nv + v) * 4); if (this.U) this.U = grow(this.U, (this.nv + v) * 2); this.I = grow(this.I, this.ni + i);
  }
}
export const KEYS = ["p", "t", "s"];
const fresh = () => ({ p: new Buf(false), t: new Buf(true), s: new Buf(true) });
let sink = fresh();
// правоаголникот на сликата во заедничкиот атлас: uv 0..1 -> место во атласот

// ---------- Поставување ----------
const base = new Matrix4();
const _e = new Euler(0, 0, 0, "YXZ"), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(1, 1, 1), _d = new Vector3();
const _m = new Matrix4(), _mm = new Matrix4(), _mb = new Matrix4(), IDENT = new Matrix4();
export const xf = (x, y, z, ry = 0, rx = 0, rz = 0) => _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s);
export const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1], X: [-1, 0, 0], Y: [0, -1, 0], Z: [0, 0, -1] };
export const aim = (x, y, z, ax) => { const v = AXES[ax] || ax; _d.set(v[0], v[1], v[2]).normalize(); return _m.compose(_p.set(x, y, z), _q.setFromUnitVectors(UP, _d), _s); };
// како aim, но z оди по оската
export const aimZ = (x, y, z, ax) => { const v = AXES[ax] || ax; _d.set(v[0], v[1], v[2]).normalize(); return _m.compose(_p.set(x, y, z), _q.setFromUnitVectors(ZV, _d), _s); };
// вметната рамка: се гради во свои координати, па се става на место
export function on(x, y, z, ry, rx, rz, fn) {
  const prev = base.clone();
  base.multiply(_mb.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0)), _s));
  fn(); base.copy(prev);
}
// истото, смалено k пати (нормалите остануваат единични)
let sc = 1; const _k = new Vector3();
export function sized(k, fn) { const prev = base.clone(), q = sc; base.scale(_k.set(k, k, k)); sc *= k; fn(); base.copy(prev); sc = q; }
// површина со шара: мерките на шарата се во метри по самата површина; uvFix ги поместува (плочките да почнат од раб на столб)
let uvFix = null;
export function withUV(f, fn) { const p = uvFix; uvFix = f; fn(); uvFix = p; }

export function put(geo, mat, m) {
  const e = _mm.multiplyMatrices(base, m).elements, { P, N, I, U } = geo, n = P.length / 3, S = sink[mat.s], v0 = S.nv, { uv, i: id } = mat, q1 = 127 / sc;
  S.need(n, I.length);
  const oP = S.P, oN = S.N, oU = S.U, oI = S.I;
  for (let i = 0, a = 0, p = v0 * 3, q = v0 * 4, t = v0 * 2; i < n; i++, a += 3, p += 3, q += 4, t += 2) {
    const x = P[a], y = P[a + 1], z = P[a + 2], u = N[a], v = N[a + 1], w = N[a + 2];
    const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
    const nx = e[0] * u + e[4] * v + e[8] * w, ny = e[1] * u + e[5] * v + e[9] * w, nz = e[2] * u + e[6] * v + e[10] * w;
    oP[p] = X; oP[p + 1] = Y; oP[p + 2] = Z;
    oN[q] = Math.round(nx * q1); oN[q + 1] = Math.round(ny * q1); oN[q + 2] = Math.round(nz * q1); oN[q + 3] = id;
    if (oU) {
      if (uv) { const s = U ? U[i * 2] : 0, r = U ? U[i * 2 + 1] : 0; oU[t] = uv[0] + s * uv[2]; oU[t + 1] = uv[1] + (1 - r) * uv[3]; }
      else {
        const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz); let a1, b1;
        if (ay >= ax && ay >= az) { a1 = X; b1 = Z; } else if (ax >= az) { a1 = Z; b1 = Y; } else { a1 = X; b1 = Y; }
        if (uvFix) [a1, b1] = uvFix(a1, b1, ay >= ax && ay >= az);
        oU[t] = a1; oU[t + 1] = b1;
      }
    }
  }
  for (let i = 0, k = S.ni; i < I.length; i++) oI[k++] = I[i] + v0;
  S.nv += n; S.ni += I.length;
}

// ---------- Мрежа од точки ----------
class Geo {
  constructor() { this.P = []; this.N = []; this.I = []; }
  v(x, y, z, a, b, c) { const l = Math.sqrt(a * a + b * b + c * c) || 1; this.P.push(x, y, z); this.N.push(a / l, b / l, c / l); return this.P.length / 3 - 1; }
  t(i, j, k) { // насоката се усогласува со нормалите: нема превртени страни
    const { P, N } = this, a = i * 3, b = j * 3, c = k * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    if (x * x + y * y + z * z < 1e-17) return;
    if (x * (N[a] + N[b] + N[c]) + y * (N[a + 1] + N[b + 1] + N[c + 1]) + z * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) this.I.push(i, k, j); else this.I.push(i, j, k);
  }
  q(a, b, c, d) { this.t(a, b, c); this.t(a, c, d); }
  band(a, b, n) { for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.q(a + i, a + j, b + j, b + i); } }
  fan(a, n, c) { for (let i = 0; i < n; i++) this.t(a + i, a + (i + 1) % n, c); }
}

// ---------- Рамни кутии и површини ----------
// површините со шара се делат на мрежа: светлото и сенките се чуваат по темиња
const CELL = .42;
function face(G, o, u, v, n, lu, lv, cell) {
  const nu = cell ? Math.max(1, Math.ceil(lu / cell)) : 1, nv = cell ? Math.max(1, Math.ceil(lv / cell)) : 1, s = G.P.length / 3;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * lu, b = j / nv * lv; G.P.push(o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b); G.N.push(n[0], n[1], n[2]); if (G.U) G.U.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = s + j * (nu + 1) + i, b = a + nu + 1; G.I.push(a, a + 1, b + 1, a, b + 1, b); }
}
const X1 = [1, 0, 0], X0 = [-1, 0, 0], Y1 = [0, 1, 0], Y0 = [0, -1, 0], Z1 = [0, 0, 1], Z0 = [0, 0, -1];
export const B = (m, w, h, d, x, y, z, ry, rx, rz) => {
  const G = { P: [], N: [], I: [] }, a = w / 2, b = h / 2, c = d / 2, k = m.s === "s" ? CELL : 0;
  face(G, [-a, -b, c], X1, Y1, Z1, w, h, k); face(G, [a, -b, -c], X0, Y1, Z0, w, h, k);
  face(G, [a, -b, c], Z0, Y1, X1, d, h, k); face(G, [-a, -b, -c], Z1, Y1, X0, d, h, k);
  face(G, [-a, b, c], X1, Z0, Y1, w, d, k); face(G, [-a, -b, -c], X1, Z1, Y0, w, d, k);
  put(G, m, xf(x, y, z, ry, rx, rz));
};
// рамна површина w × h со лице кон +z; за сликите uv е 0..1
export const PL = (m, w, h, x, y, z, ry = 0, rx = 0, rz = 0) => { const G = { P: [], N: [], I: [], U: m.uv ? [] : null }; face(G, [-w / 2, -h / 2, 0], X1, Y1, Z1, w, h, m.s === "s" ? CELL : 0); put(G, m, xf(x, y, z, ry, rx, rz)); };
// слика на под (горната страна на сликата е кон −z)
// рамна плоча од подот: многуаголник [[x, z], …] со лице нагоре
export function flat(m, poly, y = 0) {
  const G = new Geo(); for (const [x, z] of poly) G.v(x, y, z, 0, 1, 0);
  for (const f of ShapeUtils.triangulateShape(poly.map(([x, z]) => new Vector2(x, z)), [])) G.t(f[0], f[1], f[2]);
  put(G, m, IDENT);
}

export const segs = (r) => (FINE ? (r < .008 ? 6 : r < .015 ? 8 : r < .03 ? 10 : r < .06 ? 14 : r < .1 ? 20 : r < .15 ? 26 : r < .2 ? 32 : 38) : r < .015 ? 4 : r < .03 ? 5 : r < .06 ? 7 : r < .1 ? 9 : r < .16 ? 12 : 16);
const lite = (seg) => (FINE ? seg : Math.min(16, Math.max(4, Math.round(seg * .5))));

// --- заоблена кутија: 8 осмини од топка + рабови + страни ---
const OCT = {};
const oi = (i, j) => i * (i + 1) / 2 + j;
function octant(n) {
  if (OCT[n]) return OCT[n];
  const v = [], t = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= i; j++) { const a = i / n * HP, b = i ? j / i * HP : 0; v.push([Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]); }
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { t.push([oi(i, j), oi(i + 1, j + 1), oi(i + 1, j)]); if (j < i) t.push([oi(i, j), oi(i, j + 1), oi(i + 1, j + 1)]); }
  return (OCT[n] = { v, t });
}
function boxR(w, h, d, r, n) {
  const o = octant(n), K = o.v.length, g = new Geo(), cx = w / 2 - r, cy = h / 2 - r, cz = d / 2 - r;
  const id = (x, y, z, k) => ((x > 0) * 4 + (y > 0) * 2 + (z > 0)) * K + k;
  for (const x of S2) for (const y of S2) for (const z of S2) for (const [a, b, c] of o.v) g.v(x * (cx + a * r), y * (cy + b * r), z * (cz + c * r), x * a, y * b, z * c);
  for (const x of S2) for (const y of S2) for (const z of S2) for (const [a, b, c] of o.t) g.t(id(x, y, z, a), id(x, y, z, b), id(x, y, z, c));
  for (const p of S2) for (const q of S2) for (let i = 0; i < n; i++) {
    g.q(id(-1, p, q, oi(i, i)), id(-1, p, q, oi(i + 1, i + 1)), id(1, p, q, oi(i + 1, i + 1)), id(1, p, q, oi(i, i)));
    g.q(id(p, q, -1, oi(i, 0)), id(p, q, -1, oi(i + 1, 0)), id(p, q, 1, oi(i + 1, 0)), id(p, q, 1, oi(i, 0)));
    g.q(id(p, -1, q, oi(n, i)), id(p, -1, q, oi(n, i + 1)), id(p, 1, q, oi(n, i + 1)), id(p, 1, q, oi(n, i)));
  }
  for (const s of S2) {
    g.q(id(s, -1, -1, oi(n, 0)), id(s, 1, -1, oi(n, 0)), id(s, 1, 1, oi(n, 0)), id(s, -1, 1, oi(n, 0)));
    g.q(id(-1, s, -1, 0), id(1, s, -1, 0), id(1, s, 1, 0), id(-1, s, 1, 0));
    g.q(id(-1, -1, s, oi(n, n)), id(1, -1, s, oi(n, n)), id(1, 1, s, oi(n, n)), id(-1, 1, s, oi(n, n)));
  }
  return g;
}
export const R = (m, w, h, d, r, x, y, z, ry, rx, rz) => {
  r = Math.min(r, w * .499, h * .499, d * .499);
  if (!FINE) { if (r < .022) { if (Math.max(w, h, d) > .03) B(m, w, h, d, x, y, z, ry, rx, rz); return; } put(boxR(w, h, d, r, 1), m, xf(x, y, z, ry, rx, rz)); return; }
  put(boxR(w, h, d, r, r < .008 ? 1 : r < .025 ? 2 : r < .07 ? 3 : 4), m, xf(x, y, z, ry, rx, rz));
};
export const Q = (m, w, h, d, x, y, z, ry, rx, rz) => R(m, w, h, d, .004, x, y, z, ry, rx, rz); // мала кутија со скршен раб

// --- вртени тела: прстени [r, y, нормала r, нормала y]; null = остар раб ---
export function turn(m, rows, T, seg) {
  const g = new Geo(); let pv = null;
  for (const q of rows) {
    if (!q) { pv = null; continue; }
    const [r, y, nr, ny] = q, s = g.P.length / 3, one = r < 1e-5;
    if (one) g.v(0, y, 0, 0, ny < 0 ? -1 : 1, 0);
    else for (let i = 0; i < seg; i++) { const a = i / seg * 2 * PI, c = Math.cos(a), d = Math.sin(a); g.v(r * c, y, r * d, nr * c, ny, nr * d); }
    if (pv) { if (pv.one && !one) g.fan(s, seg, pv.s); else if (!pv.one && one) g.fan(pv.s, seg, s); else if (!one) g.band(pv.s, s, seg); }
    pv = { s, one };
  }
  put(g, m, T);
}
// профил без ситници (лесна верзија): точките што отстапуваат помалку од eps се прескокнуваат
function thin(p, eps) {
  if (p.length < 3) return p;
  const [ax, ay] = p[0], [bx, by] = p[p.length - 1], dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy); let k = 0, far = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = l > 1e-9 ? Math.abs((p[i][0] - ax) * dy - (p[i][1] - ay) * dx) / l : Math.hypot(p[i][0] - ax, p[i][1] - ay); if (d > far) { far = d; k = i; } }
  return far <= eps ? [p[0], p[p.length - 1]] : [...thin(p.slice(0, k + 1), eps).slice(0, -1), ...thin(p.slice(k), eps)];
}
export function profRows(prof, lim = .75) {
  if (!FINE) prof = thin(prof, .0065);
  const n = prof.length, N = [], O = [];
  for (let i = 0; i < n - 1; i++) { const a = prof[i + 1][0] - prof[i][0], b = prof[i + 1][1] - prof[i][1], l = Math.hypot(a, b) || 1; N.push([b / l, -a / l]); }
  const soft = (i) => i > 0 && i < n - 1 && N[i - 1][0] * N[i][0] + N[i - 1][1] * N[i][1] > lim;
  for (let i = 0; i < n - 1; i++) {
    if (!i) O.push([...prof[0], ...N[0]]); else if (!soft(i)) O.push(null, [...prof[i], ...N[i]]);
    if (soft(i + 1)) { const a = N[i][0] + N[i + 1][0], b = N[i][1] + N[i + 1][1], l = Math.hypot(a, b); O.push([...prof[i + 1], a / l, b / l]); } else O.push([...prof[i + 1], ...N[i]]);
  }
  return O;
}
// профил [r, y] од долу нагоре (надвор), оската y се насочува кон ax
export const spin = (m, prof, x, y, z, ax = "y", seg) => {
  let r = 0, a = 1e9, b = -1e9; for (const p of prof) { r = Math.max(r, p[0]); a = Math.min(a, p[1]); b = Math.max(b, p[1]); }
  if (!FINE && r < .02 && b - a < .034) return; // завртки и копчиња: од далеку не се гледаат
  turn(m, profRows(prof), aim(x, y, z, ax), seg ? lite(seg) : segs(r));
};
const cylRows = (r, len) => { const h = len / 2; if (!FINE) return r < .02 ? [[r, -h, 1, 0], [r, h, 1, 0]] : [[0, -h, 0, -1], [r, -h, 0, -1], null, [r, -h, 1, 0], [r, h, 1, 0], null, [r, h, 0, 1], [0, h, 0, 1]]; const c = Math.min(r * .3, len * .2, .005); return [[0, -h, 0, -1], [r - c, -h, 0, -1], [r, c - h, 1, 0], [r, h - c, 1, 0], [r - c, h, 0, 1], [0, h, 0, 1]]; };
const cyl = (m, r, len, T, seg) => { if (!FINE && r < .02 && len < .034) return; turn(m, cylRows(r, len), T, seg ? lite(seg) : segs(r)); };
export const C = (m, r, len, x, y, z, ry, rx, rz, seg) => cyl(m, r, len, xf(x, y, z, ry, rx, rz), seg);
export const CX = (m, r, len, x, y, z, seg) => cyl(m, r, len, aim(x, y, z, "x"), seg);   // оска по x
export const CZ = (m, r, len, x, y, z, seg) => cyl(m, r, len, aim(x, y, z, "z"), seg);   // оска по z
export const CA = (m, r, len, x, y, z, ax, seg) => cyl(m, r, len, aim(x, y, z, ax), seg); // оска по ax
// тенок прстен
export const hoop = (m, R0, r, x, y, z, ax = "x", seg = 40, n = 4) => { if (!FINE) { n = 3; seg = Math.min(seg, 16); } turn(m, Array.from({ length: n + 1 }, (_, i) => { const a = i / n * 2 * PI; return [R0 + r * Math.cos(a), r * Math.sin(a), Math.cos(a), Math.sin(a)]; }), aim(x, y, z, ax), seg); };

// --- цевки и профили: пресек што се влече по пат со кружни свиоци ---
export function route(pts, bend) {
  const V = pts.map((p) => new Vector3(p[0], p[1], p[2])), n = V.length, out = [], add = (p, t) => { if (!out.length || out[out.length - 1].p.distanceToSquared(p) > 1e-9) out.push({ p, t }); };
  add(V[0], V[1].clone().sub(V[0]).normalize());
  for (let i = 1; i < n - 1; i++) {
    const a = V[i - 1], b = V[i], c = V[i + 1], la = b.distanceTo(a), lc = c.distanceTo(b);
    const d1 = b.clone().sub(a).divideScalar(la), d2 = c.clone().sub(b).divideScalar(lc), cos = Math.max(-1, Math.min(1, d1.dot(d2))), ang = Math.acos(cos);
    if (ang < .02) continue;
    const L = Math.min(Array.isArray(bend) ? bend[i - 1] : bend, la * (i === 1 ? .97 : .499), lc * (i === n - 2 ? .97 : .499)), rad = L / Math.tan(ang / 2);
    const p1 = b.clone().addScaledVector(d1, -L), e2 = d2.clone().addScaledVector(d1, -cos).normalize(), k = FINE ? Math.max(2, Math.ceil(ang / .26)) : Math.max(1, Math.round(ang / .62));
    for (let j = 0; j <= k; j++) { const h = ang * j / k, s = Math.sin(h), q = Math.cos(h); add(p1.clone().addScaledVector(d1, rad * s).addScaledVector(e2, rad * (1 - q)), d1.clone().multiplyScalar(q).addScaledVector(e2, s)); }
  }
  add(V[n - 1], V[n - 1].clone().sub(V[n - 2]).normalize());
  return out;
}
export const circ = (r, n, ry = r) => { if (!FINE) n = Math.min(n, r < .012 ? 3 : r < .03 ? 4 : r < .045 ? 6 : 7); return Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI, c = Math.cos(a), s = Math.sin(a), l = Math.hypot(c / r, s / ry); return [r * c, ry * s, c / r / l, s / ry / l]; }); };
export function rrect(w, d, r, k) {
  const o = []; r = Math.min(r, w * .49, d * .49);
  if (!FINE) { const a = w / 2, b = d / 2; return [[a, -b, 1, 0], [a, b, 1, 0], [a, b, 0, 1], [-a, b, 0, 1], [-a, b, -1, 0], [-a, -b, -1, 0], [-a, -b, 0, -1], [a, -b, 0, -1]]; }
  for (let q = 0; q < 4; q++) { const cx = (q === 0 || q === 3 ? 1 : -1) * (w / 2 - r), cy = (q < 2 ? 1 : -1) * (d / 2 - r); for (let i = 0; i <= k; i++) { const a = (q + i / k) * HP; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a), Math.cos(a), Math.sin(a)]); } }
  return o;
}
const _A = new Vector3(), _B = new Vector3();
// ширината на пресекот е хоризонтална (кај стрмните делови: по x); c = скршен раб на краевите
export function sweep(m, path, sect, c = 0, up = null, open = false) {
  const g = new Geo(), n = sect.length, e = path.length - 1, t0 = path[0].t;
  if (up) _A.set(up[0], up[1], up[2]); else if (Math.abs(t0.y) > .8) _A.set(1, 0, 0); else _A.crossVectors(UP, t0);
  c = Math.min(c, path[0].p.distanceTo(path[1].p) * .3, path[e].p.distanceTo(path[e - 1].p) * .3);
  const ring = ({ p, t }, off, ins, nt) => {
    _A.addScaledVector(t, -_A.dot(t)).normalize(); _B.crossVectors(t, _A);
    const s = g.P.length / 3;
    for (const [u, w, a, b] of sect) {
      const U = u - a * ins, V = w - b * ins;
      g.v(p.x + t.x * off + _A.x * U + _B.x * V, p.y + t.y * off + _A.y * U + _B.y * V, p.z + t.z * off + _A.z * U + _B.z * V,
        nt ? t.x * nt : _A.x * a + _B.x * b, nt ? t.y * nt : _A.y * a + _B.y * b, nt ? t.z * nt : _A.z * a + _B.z * b);
    }
    return s;
  };
  let pv = -1;
  const cap = !open && (FINE || n > 4);
  if (cap) { const q = path[0]; pv = ring(q, 0, FINE ? c : 0, -1); g.fan(pv, n, g.v(q.p.x, q.p.y, q.p.z, -q.t.x, -q.t.y, -q.t.z)); if (!FINE) pv = -1; }
  path.forEach((q, i) => { const r = ring(q, !FINE || open ? 0 : i === 0 ? c : i === e ? -c : 0, 0, 0); if (pv >= 0) g.band(pv, r, n); pv = r; });
  if (cap) { const q = path[e], r = ring(q, 0, FINE ? c : 0, 1); if (FINE) g.band(pv, r, n); g.fan(r, n, g.v(q.p.x, q.p.y, q.p.z, q.t.x, q.t.y, q.t.z)); }
  put(g, m, IDENT);
}
export const tubeSeg = (r) => (r < .007 ? 5 : r < .012 ? 6 : r < .02 ? 8 : r < .03 ? 10 : r < .042 ? 12 : r < .06 ? 14 : 18);
export const rod = (m, a, b, r = .03, seg) => { if (!FINE && r < .02 && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < .034) return; sweep(m, route([a, b], 0), circ(r, seg || tubeSeg(r)), Math.min(r * .25, .005)); };
// свиткана цевка; o.ry = втор полупречник (овална), o.up = насока на првиот
export function pipe(m, pts, r = .035, bend = .14, o) { const q = o && typeof o === "object" ? o : {}; sweep(m, route(pts, bend), circ(r, q.seg || tubeSeg(r), q.ry || r), Math.min(r * .25, .005), q.up); }
// правоаголен профил меѓу две точки или по искршен пат
export const bar = (m, a, b, w = .07, d = w, r) => sweep(m, route([a, b], 0), rrect(w, d, r ?? Math.min(w, d) * .2, 2), Math.min(w, d) * .06);
export const beam = (m, pts, w, d, bend = .1, r, up) => sweep(m, route(pts, bend), rrect(w, d, r ?? Math.min(w, d) * .2, 2), Math.min(w, d) * .06, up);

// --- плочи по нацрт: многуаголник со заоблени агли, дупки и скршени рабови ---
function loop(poly, rad, ins, k0) {
  const n = poly.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = poly[(i + n - 1) % n], q = poly[i], s = poly[(i + 1) % n];
    let ax = q[0] - p[0], ay = q[1] - p[1], bx = s[0] - q[0], by = s[1] - q[1];
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by); ax /= la; ay /= la; bx /= lb; by /= lb;
    const dot = Math.max(-.999, Math.min(1, ax * bx + ay * by)), ph = Math.acos(dot), sg = ax * by - ay * bx >= 0 ? 1 : -1;
    const mx = (ay + by) / (1 + dot), my = -(ax + bx) / (1 + dot), qx = q[0] - mx * ins, qy = q[1] - my * ins;
    let r = Array.isArray(rad) ? rad[i] : rad;
    if (r <= 0 && ph < .5) { const l = Math.hypot(mx, my); out.push([qx, qy, mx / l, my / l]); continue; }
    r = Math.min(Math.max(r, 0), .499 * Math.min(la, lb) / (Math.tan(ph / 2) || 1e-6));
    const rr = Math.max(r - sg * ins, 1e-4), k = r < 5e-4 || (!FINE && r < .02) ? 1 : Math.max(1, Math.ceil(ph / (HP / k0) - .01)), a1 = Math.atan2(-ax, ay), cx = qx - sg * mx * rr, cy = qy - sg * my * rr;
    for (let j = 0; j <= k; j++) { const a = a1 + sg * ph * j / k, c = Math.cos(a), d = Math.sin(a); out.push([cx + sg * rr * c, cy + sg * rr * d, c, d]); }
  }
  return out;
}
const wind = (P, r, ccw) => { let a = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; }); return (a > 0) === ccw ? [P, r] : [[...P].reverse(), Array.isArray(r) ? [...r].reverse() : r]; };
// rows = [поместување навнатре, z, радијална нормала, z нормала, (само за дупките: свое поместување)] од задната кон предната страна
export function extr(m, poly, rad, rows, T, holes, k = 3) {
  const g = new Geo(), ends = [[], []];
  if (!FINE) k = k > 3 ? 2 : 1;
  [wind(poly, rad, true), ...(holes || []).map((h) => wind(h[0], h[1], false))].forEach(([P, r], hi) => {
    let pv = -1;
    rows.forEach(([i0, z, n0, n1, hole], ri) => {
      const own = hi && hole !== undefined, face = ri === rows.length - 1, ins = own ? hole : i0, nr = own ? +!face : n0, nz = own ? +face : n1;
      const L = loop(P, r, ins, k), s = g.P.length / 3;
      for (const [x, y, a, b] of L) g.v(x, y, z, a * nr, b * nr, nz);
      if (pv >= 0) g.band(pv, s, L.length);
      pv = s;
      if (!ri || face) ends[ri ? 1 : 0].push([s, L]);
    });
  });
  for (const E of ends) {
    const ids = E.flatMap(([s, L]) => L.map((_, i) => s + i)), vec = ([, L]) => L.map((q) => new Vector2(q[0], q[1]));
    for (const f of ShapeUtils.triangulateShape(vec(E[0]), E.slice(1).map(vec))) g.t(ids[f[0]], ids[f[1]], ids[f[2]]);
  }
  put(g, m, T);
}
export function edgeRows(d, b, n) {
  const o = [], h = d / 2;
  if (!FINE) n = 1;
  for (let i = 0; i <= n; i++) { const a = i / n * HP; o.push([b * (1 - Math.sin(a)), b - h - b * Math.cos(a), Math.sin(a), -Math.cos(a)]); }
  return [...o, ...o.slice().reverse().map(([i, z, a, c]) => [i, -z, a, -c])];
}
// плоча во рамнината XY со дебелина d по z
export const slab = (m, poly, rad, d, b, x, y, z, ry, rx, rz, holes, k) => { b = Math.min(b, d * .49); extr(m, poly, rad, edgeRows(d, b, b > .01 ? 2 : 1), xf(x, y, z, ry, rx, rz), holes, k); };
// плоча во рамнината ZY (нацрт [z, y]) со дебелина d по x
export const slabX = (m, poly, rad, d, b, x, holes, k) => slab(m, poly.map(([z, y]) => [-z, y]), rad, d, b, x, 0, 0, HP, 0, 0, holes && holes.map(([p, r]) => [p.map(([z, y]) => [-z, y]), r]), k);
export const rect = (w, h, x = 0, y = 0) => [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]];
export const ngon = (r, n, x = 0, y = 0, a0 = 0) => { n = lite(n); return Array.from({ length: n }, (_, i) => { const a = a0 + i / n * 2 * PI; return [x + r * Math.cos(a), y + r * Math.sin(a)]; }); };

// --- тапацир: рамна позадина, мек раб и благо испакната предна страна (+z) ---
export function cush(m, poly, rad, d, x, y, z, ry, rx, rz, o = {}) {
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]), hm = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2;
  const e = o.e || Math.min(.05, hm * .42, d * .6), dome = o.dome ?? .004, gg = Math.max(.004, Math.min(.05, hm * .8 - e)), z0 = -d * .15, h = d / 2 - dome - z0;
  const rows = FINE ? [[.008, -d / 2, 0, -1], [0, .008 - d / 2, 1, 0], [0, z0, 1, 0]] : [[0, -d / 2, 1, 0], [0, z0, 1, 0]];
  for (const a of FINE ? [.6, 1.15] : [.9]) { const p = Math.cos(a) / e, q = Math.sin(a) / h, l = Math.hypot(p, q); rows.push([e * (1 - Math.cos(a)), z0 + h * Math.sin(a), p / l, q / l]); }
  if (FINE) rows.push([e, d / 2 - dome, .12, .993], [e + gg, d / 2, 0, 1]); else rows.push([e, d / 2 - dome * .5, 0, 1]);
  extr(m, poly, rad, rows, xf(x, y, z, ry, rx, rz), null, o.k || 3);
}

// --- мазна кожа низ затворени прстени [[x, y, z], …] со ист број точки; краевите се затворени ---
export function loft(m, rings) {
  if (!FINE) rings = rings.filter((_, i) => i % 2 === 0).map((r) => r.filter((_, i) => i % 2 === 0));
  const n = rings[0].length, e = rings.length - 1, P = rings.flat(2), N = P.map(() => 0), I = [];
  for (const r of [rings[0], rings[e]]) for (let j = 0; j < 3; j++) { P.push(r.reduce((s, p) => s + p[j], 0) / n); N.push(0); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; for (let r = 0; r < e; r++) { const a = r * n; I.push(a + i, a + j, a + n + j, a + i, a + n + j, a + n + i); } I.push((e + 1) * n, j, i, (e + 1) * n + 1, e * n + i, e * n + j); }
  let vol = 0; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]), q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; q.forEach((w, k) => { N[a + k] += w; N[b + k] += w; N[c + k] += w; vol += w * P[a + k]; }); }
  if (vol < 0) { I.reverse(); N.forEach((v, i) => { N[i] = -v; }); }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  put({ P, N, I }, m, IDENT);
}

// ---------- Готов дел (прототип): една справа или ѕид во свои координати ----------
// враќа { p, t, s } со точни низи и рамка [минимум, максимум]
export function proto(fn) {
  const keep = sink, kb = base.clone(); sink = _pool; for (const k of KEYS) sink[k].nv = sink[k].ni = 0;
  base.identity(); fn();
  const o = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] };
  for (const k of KEYS) {
    const S = sink[k], P = S.P.slice(0, S.nv * 3);
    for (let i = 0; i < P.length; i += 3) for (let j = 0; j < 3; j++) { const v = P[i + j]; if (v < o.lo[j]) o.lo[j] = v; if (v > o.hi[j]) o.hi[j] = v; }
    o[k] = { P, N: S.N.slice(0, S.nv * 4), U: S.U && S.U.slice(0, S.nv * 2), I: S.I.slice(0, S.ni) };
  }
  sink = keep; base.copy(kb);
  return o;
}
const _pool = fresh();

// ---------- Целата мрежа: сите делови еден по друг ----------
export class Mesh {
  constructor() { this.sec = fresh(); this.nv = 0; }
  // го додава прототипот на (x, y, z) завртен за r; враќа опсег по дел: { p: [теме од, до, индекс од, до], … } и рамка во салата
  add(o, x = 0, z = 0, r = 0, y = 0) {
    const part = { rg: {}, box: null, o };
    for (const k of KEYS) {
      const q = o[k], S = this.sec[k]; if (!q.I.length) continue;
      const n = q.P.length / 3; S.need(n, q.I.length);
      part.rg[k] = [S.nv, S.nv + n, S.ni, S.ni + q.I.length];
      if (q.U) S.U.set(q.U, S.nv * 2);
      for (let i = 0, a = S.ni, v = S.nv; i < q.I.length; i++) S.I[a++] = q.I[i] + v;
      S.nv += n; S.ni += q.I.length;
    }
    this.place(part, x, z, r, y);
    return part;
  }
  // (пре)местување на веќе додаден дел
  place(part, x, z, r, y = 0) {
    const c = Math.cos(r), s = Math.sin(r), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const k in part.rg) {
      const { P, N } = part.o[k], S = this.sec[k], v0 = part.rg[k][0], oP = S.P, oN = S.N;
      for (let i = 0, p = v0 * 3; i < P.length; i += 3, p += 3) {
        const X = P[i] * c + P[i + 2] * s + x, Y = P[i + 1] + y, Z = P[i + 2] * c - P[i] * s + z;
        oP[p] = X; oP[p + 1] = Y; oP[p + 2] = Z;
        if (X < lo[0]) lo[0] = X; if (X > hi[0]) hi[0] = X; if (Y < lo[1]) lo[1] = Y; if (Y > hi[1]) hi[1] = Y; if (Z < lo[2]) lo[2] = Z; if (Z > hi[2]) hi[2] = Z;
      }
      for (let i = 0, q = v0 * 4; i < N.length; i += 4, q += 4) { oN[q] = Math.round(N[i] * c + N[i + 2] * s); oN[q + 1] = N[i + 1]; oN[q + 2] = Math.round(N[i + 2] * c - N[i] * s); oN[q + 3] = N[i + 3]; }
    }
    part.lo = lo; part.hi = hi;
  }
}
