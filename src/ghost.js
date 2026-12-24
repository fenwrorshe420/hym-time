// Скелет за вчитување: сива слика на истата сала (под, ѕидови и кутија за секоја справа), од истиот поглед како турата.
// Ја прави npm run build -> img/sala-tall.svg и img/sala-wide.svg, па секогаш е според последниот распоред од src/hall.js
import { W, D, H, XS, DS, T, LAYOUT, RIGHT, buildKind, solid } from "./hall.js";
import { KEYS, setFine } from "./shapes.js";
import { VIEWS, eyeOf, flat, frameOf } from "./view.js";

const TOP = "#2b2d31", SIDE = "#212327", FRONT = "#1a1c1f", FLOOR = "#121316", RIM = "#1d1f22", WALL = "#17191c", WALL2 = "#1c1e21";

// рамка на секоја справа во салата: [x0, y0, z0, x1, y1, z1]
function boxes() {
  setFine(false);
  const memo = new Map(), out = [];
  for (const [k, x, z, r = 0, o] of [...LAYOUT, ...RIGHT]) {
    const id = k + "|" + (o ?? ""); if (!memo.has(id)) memo.set(id, buildKind(k, o));
    const g = memo.get(id), c = Math.cos(r), s = Math.sin(r), b = [9e9, 9e9, 9e9, -9e9, -9e9, -9e9];
    for (const q of KEYS) { const { P } = g[q]; for (let i = 0; i < P.length; i += 3) [P[i] * c + P[i + 2] * s + x, P[i + 1], P[i + 2] * c - P[i] * s + z].forEach((v, j) => { b[j] = Math.min(b[j], v); b[j + 3] = Math.max(b[j + 3], v); }); }
    b[1] = Math.max(b[1], 0); if (k !== "mats") out.push(b);
  }
  return [...out, ...solid()];
}

export function ghost(name) {
  const v = VIEWS[name], e = eyeOf(v), [x0, y0, x1, y1] = frameOf(v), K = 1000 / (x1 - x0), n = (a) => Math.round(a);
  const at = (p) => { const [x, y] = flat(e, p); return [(x - x0) * K, (y1 - y) * K]; };
  const poly = (pts, fill, edge = "") => { const q = pts.map(at); return `<path d="M${q.map((p) => p.map(n).join(" ")).join("L")}z" fill="${fill}"${edge}/>`; };
  const box = ([a, b, c, d, f, g]) => {
    const o = [], up = f, F = [
      [e.c.x < a, [[a, b, c], [a, b, g], [a, up, g], [a, up, c]], name === "tall" ? FRONT : SIDE], [e.c.x > d, [[d, b, c], [d, b, g], [d, up, g], [d, up, c]], name === "tall" ? FRONT : SIDE],
      [e.c.z < c, [[a, b, c], [d, b, c], [d, up, c], [a, up, c]], name === "tall" ? SIDE : FRONT], [e.c.z > g, [[a, b, g], [d, b, g], [d, up, g], [a, up, g]], name === "tall" ? SIDE : FRONT],
      [true, [[a, up, c], [d, up, c], [d, up, g], [a, up, g]], TOP]];
    for (const [on, pts, fill] of F) if (on) o.push(poly(pts, fill));
    return o.join("");
  };
  const E = W + .55, slab = [[-.52, 0, -.52], [E + .32, 0, -.52], [E + .32, 0, D + .52], [-.52, 0, D + .52]], low = slab.map(([x, , z]) => [x, -.3, z]);
  const rim = slab.map((p, i) => [p, slab[(i + 1) % 4], low[(i + 1) % 4], low[i]]);
  const back = name === "tall" ? [[[E, 0, 0], [E, 0, D], [E, H, D], [E, H, 0]], [[0, 0, 0], [E, 0, 0], [E, H, 0], [0, H, 0]]] : [[[0, 0, 0], [E, 0, 0], [E, H, 0], [0, H, 0]], [[0, 0, 0], [0, 0, D], [0, H, D], [0, H, 0]]];
  const far = (b) => Math.hypot(...[[b[0], b[3], e.c.x], [b[2], b[5], e.c.z]].map(([lo, hi, c]) => Math.min(Math.max(c, lo), hi) - c)); // најблиската точка до камерата
  const inner = name === "tall" ? [XS - T, 0, DS + T, XS, H, D] : [0, 0, DS, XS, H, DS + T]; // ѕидот меѓу двете сали
  const list = [...boxes(), inner].sort((a, b) => far(b) - far(a));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 ${n((y1 - y0) * K)}">${rim.map((q) => poly(q, RIM)).join("")}${poly(slab, FLOOR)}${poly(back[1], WALL2)}${poly(back[0], WALL)}${list.map(box).join("")}</svg>\n`;
}
