// Почетен дел: дигач од светлечка линија. Пулсот по подот се качува во тело, телото прави мртво кревање,
// чучањ и потисок од клупа, па пак станува линија. Се црта на платно (canvas 2D), без слики и библиотеки.
// Мерки: единица = приближно пола сантиметар, под = 0, нагоре е плус, дигачот гледа надесно.
const SHIN = 82, THIGH = 84, UPPER = 58, FORE = 56, PLATE = 46;
const LINE = "#62dc6f", GLOW = "59,193,74", BODY = "#0c130e";

// поза: колк x y, рамо x y, шипка x y, глужд x, должина на раката (кусо = лактот оди кон нас), страна на лактот
const P = {
  pull0: [-61, 100, 24, 160, 22, 48, 0, 1, 1], pull1: [-62, 135, 10, 210, 20, 98, 0, 1, 1], pull2: [-2, 176, -3, 280, 16, 169, 0, 1, 1],
  squat0: [-5, 175, 9, 278, -6, 284, 0, .95, 1], squat1: [-52, 88, 15, 168, 0, 176, 0, .95, 1],
  bench0: [30, 94, -74, 98, -70, 208, 104, 1, -1], bench1: [30, 94, -74, 98, -52, 126, 104, .5, -1],
};
// облик на секој дел: [место по должина, дебелина напред, дебелина назад]
const FORM = {
  shin: [[0, 6, 7], [.25, 8, 11], [.62, 10, 21], [.88, 11, 14], [1, 12, 11]],
  thigh: [[0, 13, 12], [.12, 16, 12], [.4, 25, 17], [.7, 27, 22], [.95, 19, 25], [1.06, 12, 19]],
  torso: [[-.1, 12, 18], [.12, 17, 22], [.36, 16, 15], [.62, 24, 22], [.8, 29, 26], [.95, 21, 23], [1.08, 9, 13]],
  upper: [[0, 10, 9], [.3, 15, 14], [.55, 18, 17], [.82, 18, 19], [1, 14, 16], [1.12, 5, 7]],
  fore: [[0, 7, 7], [.35, 9, 9], [.72, 15, 11], [1, 11, 10]],
};
const mix = (a, b, t) => a + (b - a) * t, pose = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const ease = (t) => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// зглоб меѓу две точки (колено, лакт)
function joint(ax, ay, bx, by, la, lb, side) {
  const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, k = clamp((la * la - lb * lb + d * d) / (2 * d), -la, la), h = Math.sqrt(Math.max(0, la * la - k * k)) * side;
  return d >= la + lb ? [ax + dx * la / (la + lb), ay + dy * la / (la + lb)] : [ax + (dx * k - dy * h) / d, ay + (dy * k + dx * h) / d];
}

// ---------- Редослед: [траење во секунди, што се гледа во мигот t (0–1)] ----------
const STEPS = [], add = (d, f, beat) => STEPS.push({ d, f, beat, move, reps });
let move = 0, reps = 0; // што покажува таблата: вежба (0–2) и завршени повторувања
const rep = (n, go) => { for (let i = 0; i < n; i++) go(i === n - 1); };
const lift = (t) => { t = ease(t); return t < .45 ? pose(P.pull0, P.pull1, t / .45) : pose(P.pull1, P.pull2, (t - .45) / .55); };
add(1.2, () => ({ p: P.pull0, q: 0, g: 0 }), "in");
add(1, (t) => ({ p: P.pull0, q: ease(t), g: 0 }));
add(.6, (t) => ({ p: P.pull0, q: 1, g: ease(t) }));
rep(2, (last) => {
  add(1.15, (t) => ({ p: lift(t) })); reps++; add(.45, () => ({ p: P.pull2 }), "out");
  if (!last) { add(1.05, (t) => ({ p: lift(1 - t) })); add(.3, () => ({ p: P.pull0 })); }
});
const morph = (a, b, bench) => add(1.2, (t) => ({ p: pose(a, b, ease(clamp((t - .2) / .6, 0, 1))), g: ease(clamp(Math.abs(t - .5) * 3.4 - .7, 0, 1)), bench: bench ? ease(clamp(t * 2 - 1, 0, 1)) : 0 }));
move = 1; reps = 0; morph(P.pull2, P.squat0);
rep(2, () => { add(1.15, (t) => ({ p: pose(P.squat0, P.squat1, ease(t)) })); add(.12, () => ({ p: P.squat1 })); add(.95, (t) => ({ p: pose(P.squat1, P.squat0, ease(t)) })); reps++; add(.4, () => ({ p: P.squat0 }), "out"); });
move = 2; reps = 0; morph(P.squat0, P.bench0, true);
rep(2, () => { add(1, (t) => ({ p: pose(P.bench0, P.bench1, ease(t)), bench: 1 })); add(.12, () => ({ p: P.bench1, bench: 1 })); add(.8, (t) => ({ p: pose(P.bench1, P.bench0, ease(t)), bench: 1 })); reps++; add(.4, () => ({ p: P.bench0, bench: 1 }), "out"); });
add(.6, (t) => ({ p: P.bench0, g: 1 - ease(t), bench: 1 - ease(t) }));
add(.9, (t) => ({ p: P.bench0, q: 1 - ease(t), g: 0 }));
const TOTAL = STEPS.reduce((s, e) => s + e.d, 0);
const STILL = 3.95; // мирна слика при намалено движење: исправен, со шипка в раце

// облик на пулсот: [место, висина]
const BEAT = [[-62, 0], [-48, 13], [-36, 0], [-24, 0], [-16, -10], [-3, 86], [11, -30], [20, 0], [34, 0], [48, 18], [64, 0]];

export function initLifter(canvas, fit, shown = Promise.resolve(), onMove = () => {}) {
  const c = canvas.getContext("2d"); if (!c) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0, H = 0, S = 1, ox = 0, fy = 0, now = 0, step = -1, last = 0, raf = 0, seen = false, begun = false, beats = [];
  const X = (x) => ox + x * S, Y = (y) => fy - y * S;

  function measure() {
    const a = canvas.getBoundingClientRect(), b = fit.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    if (!a.width || !b.width) return;
    W = a.width; H = a.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    S = Math.min(b.height / 345, b.width / 310, 1.75); ox = b.left - a.left + b.width / 2; fy = b.bottom - a.top;
    draw();
  }

  // ---------- Делови на телото ----------
  function limb(a, b, form, g) { // затворена мазна линија околу коската a -> b
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = dy / d, ny = -dx / d, at = (t, w) => [X(a[0] + dx * t + nx * w * g), Y(a[1] + dy * t + ny * w * g)];
    const pts = [...form.map(([t, f]) => at(t, f)), ...form.map(([t, , k]) => at(t, -k)).reverse()], p = new Path2D(), n = pts.length;
    for (let i = 0; i <= n; i++) { const u = pts[i % n], v = pts[(i + 1) % n], m = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2]; if (i) p.quadraticCurveTo(u[0], u[1], m[0], m[1]); else p.moveTo(m[0], m[1]); }
    p.closePath(); return p;
  }
  const disc = (x, y, r) => { const p = new Path2D(); p.arc(X(x), Y(y), Math.max(0, r * S), 0, 7); return p; };
  function foot(x, g) {
    const p = new Path2D(), k = (u, v) => [X(x + u * mix(.4, 1, g)), Y(v * g)];
    p.moveTo(...k(-13, 1)); p.lineTo(...k(34, 1)); p.quadraticCurveTo(...k(38, 9), ...k(24, 12)); p.lineTo(...k(8, 22)); p.lineTo(...k(-9, 22)); p.quadraticCurveTo(...k(-17, 10), ...k(-13, 1)); p.closePath(); return p;
  }
  // линија преку дел од телото (раб на шорцеви, ракав, појас)
  function hem(a, b, form, t, g, sag) {
    let k = 1; while (k < form.length - 1 && form[k][0] < t) k++;
    const u = (t - form[k - 1][0]) / (form[k][0] - form[k - 1][0]), f = mix(form[k - 1][1], form[k][1], u) * .97, w = mix(form[k - 1][2], form[k][2], u) * .97;
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, nx = dy / d, ny = -dx / d, at = (o, z) => [X(a[0] + dx * (t + z) + nx * o * g), Y(a[1] + dy * (t + z) + ny * o * g)];
    const p = new Path2D(); p.moveTo(...at(f, 0)); p.quadraticCurveTo(...at((f - w) / 2, sag), ...at(-w, 0)); return p;
  }
  function marks(list, a) { c.globalAlpha = a; c.strokeStyle = LINE; c.lineWidth = clamp(1.3 * S, 1, 1.8); list.forEach((p) => c.stroke(p)); c.globalAlpha = 1; }
  // глава од профил: a = врат, насока нагоре (tx, ty)
  function face(x, y, tx, ty, g) {
    const at = (f, u) => [X(x + (ty * f + tx * u) * g), Y(y + (-tx * f + ty * u) * g)], p = new Path2D();
    p.moveTo(...at(-9, -13)); p.bezierCurveTo(...at(-21, -6), ...at(-20, 20), ...at(-1, 20)); p.bezierCurveTo(...at(11, 20), ...at(16, 13), ...at(15, 5));
    p.lineTo(...at(19, -3)); p.lineTo(...at(15, -5)); p.lineTo(...at(15.5, -10)); p.quadraticCurveTo(...at(15, -17), ...at(8, -17)); p.quadraticCurveTo(...at(0, -15), ...at(-3, -20)); p.closePath(); return p;
  }
  // повеќе делови како едно тело: прво сите рабови, па внатрешноста врз нив, и останува само надворешната линија
  function body(parts, alpha = 1) {
    const lw = clamp(2 * S, 1.6, 2.6), all = new Path2D(); parts.forEach((p) => all.addPath(p));
    c.lineJoin = c.lineCap = "round";
    for (const [w, o] of [[9, .07], [5, .13]]) { c.lineWidth = lw * w; c.strokeStyle = `rgba(${GLOW},${o * alpha})`; c.stroke(all); }
    c.globalAlpha = alpha; c.lineWidth = lw * 2; c.strokeStyle = LINE; c.stroke(all); c.globalAlpha = 1;
    c.fillStyle = BODY; parts.forEach((p) => c.fill(p));
  }
  function line(pts, w, color) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.lineWidth = w; c.strokeStyle = color; c.stroke(); }
  const neon = (pts, a = 1) => { c.lineJoin = c.lineCap = "round"; line(pts, 14, `rgba(${GLOW},${.09 * a})`); line(pts, 7, `rgba(${GLOW},${.2 * a})`); line(pts, 2.4, `rgba(98,220,111,${a})`); };
  function plate(x, y, g, a) {
    c.globalAlpha = a; c.strokeStyle = LINE;
    for (const [r, w] of [[PLATE, 2.6], [PLATE - 7, 1.2], [17, 1.2], [6, 2.4]]) { c.lineWidth = w * clamp(S, .7, 1.2); c.stroke(disc(x, y, r * g)); }
    c.globalAlpha = 1;
  }

  // ---------- Подот со пулсот ----------
  function floor() {
    const g = c.createLinearGradient(0, 0, W, 0); [[0, 0], [.12, .4], [.88, .4], [1, 0]].forEach(([k, a]) => g.addColorStop(k, `rgba(98,220,111,${a})`));
    // линијата е прекината таму каде што моментално минува пулс
    const K = clamp(S, .55, 1), gaps = beats.map((b) => [b.x - 64 * K, b.x + 64 * K]).sort((u, v) => u[0] - v[0]); let x = 0;
    c.lineWidth = 2; c.strokeStyle = g; c.beginPath();
    for (const [a, b] of gaps) { if (a > x) { c.moveTo(x, fy); c.lineTo(a, fy); } x = Math.max(x, b); }
    if (x < W) { c.moveTo(x, fy); c.lineTo(W, fy); } c.stroke();
    for (const b of beats) neon(BEAT.map(([u, v]) => [b.x + u * K, fy - v * K * b.h]), b.a);
  }
  function moveBeats(dt) {
    for (const b of beats) {
      b.x += b.v * dt; const far = Math.abs(b.x - ox) / S;
      b.h = b.in ? clamp((far - 20) / 90, 0, 1) : clamp((far - 60) / 90, 0, 1) * b.size;
      b.a = clamp(Math.min(b.x, W - b.x) / (W * .12) + .15, 0, 1);
    }
    beats = beats.filter((b) => (b.in ? b.x < ox : b.x > -80 && b.x < W + 80));
  }

  // ---------- Една слика ----------
  function draw() {
    if (!W) return;
    c.clearRect(0, 0, W, H); floor();
    let t = now % TOTAL, i = 0; while (i < STEPS.length - 1 && t >= STEPS[i].d) t -= STEPS[i++].d;
    if (!begun) return;
    const { p, q = 1, g = 1, bench = 0 } = STEPS[i].f(clamp(t / STEPS[i].d, 0, 1)); if (!q) return;
    const [hx, hy, sx, sy, bx, by, ax, al, side] = p, hip = [hx, hy], sh = [sx, sy], hand = [bx, by], ank = [ax, 12];
    const knee = joint(hx, hy, ax, 12, THIGH, SHIN, 1), elbow = joint(sx, sy, bx, by, UPPER * al, FORE * al, side);
    if (g < .04) { // само линија: од подот низ ногата, грбот и раката до шипката
      const bones = [[ax - 90, 0], [ax, 0], ank, knee, hip, sh, elbow, hand].map(([x, y]) => [X(x), Y(y)]), len = bones.slice(1).map((b, k) => Math.hypot(b[0] - bones[k][0], b[1] - bones[k][1]));
      let left = len.reduce((s, v) => s + v, 0) * q; const pts = [bones[0]];
      for (let k = 0; k < len.length && left > 0; k++) { const f = Math.min(1, left / (len[k] || 1)); pts.push([mix(bones[k][0], bones[k + 1][0], f), mix(bones[k][1], bones[k + 1][1], f)]); left -= len[k]; }
      neon(pts); const tip = pts[pts.length - 1];
      if (q < 1) { c.fillStyle = `rgba(${GLOW},.25)`; c.beginPath(); c.arc(...tip, 11, 0, 7); c.fill(); c.fillStyle = "#d9ffe0"; c.beginPath(); c.arc(...tip, 3.4, 0, 7); c.fill(); }
      return;
    }
    if (bench) { // клупа
      c.globalAlpha = bench * .55; c.strokeStyle = LINE; c.lineWidth = 2; c.lineJoin = "round";
      c.strokeRect(X(-128), Y(76), 178 * S, 11 * S); c.beginPath();
      for (const x of [-104, 26]) { c.moveTo(X(x), Y(65)); c.lineTo(X(x), Y(4)); c.moveTo(X(x - 16), Y(3)); c.lineTo(X(x + 16), Y(3)); } c.stroke(); c.globalAlpha = 1;
    }
    const tx = (sx - hx) / 104, ty = (sy - hy) / 104, head = [sx + tx * 39 + ty * 6, sy + ty * 39 - tx * 6];
    const leg = (o) => [foot(ax + o, g), limb([ax + o, 12], [knee[0] + o, knee[1]], FORM.shin, g), limb([knee[0] + o, knee[1]], hip, FORM.thigh, g), disc(knee[0] + o, knee[1], 12 * g)];
    const arm = (o) => [limb([bx + o, by], [elbow[0] + o, elbow[1]], FORM.fore, g), limb([elbow[0] + o, elbow[1]], [sx + o, sy], FORM.upper, g), disc(elbow[0] + o, elbow[1], 9.5 * g), disc(bx + o, by, 9 * g)];
    plate(bx + 9, by + 3, g, .28 * g);
    body([...leg(11), ...arm(8)], .38); // другата страна, побледа
    body([limb(sh, head, [[-.25, 13, 17], [.2, 10, 14], [.7, 8, 11], [1, 7, 9]], g), face(head[0], head[1], tx, ty, g), limb(hip, sh, FORM.torso, g), disc(hx - ty * 5, hy + tx * 5, 19 * g), ...leg(0)]);
    marks([hem(knee, hip, FORM.thigh, .42, g, -.05), hem(hip, sh, FORM.torso, .14, g, -.04)], .6 * g); // шорцеви
    plate(bx, by, g, .9 * g);
    body(arm(0));
    marks([hem(elbow, sh, FORM.upper, .5, g, -.06)], .6 * g); // ракав
  }

  function tick(at) {
    raf = 0; const dt = Math.min((at - last) / 1000, .05); last = at; now += dt;
    let t = now % TOTAL, i = 0; while (i < STEPS.length - 1 && t >= STEPS[i].d) t -= STEPS[i++].d;
    if (i !== step) {
      step = i; onMove(STEPS[i].move, STEPS[i].reps, STEPS[i].beat === "out"); const v = Math.max(300, W * .42);
      if (STEPS[i].beat === "in") beats.push({ x: ox - v * 1.2, v, h: 0, a: 0, in: true, size: 1 });
      if (STEPS[i].beat === "out") beats.push({ x: ox - 60 * S, v: -v, h: 0, a: 0, size: .8 }, { x: ox + 60 * S, v, h: 0, a: 0, size: .8 });
    }
    moveBeats(dt); draw(); wake();
  }
  function wake() { if (!raf && seen && begun && !reduce && !document.hidden) raf = requestAnimationFrame(tick); }
  new ResizeObserver(measure).observe(canvas); new ResizeObserver(measure).observe(fit);
  new IntersectionObserver((l) => { seen = l[l.length - 1].isIntersecting; if (seen) { last = performance.now(); wake(); } else if (raf) { cancelAnimationFrame(raf); raf = 0; } }).observe(canvas);
  document.addEventListener("visibilitychange", () => { last = performance.now(); wake(); });
  shown.then(() => { begun = true; last = performance.now(); if (reduce) { now = STILL; draw(); onMove(0, 1, false); } else wake(); });
  return { _at: (s) => { cancelAnimationFrame(raf); raf = 1; begun = true; now = s; draw(); }, _running: () => !!raf }; // за проба
}
