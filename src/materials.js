// Бои, површини и слики. Сè се црта во прелистувачот: ниту една слика не се презема.
import { PI, S2 } from "./shapes.js";

// ---------- Палета: до 128 материјали, по два записа [боја, рапавост + метал] и [шара] ----------
export const PAL = new Float32Array(128 * 2 * 4);
let used = 0;
const lin = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
function def(s, color, ro, me = 0, q = [0, 0, 0, 0]) {
  const i = used++; if (i > 127) throw new Error("палета");
  PAL.set([lin(color >> 16), lin(color >> 8 & 255), lin(color & 255), ro < 0 ? ro : Math.round(ro * 100) + Math.min(me, .99)], i * 4);
  PAL.set(q, (128 + i) * 4);
  return { s, i };
}
const std = (c, ro = .6, me = 0) => def("p", c, ro, me);
const lit = (c, k = 1) => def("p", c, -k);                    // свети само (цевки, екрани)
const surf = (c, ro, k, a = 0, b = 0, d = 0) => def("s", c, ro, 0, [k, a, b, d]); // површина со шара
const pic = (name, ro = -1, me = 0, c = 0xffffff) => { const m = def("t", c, ro, me); m.pic = name; return m; };

export const M = {
  // површини (шара во метри): 1 плочки [страна, фуга, мермер], 2 гума 48 × 48, 3 тепих, 4 малтер, 5 трева, 6 таван, 7 дрво
  floor: surf(0x57585a, .8, 2, .24), floorB: surf(0x3a3a3c, .84, 2, .34), carpet: surf(0x525150, .97, 3),
  tile: surf(0xe3e2dd, .3, 1, .195, .0045, .12), tileB: surf(0x55718f, .5, 1, .3, .004, .10), tileL: surf(0x84929f, .42, 1, .3, .0045, .12), tileF: surf(0x8d9094, .45, 1, .3, .004, .10),
  wallD: surf(0x55575b, .9, 4, .20, .10), wallW: surf(0xe9e6df, .92, 4, .07, .05), grass: surf(0x4b8a46, .95, 5),
  ceilL: surf(0xe2e3e0, .95, 6), ceilD: surf(0x5d6066, .95, 6), wood: surf(0xb99a6c, .6, 7), woodD: surf(0x5b4130, .6, 7),
  // метал
  sel: std(0xa9aaab, .36, .5), selD: std(0x7d7f82, .4, .5), alu: std(0xd9dcdf, .25, .85), chrome: std(0xf0f2f4, .14, .99), selK: std(0x202226, .42, .45), selK2: std(0x34373c, .5, .3),
  tray: std(0x8b8f94, .45, .6), door: std(0xb3b7ba, .45, .2), charc: std(0x303338, .5, .12), navyG: std(0x363a46, .5, .15), drum: std(0x454543, .45, .2), cream: std(0xb3b3ad, .38, .32), efx: std(0x777a79, .36, .4), kin: std(0xdddad3, .42, .04), kinG: std(0x565351, .52, .04), kinP: std(0x474547, .5),
  // гума, пластика, тапацир
  rubber: std(0x18191b, .72), plastic: std(0x2c2e32, .45, .1), plasticG: std(0xa0a5ac, .4, .2), belt: std(0x1c1d1f, .5, .1), gloss: std(0x121316, .12, .05),
  pad: std(0x27292d, .55), padTan: std(0xb07a3d, .48), padNavy: std(0x242c4b, .5), padBrown: std(0x451f22, .48), padLime: std(0x9ccf1e, .55),
  label: std(0xe8c62a, .45), lime: std(0xb2ea22, .36, .05), foamG: std(0x72e03a, .75), barG: std(0x2c7a3c, .4, .25), mint: std(0x7fd6c2, .5), sky: std(0x58a8de, .45), blueW: std(0x3b86d2, .8), red: std(0xc23a2e, .55), orange: std(0xe5782a, .5), white: std(0xf3f4f5, .35),
  // салата
  frame: std(0x17181a, .42, .25), duct: std(0x1d1e21, .55, .2), pipeB: std(0x202124, .62, .1), wrap: std(0x36373d, .55), letter: std(0x37393d, .55, .1), pvc: std(0xf3f4f3, .3), ribbed: std(0xbcc8cc, .25, .1), frosted: std(0xaebac2, .3, .1), counter: std(0xf4f4f2, .22),
  curtain: std(0xbfae90, .9), cab: std(0xd2cbb8, .5), hyd: std(0xb9322a, .42), barrel: std(0x2a6a43, .5), basket: std(0xcda79d, .6), towel: std(0xe9e4da, .95), towelR: std(0x9c2f3a, .95), towelB: std(0x35549a, .95), strap: std(0x7a4230, .8),
  matB: std(0x4688c6, .8), matR: std(0xb8322c, .8), siren: std(0x22336f, .3), marble: std(0xe4e2dc, .3), fridgeS: std(0x9fd0ea, .35), cable: std(0xd9b62a, .5), bag: std(0x141518, .4), cap: std(0xbfc1c3, .7), roof: std(0x4d5055, .85), base: surf(0x26282c, .85, 4, .12, .06), ball: std(0x2b62c8, .38), bottle: std(0xb4d6ea, .14, .1),
  // светат сами
  tube: lit(0xffffff, 1.6), line: lit(0x46c85a, .9),
  // слики
  placard: pic("placard", .5), info: pic("info", .35, .1), nums: pic("nums", .5), numsY: pic("nums", .5, 0, 0xe8c62a), tags: pic("tags", .5), faces: pic("faces", .45), chk: pic("chk", .4, .45, 0xc4c6c8), hex: pic("hex", .5),
  ledP: pic("ledP"), pan: pic("pan"), lcd: pic("lcd"), dash: pic("dash"), ledD: pic("ledD"), screen: pic("screen"),
  banner: pic("banner", .75), clock: pic("clock"), pLadder: pic("pLadder", .16), pLift: pic("pLift", .16), pEat: pic("pEat", .16), rules: pic("rules", .16), board: pic("board", .5),
  man: pic("man", .5), woman: pic("woman", .5), keypad: pic("keypad", .45), hydP: pic("hydP", .42), timer: pic("timer"), exit: pic("exit"), aid: pic("aid", .4), drinks: pic("drinks"), fridgeT: pic("fridgeT", .4), paper: pic("paper", .8), scale: pic("scale"), fan: pic("fan", .5), wc: pic("wc", .85), lock: pic("lock", .85), rack: pic("rack", .5), rackL: pic("rackL", .5),
};
export const pads = (o) => ({ tan: M.padTan, blue: M.padNavy, brown: M.padBrown }[o] || M.pad);

// ---------- Слики: [ширина, висина, боја на работ, цртање] ----------
const HALF = PI / 2, LIME = "#8fdc3a", OSW = 'Oswald, "Arial Narrow", Arial, sans-serif', MONO = "Consolas, Menlo, monospace";
const mid = (g, font, fill) => { g.font = font; g.textAlign = "center"; g.textBaseline = "middle"; if (fill) g.fillStyle = fill; };
const text = (g, s, x, y, max) => { const w = g.measureText(s).width; if (max && w > max) { g.save(); g.translate(x, y); g.scale(max / w, 1); g.fillText(s, 0, 0); g.restore(); } else g.fillText(s, x, y); };
const path = (g, pts, close) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
const glow = (g, c, b) => { g.shadowColor = c; g.shadowBlur = b; };

// човече со обележани мускули (општ пиктограм)
function man(g, x, y, s, hot, back) {
  g.fillStyle = "#c9cdd2"; g.strokeStyle = "#c9cdd2"; g.lineCap = "round";
  g.beginPath(); g.arc(x, y - 27 * s, 5.2 * s, 0, 6.3); g.fill();
  path(g, [[x - 10 * s, y - 19 * s], [x + 10 * s, y - 19 * s], [x + 6 * s, y + 4 * s], [x - 6 * s, y + 4 * s]]); g.fill();
  g.lineWidth = 5 * s; g.beginPath(); g.moveTo(x - 11 * s, y - 16 * s); g.lineTo(x - 14 * s, y + 3 * s); g.moveTo(x + 11 * s, y - 16 * s); g.lineTo(x + 14 * s, y + 3 * s); g.stroke();
  g.lineWidth = 6 * s; g.beginPath(); g.moveTo(x - 4 * s, y + 5 * s); g.lineTo(x - 5.5 * s, y + 30 * s); g.moveTo(x + 4 * s, y + 5 * s); g.lineTo(x + 5.5 * s, y + 30 * s); g.stroke();
  g.fillStyle = hot; if (back) g.fillRect(x - 8 * s, y - 17 * s, 16 * s, 7 * s); else { g.fillRect(x - 8 * s, y - 17 * s, 7 * s, 6 * s); g.fillRect(x + s, y - 17 * s, 7 * s, 6 * s); }
}
// темно стакло со две жолто-зелени ленти (постерите на столбовите)
function pane(g, w, h) {
  const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, "#3c3f44"); q.addColorStop(.5, "#2e3135"); q.addColorStop(1, "#383b40"); g.fillStyle = q; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(255,255,255,.045)"; path(g, [[0, h * .3], [w, h * .12], [w, h * .3], [0, h * .5]], true); g.fill();
  g.fillStyle = LIME; g.fillRect(0, 0, w, h * .065); g.fillRect(0, h * .935, w, h * .065);
  g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#a4e84e"; g.lineWidth = w * .02;
}
// стилизиран спортист: сенки со два тона, без лице и без лого
function athlete(g, cx, foot, s, o) {
  const X = (v) => cx + v * s, Y = (v) => foot - v * s, skin = o.skin, dark = o.skinD;
  const limb = (c, pts) => { for (let i = 0; i < pts.length - 1; i++) { const [x0, y0, a] = pts[i], [x1, y1, b] = pts[i + 1], t = Math.atan2(-(y1 - y0), x1 - x0), nx = Math.sin(t), ny = Math.cos(t); g.fillStyle = c; path(g, [[X(x0 + nx * a), Y(y0 + ny * a)], [X(x1 + nx * b), Y(y1 + ny * b)], [X(x1 - nx * b), Y(y1 - ny * b)], [X(x0 - nx * a), Y(y0 - ny * a)]], true); g.fill(); g.beginPath(); g.arc(X(x1), Y(y1), b * s, 0, 6.3); g.arc(X(x0), Y(y0), a * s, 0, 6.3); g.fill(); } };
  const f = o.f ? 1 : 0, sh = f ? 17 : 24, hip = f ? 14 : 14.5, wst = f ? 10.5 : 15;
  for (const q of S2) { // нозе, патики
    limb(o.leg, [[q * hip * .5, 88, f ? 8 : 8.6], [q * hip * .62, 52, f ? 5.4 : 6.6], [q * hip * .72, 34, f ? 4.8 : 5.8], [q * hip * .8, 9, 3.1]]);
    if (o.shin) limb(skin, [[q * hip * .755, 21, 3.5], [q * hip * .8, 8, 2.8]]);
    g.fillStyle = o.shoe; path(g, [[X(q * hip * .8 - 3.6), Y(9)], [X(q * hip * .8 + 3.6), Y(9)], [X(q * hip * .8 + 3.8 + q * 3), Y(1)], [X(q * hip * .8 - 3.8 + q * 3), Y(1)]], true); g.fill();
    if (!f) limb(o.short, [[q * 7.4, 92, 8.8], [q * 9.4, 62, 8.2]]);
  }
  if (f) { g.fillStyle = o.hair; g.beginPath(); g.ellipse(X(0), Y(157), 9.6 * s, 17 * s, 0, 0, 6.3); g.fill(); } // коса зад рамената
  for (const q of S2) { limb(dark, [[q * (sh - 2), 139, f ? 4.4 : 6.8], [q * (sh + 6.5), 117, f ? 3.6 : 5.6]]); limb(skin, [[q * (sh + 6.5), 117, f ? 3.3 : 5], [q * (hip + 1.5), 97, f ? 2.5 : 3.6]]); }
  g.fillStyle = skin; g.fillRect(X(-3.6), Y(156), 7.2 * s, 12 * s); g.fillStyle = dark; g.fillRect(X(-3.6), Y(152), 7.2 * s, 3 * s);
  g.fillStyle = skin; g.beginPath(); g.moveTo(X(-sh), Y(139)); g.quadraticCurveTo(X(-sh * .8), Y(147), X(-5), Y(149)); g.lineTo(X(5), Y(149)); g.quadraticCurveTo(X(sh * .8), Y(147), X(sh), Y(139)); g.lineTo(X(wst), Y(108)); g.lineTo(X(-wst), Y(108)); g.closePath(); g.fill();
  g.fillStyle = o.top; g.beginPath(); g.moveTo(X(-sh * .56), Y(147)); g.quadraticCurveTo(X(-sh * .62), Y(134), X(-sh * .84), Y(128)); g.quadraticCurveTo(X(-wst * .98), Y(112), X(f ? -wst : -hip), Y(f ? 112 : 91)); g.lineTo(X(f ? wst : hip), Y(f ? 112 : 91)); g.quadraticCurveTo(X(wst * .98), Y(112), X(sh * .84), Y(128)); g.quadraticCurveTo(X(sh * .62), Y(134), X(sh * .56), Y(147)); g.quadraticCurveTo(X(0), Y(f ? 134 : 139), X(-sh * .56), Y(147)); g.fill();
  if (f) { g.fillStyle = skin; path(g, [[X(-wst), Y(112)], [X(wst), Y(112)], [X(wst + 1.4), Y(102)], [X(-wst - 1.4), Y(102)]], true); g.fill(); }
  g.fillStyle = f ? o.leg : o.short; path(g, [[X(-wst - f * 1.4), Y(f ? 103 : 94)], [X(wst + f * 1.4), Y(f ? 103 : 94)], [X(hip + 1.4), Y(82)], [X(-hip - 1.4), Y(82)]], true); g.fill();
  g.fillStyle = "rgba(0,0,0,.13)"; path(g, [[X(2), Y(140)], [X(sh * .7), Y(136)], [X(wst * .9), Y(96)], [X(5), Y(96)]], true); g.fill();
  g.fillStyle = skin; g.beginPath(); g.ellipse(X(0), Y(163), 6.9 * s, 8.9 * s, 0, 0, 6.3); g.fill();
  g.fillStyle = o.hair; g.beginPath(); g.ellipse(X(0), Y(167.5), 7.4 * s, 6 * s, 0, PI, 0); g.fill(); g.fillRect(X(-7.3), Y(168), 2.2 * s, 4 * s); g.fillRect(X(5.1), Y(168), 2.2 * s, 4 * s);
  if (!f) { g.fillStyle = "rgba(43,30,24,.55)"; g.beginPath(); g.ellipse(X(0), Y(158), 5.6 * s, 4.4 * s, 0, 0, PI); g.fill(); }
}
const KG = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 45, 50];
export const kgAt = (kg) => KG.indexOf(kg); // место на бројката во сликата со лица (7 × 4)
export const HEXN = [5, 7, 10, 12, 15, 20, 25, 30];

const PICS = {
  // --- справи ---
  faces: [1120, 640, "#17181a", (g, w, h) => {
    mid(g, "800 46px Arial, sans-serif");
    KG.forEach((kg, i) => {
      const R = 72, r = 42, V = (k) => [r * Math.cos(k * PI / 4 + .39), r * Math.sin(k * PI / 4 + .39)];
      g.save(); g.translate(80 + (i % 7) * 160, 80 + Math.floor(i / 7) * 160);
      g.fillStyle = "#cdee34"; g.beginPath(); g.arc(0, 0, R, 0, 6.3); g.fill(); g.strokeStyle = "#17181a"; g.lineWidth = 5;
      for (let k = 0; k < 8; k++) { const [x, y] = V(k), [a, b] = V(k - 1), l = Math.hypot(x - a, y - b), dx = (x - a) / l, dy = (y - b) / l, q = x * dx + y * dy, t = Math.sqrt(q * q + R * R - r * r) - q + 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx * t, y + dy * t); g.stroke(); }
      g.fillStyle = "#17181a"; path(g, Array.from({ length: 8 }, (_, k) => V(k)), true); g.fill(); g.fillStyle = "#dcf94c"; g.fillText(String(kg), 0, 3); g.restore();
    });
  }],
  hex: [384, 192, "#1b1c1e", (g) => { mid(g, "700 44px Arial, sans-serif"); HEXN.forEach((n, i) => { const x = 48 + (i % 4) * 96, y = 48 + (i >> 2) * 96; g.strokeStyle = "#3a3c40"; g.lineWidth = 3; path(g, Array.from({ length: 6 }, (_, k) => [x + 40 * Math.cos(k * PI / 3), y + 40 * Math.sin(k * PI / 3)]), true); g.stroke(); g.fillStyle = "#e8eaec"; g.fillText(String(n), x, y + 3); }); }],
  placard: [160, 512, "#1a1c1f", (g, w, h) => {
    g.strokeStyle = "#3b3f45"; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = "#e9ebee"; g.fillRect(44, 26, 72, 9); g.fillRect(34, 42, 92, 9);
    man(g, 48, 128, 1.45, "#e0352b"); man(g, 112, 128, 1.45, "#e0352b", true);
    g.fillStyle = "#e9ebee"; g.fillRect(36, 226, 88, 128); g.fillStyle = "#1a1c1f"; g.fillRect(48, 240, 14, 100); g.fillRect(48, 326, 66, 12);
    g.fillStyle = "#e8c62a"; g.fillRect(70, 290, 36, 10); g.fillRect(96, 252, 10, 40); g.fillStyle = "#6a7078"; g.beginPath(); g.arc(84, 262, 9, 0, 6.3); g.fill(); g.fillRect(77, 272, 14, 20);
    g.fillStyle = "#8b9198"; for (let i = 0; i < 4; i++) g.fillRect(28, 376 + i * 13, 104 - (i % 2) * 26, 5);
    g.fillStyle = "#e9ebee"; g.fillRect(28, 440, 48, 48); g.fillStyle = "#1a1c1f"; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i * 7 + j * 5 + i * j) % 3) g.fillRect(31 + i * 7, 443 + j * 7, 6, 6);
    g.fillStyle = "#8b9198"; g.fillRect(88, 448, 44, 5); g.fillRect(88, 462, 34, 5);
  }],
  info: [256, 160, "#46433a", (g, w, h) => {
    const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, "#5a5648"); q.addColorStop(1, "#33312a"); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.fillStyle = "#d9d29a"; g.fillRect(70, 14, 116, 9); g.fillStyle = "#a59f7a"; for (let i = 0; i < 5; i++) { g.fillRect(16, 46 + i * 20, 52 - (i % 3) * 10, 4); g.fillRect(190, 46 + i * 20, 50 - (i % 2) * 14, 4); }
    man(g, 104, 92, 1.5, "#e8c62a"); man(g, 152, 92, 1.5, "#e8c62a", true);
  }],
  nums: [48, 640, "#111214", (g, w, h) => { mid(g, "700 21px Arial, sans-serif"); for (let i = 0; i < 20; i++) { const y = (i + .5) * h / 20; g.fillStyle = "#eef0f2"; g.fillText(String((i + 1) * 5), w / 2, y + 1); g.fillStyle = "#4b5057"; g.fillRect(0, i * h / 20, w, 2); } }],
  tags: [192, 48, "#b9d92b", (g, w, h) => { mid(g, "700 38px Arial, sans-serif", "#1c2412"); ["10", "15", "20"].forEach((t, i) => g.fillText(t, 32 + i * 64, h / 2 + 3)); }],
  chk: [128, 288, "#a9aeb4", (g) => { for (let j = 0; j < 18; j++) for (let i = 0; i < 8; i++) { g.save(); g.translate(8 + i * 16, 8 + j * 16); g.rotate((i + j) % 2 ? .78 : -.78); g.fillStyle = "#6f757c"; g.beginPath(); g.ellipse(0, 1.5, 7.5, 2.6, 0, 0, 6.3); g.fill(); g.fillStyle = "#eef1f4"; g.beginPath(); g.ellipse(0, 0, 7, 1.9, 0, 0, 6.3); g.fill(); g.restore(); } }],
  ledP: [320, 320, "#0c0e10", (g, w) => { // конзола на тредмил: зелени LED бројки и копчиња
    g.fillStyle = "#15181b"; g.fillRect(14, 12, w - 28, 142); mid(g, `700 28px ${MONO}`, "#57ff9c"); glow(g, "#1fff7a", 9);
    ["12:40", "8.5", "2.0"].forEach((t, i) => g.fillText(t, 66 + i * 94, 40)); g.font = `700 66px ${MONO}`; g.fillText("5.00", w / 2, 105); g.shadowBlur = 0;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { g.fillStyle = "#23272c"; g.fillRect(34 + i * 52, 176 + j * 34, 42, 24); g.fillStyle = "#c4cad1"; g.fillRect(46 + i * 52, 186 + j * 34, 18, 4); }
    g.fillStyle = "#c9302a"; g.fillRect(104, 284, 112, 24);
  }],
  pan: [512, 320, "#0b0d0f", (g, w, h) => { // конзола на кардио справа: LED ред, полукруг и копчиња
    g.strokeStyle = "#2b3036"; g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16);
    mid(g, `700 46px ${MONO}`, "#d9ff66"); glow(g, "#c8ff3a", 8); g.fillText("12:40  142  8", w / 2, 62); g.shadowBlur = 0;
    g.lineWidth = 7; for (let i = 0; i < 22; i++) { const a = PI * (1 + i / 21); g.strokeStyle = i < 13 ? "#9fd62b" : "#30363c"; g.beginPath(); g.moveTo(w / 2 + 62 * Math.cos(a), 208 + 62 * Math.sin(a)); g.lineTo(w / 2 + 84 * Math.cos(a), 208 + 84 * Math.sin(a)); g.stroke(); }
    g.fillStyle = "#eef1f4"; g.font = "700 40px Arial, sans-serif"; g.fillText("8", w / 2, 194);
    for (const s of [0, 1]) for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { const x = 36 + s * 340 + i * 58, y = 118 + j * 38; g.fillStyle = "#1c2025"; g.fillRect(x, y, 48, 26); g.fillStyle = "#aeb5bd"; g.fillRect(x + 12, y + 11, 24, 4); }
    g.fillStyle = "#2fae52"; g.fillRect(172, 254, 74, 32); g.fillStyle = "#c9302a"; g.fillRect(266, 254, 74, 32);
  }],
  lcd: [256, 332, "#c3d8a6", (g, w) => { // LCD монитор
    mid(g, `700 74px ${MONO}`, "#1e261a"); g.fillText("12:40", w / 2, 60); g.font = `700 52px ${MONO}`; g.fillText("2:05", 82, 156); g.fillText("26", 200, 156); g.fillText("3150 m", w / 2, 236);
    g.fillRect(12, 106, w - 24, 4); g.fillRect(12, 198, w - 24, 4); g.fillRect(150, 110, 4, 88); for (let i = 0; i < 12; i++) { const k = 10 + ((i * 7 + 3) % 5) * 7; g.fillRect(18 + i * 19, 318 - k, 13, k); }
  }],
  dash: [384, 224, "#07090c", (g, w) => { // екран на кардио справа
    g.strokeStyle = "#2f80ff"; g.lineWidth = 9; g.beginPath(); g.ellipse(w / 2, 86, 112, 48, 0, 0, 6.3); g.stroke(); g.strokeStyle = "#ffc93c"; g.beginPath(); g.ellipse(w / 2, 86, 112, 48, 0, 3.4, 5.4); g.stroke();
    mid(g, "700 50px Arial, sans-serif", "#ffffff"); g.fillText("12:40", w / 2, 88);
    [["8.5", "km/h"], ["2.0", "%"], ["142", "bpm"], ["186", "kcal"]].forEach(([a, b], i) => { const x = 54 + i * 92; g.fillStyle = "#12161c"; g.fillRect(x - 41, 152, 82, 62); g.fillStyle = "#ffffff"; g.font = "700 27px Arial, sans-serif"; g.fillText(a, x, 174); g.fillStyle = "#8f98a3"; g.font = "15px Arial, sans-serif"; g.fillText(b, x, 199); });
  }],
  ledD: [384, 160, "#0a0b0c", (g) => { // LED конзола (жолто-зелени бројки)
    mid(g, `700 44px ${MONO}`, "#ffc44d"); glow(g, "#ffb21e", 10); g.fillText("8.5", 74, 50); g.fillText("12:40", 214, 50); g.shadowColor = "#3bff6a"; g.fillStyle = "#62ff8a"; g.fillText("2.0", 338, 50); g.shadowBlur = 0;
    for (let i = 0; i < 16; i++) { const k = 1 + ((i * 7 + 3) % 5); g.fillStyle = i < 9 ? "#ffb21e" : "#4a3a16"; for (let j = 0; j < k; j++) g.fillRect(34 + i * 20, 138 - j * 11, 14, 8); }
  }],
  screen: [128, 72, "#1d5aa5", (g, w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, "#123a7a"); q.addColorStop(.55, "#2a7fd0"); q.addColorStop(1, "#8ed8ff"); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(10, 46, 64, 7); g.fillRect(10, 58, 40, 5); }],
  // --- ѕидови (по фотографиите; ликовите се цртани, без лого) ---
  banner: [608, 640, "#ecebe7", (g, w, h) => {
    const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, "#f4f3f0"); q.addColorStop(1, "#d9d8d4"); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(0,0,0,.05)"; for (const x of [.21, .47, .71]) g.fillRect(w * x, 0, 7, h); // набори на платното
    g.fillStyle = "rgba(40,40,44,.18)"; g.beginPath(); g.ellipse(338, 596, 92, 9, 0, 0, 6.3); g.ellipse(478, 566, 64, 7, 0, 0, 6.3); g.fill();
    athlete(g, 338, 600, 3.02, { skin: "#c99572", skinD: "#b07d5c", top: "#4c5d8c", short: "#24262b", leg: "#1d1f23", shin: true, shoe: "#8c2430", hair: "#1c1613" });
    athlete(g, 478, 570, 2.78, { f: true, skin: "#bb8763", skinD: "#a0704f", top: "#f3f2ef", leg: "#1f2024", shin: true, shoe: "#2a2b2f", hair: "#17110f" });
    g.fillStyle = "#8d9095"; for (let i = 0; i < 9; i++) for (const y of [12, h - 12]) { g.beginPath(); g.arc(16 + i * (w - 32) / 8, y, 4, 0, 6.3); g.fill(); }
  }],
  clock: [256, 96, "#050706", (g, w, h) => { mid(g, `700 70px ${MONO}`, "#5fffd6"); glow(g, "#25e0b4", 14); g.fillText("22:22", w / 2, h / 2 + 3); }],
  timer: [416, 96, "#060505", (g, w, h) => { mid(g, `700 74px ${MONO}`, "#ff5a4a"); glow(g, "#ff2a1a", 12); g.fillText("88:88:88", w / 2, h / 2 + 3); }],
  pLadder: [360, 504, "#33363a", (g, w, h) => { // источен ѕид: високиот на скали му става тег во отворената глава на малиот
    pane(g, w, h); g.lineWidth = 6; const L = (...p) => { path(g, p); g.stroke(); }, O = (x, y, rx, ry, a = 0, b = 6.3) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, a, b); g.stroke(); }, dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }; g.fillStyle = "#a4e84e";
    O(181, 78, 38, 38); dot(160, 88, 5); L([171, 108], [180, 100], [186, 88]); L([150, 86], [146, 64], [158, 48]); L([152, 60], [160, 50]); // горната глава гледа надолу
    L([217, 108], [168, 134], [106, 104]); L([106, 104], [84, 128], [80, 160], [92, 172]); L([98, 104], [94, 132]); L([217, 108], [262, 150], [236, 204]); L([217, 108], [229, 330]); L([206, 332], [212, 324], [228, 324]); // рамена, раце, тело
    L([184, 334], [236, 332], [236, 341], [184, 343], [184, 334]); L([194, 344], [193, 454]); L([212, 342], [288, 448]); L([194, 436], [280, 430]); L([222, 372], [264, 368], [262, 376], [226, 380]); L([252, 414], [296, 409], [294, 417], [256, 422]); // скали
    L([92, 172], [168, 170]); O(130, 172, 38, 52, 0, PI); dot(119, 183, 5); dot(139, 183, 5); O(130, 194, 20, 14, .25, PI - .25); // отворена глава
    L([133, 226], [131, 330], [124, 452], [108, 458]); L([133, 226], [138, 330], [147, 450], [162, 454]); L([133, 244], [120, 366]); L([134, 244], [148, 366]);
    g.strokeStyle = "#e0343f"; g.save(); g.translate(132, 150); g.rotate(-.72); g.lineWidth = 8; L([-16, 0], [16, 0]); g.lineWidth = 9; for (const x of [-17, 17]) L([x, -15], [x, 15]); for (const x of [-26, 26]) L([x, -9], [x, 9]); g.restore();
  }],
  pLift: [360, 504, "#33363a", (g, w, h) => { // човечето што крева тешка шипка од под
    pane(g, w, h); g.lineWidth = 6; const L = (...p) => { path(g, p); g.stroke(); }, O = (x, y, rx, ry, a = 0, b = 6.3, r = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, r, a, b); g.stroke(); };
    O(212, 138, 44, 40); for (const [a, b, c, d] of [[170, 100, 160, 88], [184, 90, 178, 74], [202, 86, 200, 68], [220, 86, 224, 69], [238, 93, 248, 78], [252, 104, 264, 92]]) L([a, b], [c, d]);
    L([178, 122], [200, 130], [222, 116], [250, 122]); O(214, 152, 28, 13, 0, 6.3, -.12); L([188, 154], [240, 149]); // стиснати заби
    L([198, 178], [186, 196], [146, 286], [128, 304]); L([198, 178], [204, 200], [196, 292], [204, 306]); L([194, 188], [172, 250], [150, 330]); // раце и грб
    L([150, 330], [112, 372], [136, 440], [114, 444]); L([150, 330], [206, 360], [196, 440], [220, 442]); // свиткани нозе
    L([92, 300], [252, 316]);
    for (const [x, y] of [[42, 294], [276, 318]]) { g.fillStyle = "#33363a"; g.beginPath(); g.ellipse(x + 26, y, 30, 58, 0, 0, 6.3); g.fill(); O(x + 26, y, 30, 58, -HALF, HALF); L([x, y - 58], [x + 26, y - 58]); L([x, y + 58], [x + 26, y + 58]); g.beginPath(); g.ellipse(x, y, 30, 58, 0, 0, 6.3); g.fill(); O(x, y, 30, 58); g.fillStyle = "#a4e84e"; g.beginPath(); g.ellipse(x, y, 30, 58, 0, .45, PI - .45); g.fill(); O(x, y - 4, 9, 14); }
  }],
  pEat: [360, 504, "#33363a", (g, w, h) => {
    pane(g, w, h); g.translate(16, -4); g.textAlign = "left"; g.textBaseline = "middle"; g.font = `700 66px ${OSW}`;
    ["EAT", "SLEEP", "GYM", "REPEAT"].forEach((t, i) => {
      const y = 134 + i * 82, c = i === 2 ? "#d8333c" : "#a4e84e"; g.fillStyle = g.strokeStyle = c; g.lineWidth = 5; g.strokeRect(26, y - 28, 52, 56);
      g.save(); g.translate(98, y + 3); const k = Math.min(1.12, 214 / g.measureText(t).width); g.scale(k, 1); g.lineJoin = "miter"; g.lineWidth = 3; g.strokeText(t, 0, 0); g.fillText(t, 0, 0); g.restore(); g.lineWidth = 5;
      const L = (...p) => { path(g, p); g.stroke(); };
      if (i === 0) { L([40, y + 16], [64, y - 16]); L([40, y - 16], [64, y + 16]); L([36, y - 10], [46, y - 18]); } else if (i === 1) { L([36, y - 12], [36, y + 14]); L([36, y + 5], [68, y + 5], [68, y + 14]); L([44, y - 4], [54, y - 4]); }
      else if (i === 2) { L([40, y], [64, y]); L([42, y - 10], [42, y + 10]); L([62, y - 10], [62, y + 10]); } else { g.beginPath(); g.arc(52, y, 14, .5, 5.2); g.stroke(); L([58, y - 20], [60, y - 10], [50, y - 8]); }
    });
  }],
  rules: [360, 504, "#33363a", (g, w, h) => {
    pane(g, w, h); mid(g, `700 58px ${OSW}`, "#a4e84e"); text(g, "ПРАВИЛНИК", w / 2, 80, 310); g.textAlign = "left"; g.font = `500 28px ${OSW}`;
    ["НОСИ ЧИСТИ ПАТИКИ", "НОСИ ПЕШКИР И КОРИСТИ ГО", "ВРАЌАЈ ГИ ТЕЖИНИТЕ", "НЕ ГИ МЕШАЈ ТЕЖИНИТЕ", "ОДРЖУВАЈ ХИГИЕНА", "ПОЧИТУВАЈ ЈА ОПРЕМАТА", "НЕ БИДИ ГЛАСЕН"].forEach((t, i) => { const y = 146 + i * 45; g.beginPath(); g.arc(26, y, 5, 0, 6.3); g.fill(); text(g, t, 42, y + 2, 296); });
  }],
  board: [320, 400, "#26282b", (g, w, h) => { // таблата на шанкот
    g.fillStyle = "#9be04a"; g.fillRect(0, h - 24, w, 24); mid(g, `700 46px ${OSW}`, "#a9ea5a"); text(g, "ПРАВИЛНИК", w / 2, 44, 276); g.textAlign = "left"; g.font = `600 30px ${OSW}`;
    [["НОСИ ПЕШКИР", "И КОРИСТИ ГО"], ["ВРАЌАЈ ГИ", "ТЕЖИНИТЕ"], ["НЕ ГИ МЕШАЈ", "ТЕЖИНИТЕ"]].forEach((t, i) => { const y = 108 + i * 94; g.beginPath(); g.arc(28, y, 6, 0, 6.3); g.fill(); g.fillText(t[0], 48, y + 2); g.fillText(t[1], 48, y + 38); });
  }],
  man: [96, 112, "#eceded", (g) => { g.fillStyle = "#17181a"; g.beginPath(); g.arc(48, 22, 10, 0, 6.3); g.fill(); g.fillRect(34, 36, 28, 32); g.fillRect(26, 36, 6, 30); g.fillRect(64, 36, 6, 30); g.fillRect(35, 66, 11, 34); g.fillRect(50, 66, 11, 34); }],
  woman: [96, 112, "#eceded", (g) => { g.fillStyle = "#17181a"; g.beginPath(); g.arc(48, 22, 10, 0, 6.3); g.fill(); path(g, [[39, 36], [57, 36], [70, 74], [26, 74]], true); g.fill(); path(g, [[34, 36], [39, 38], [26, 66], [20, 63]], true); g.fill(); path(g, [[62, 36], [57, 38], [70, 66], [76, 63]], true); g.fill(); g.fillRect(37, 72, 9, 28); g.fillRect(50, 72, 9, 28); }],
  keypad: [128, 96, "#e9eaea", (g) => { g.fillStyle = "#2a2d30"; g.fillRect(12, 10, 104, 34); g.fillStyle = "#7de04a"; g.fillRect(38, 16, 52, 20); g.fillStyle = "#33401f"; g.fillRect(44, 22, 40, 4); g.fillRect(44, 29, 28, 3); g.fillStyle = "#b9bdc0"; for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) g.fillRect(14 + i * 17, 54 + j * 18, 12, 11); }],
  hydP: [160, 200, "#b9322a", (g, w, h) => { g.strokeStyle = "#8f2620"; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = "#8f2620"; for (const y of [28, 38, 160, 170]) for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(50 + i * 20 + (y % 20 ? 0 : 6), y, 3, 0, 6.3); g.fill(); } mid(g, "900 84px Georgia, serif", "#f4f1ea"); g.fillText("H", 72, h / 2 + 4); g.fillStyle = "#f4f1ea"; g.fillRect(108, 78, 32, 42); g.fillStyle = "#b9322a"; g.fillRect(114, 84, 20, 22); g.fillStyle = "#17181a"; g.beginPath(); g.arc(18, h / 2, 5, 0, 6.3); g.fill(); }],
  exit: [192, 80, "#178a3c", (g, w, h) => { mid(g, `700 52px ${OSW}`, "#f2fff4"); g.fillText("ИЗЛЕЗ", w / 2, h / 2 + 4); }],
  aid: [96, 112, "#eef0f0", (g, w, h) => { g.strokeStyle = "#b9bdc0"; g.lineWidth = 3; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = "#c8322b"; g.fillRect(40, 30, 16, 52); g.fillRect(22, 48, 52, 16); }],
  drinks: [256, 640, "#e6f3fb", (g, w, h) => { // осветлена врата на фрижидерот: редови шишиња
    const C = ["#4aa3dc", "#e9f4fb", "#2f6fc0", "#f08a2c", "#59b84c", "#d8403a", "#f3d23a", "#ffffff"];
    for (let r = 0; r < 5; r++) { const y = 26 + r * 122; g.fillStyle = "#b9ccd8"; g.fillRect(8, y + 100, w - 16, 7); for (let i = 0; i < 8; i++) { const x = 16 + i * 29, k = r > 2 ? 80 : 92, c = C[(i * 3 + r * 5 >> 1) % 8]; g.fillStyle = c; g.fillRect(x, y + 100 - k * .78, 23, k * .78); g.fillRect(x + 7, y + 100 - k, 9, k * .3); g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(x + 2, y + 100 - k * .52, 19, k * .22); g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(x + 18, y + 100 - k * .78, 5, k * .78); } }
  }],
  fridgeT: [256, 80, "#5fb0dc", (g, w, h) => { g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.moveTo(0, 56); g.bezierCurveTo(70, 22, 150, 84, 256, 40); g.lineTo(256, 80); g.lineTo(0, 80); g.fill(); mid(g, `700 46px ${OSW}`, "#ffffff"); g.fillText("ВОДА", w / 2, h / 2 + 2); }],
  paper: [96, 128, "#f1f1ee", (g) => { g.fillStyle = "#5d6166"; g.fillRect(18, 12, 60, 7); g.fillStyle = "#a7abaf"; for (let i = 0; i < 8; i++) g.fillRect(12, 32 + i * 11, 70 - (i * 23) % 26, 4); }],
  scale: [96, 48, "#1d2420", (g, w, h) => { mid(g, `700 32px ${MONO}`, "#9df0b0"); g.fillText("78.4", w / 2, h / 2 + 2); }],
  fan: [128, 128, "#1a1b1d", (g) => { g.translate(64, 64); g.fillStyle = "#3a3d41"; for (let i = 0; i < 6; i++) { g.rotate(PI / 3); g.beginPath(); g.moveTo(6, 0); g.quadraticCurveTo(30, -26, 50, -10); g.quadraticCurveTo(36, 2, 6, 6); g.fill(); } g.strokeStyle = "#6d7176"; g.lineWidth = 2.5; for (const r of [18, 32, 46, 58]) { g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.stroke(); } g.fillStyle = "#6d7176"; g.beginPath(); g.arc(0, 0, 9, 0, 6.3); g.fill(); }],
  wc: [256, 144, "#4d5055", (g, w, h) => { mid(g, `700 104px ${OSW}`, "#c6cacf"); g.fillText("WC", w / 2, h / 2 + 7); }],
  lock: [512, 104, "#4d5055", (g, w, h) => { mid(g, `700 80px ${OSW}`, "#c6cacf"); text(g, "СОБЛЕКУВАЛНИ", w / 2, h / 2 + 5, w - 14); }],
  rackL: [160, 34, "#e9ebec", (g, w, h) => { mid(g, `italic 700 27px ${OSW}`, "#cf3b26"); text(g, "ЕНЕРГИЈА", w / 2, h / 2 + 2, w - 24); }],
  rack: [128, 396, "#17181a", (g, w, h) => { // страна на сталакот: зеленило, пат и тројца велосипедисти (стилизирани)
    const q = g.createLinearGradient(0, 40, 0, 352); q.addColorStop(0, "#3f5a30"); q.addColorStop(.27, "#8aa05a"); q.addColorStop(.33, "#8fb0bf"); q.addColorStop(.6, "#b9c6c8"); q.addColorStop(1, "#c9c8bd"); g.fillStyle = q; g.fillRect(0, 30, w, 330);
    for (let i = 0; i < 30; i++) { g.fillStyle = i % 3 ? "rgba(44,70,34,.45)" : "rgba(200,208,130,.4)"; g.beginPath(); g.arc((i * 47) % 128, 50 + (i * 31) % 76, 6 + (i % 4) * 3, 0, 6.3); g.fill(); }
    g.lineCap = g.lineJoin = "round";
    for (const [x, y, s] of [[72, 150, .84], [32, 152, 1], [98, 170, 1.04]]) { const X = (v) => x + v * s, Y = (v) => y + v * s;
      g.strokeStyle = "#1b1d20"; g.lineWidth = 3.4 * s; g.beginPath(); g.ellipse(X(0), Y(128), 4 * s, 32 * s, 0, 0, 6.3); g.stroke();
      for (const k of S2) { g.strokeStyle = "#1f3b40"; g.lineWidth = 11 * s; path(g, [[X(k * 7), Y(58)], [X(k * 9), Y(82 + k * 6)]]); g.stroke(); g.strokeStyle = "#a4694a"; g.lineWidth = 7 * s; path(g, [[X(k * 9), Y(84 + k * 6)], [X(k * 7), Y(116 + k * 6)]]); g.stroke(); g.strokeStyle = "#2f8f86"; g.lineWidth = 8 * s; path(g, [[X(k * 14), Y(24)], [X(k * 18), Y(44)]]); g.stroke(); g.strokeStyle = "#a4694a"; g.lineWidth = 5.5 * s; path(g, [[X(k * 18), Y(46)], [X(k * 15), Y(72)]]); g.stroke(); }
      g.fillStyle = "#1c3a42"; path(g, [[X(-16), Y(18)], [X(16), Y(18)], [X(11), Y(62)], [X(-11), Y(62)]], true); g.fill(); g.strokeStyle = "#17181a"; g.lineWidth = 3.5 * s; path(g, [[X(-19), Y(74)], [X(19), Y(74)]]); g.stroke();
      g.fillStyle = "#a4694a"; g.beginPath(); g.ellipse(X(0), Y(7), 7.5 * s, 10 * s, 0, 0, 6.3); g.fill(); g.fillStyle = "#17181a"; g.beginPath(); g.ellipse(X(0), Y(-2), 12 * s, 9 * s, 0, Math.PI, 0); g.fill(); g.fillRect(X(-7.5), Y(3), 15 * s, 3.5 * s); }
    g.fillStyle = "#17181a"; path(g, [[-8, -8], [w + 8, -8], [w + 8, 30], [-8, 54]], true); g.fill(); path(g, [[-8, 366], [w * .4, 356], [w + 8, 336], [w + 8, h + 8], [-8, h + 8]], true); g.fill();
    g.save(); g.translate(28, 21); g.rotate(-.1); g.fillStyle = "#e8c62a"; g.fillRect(-19, -7, 38, 13); g.restore();
    g.save(); g.translate(115, 98); g.rotate(-PI / 2); mid(g, `italic 700 19px ${OSW}`, "#d8452c"); g.fillText("ЕНЕРГИЈА", 0, 0); g.restore();
  }],
};

// ---------- Атлас: сите слики на едно платно (еден повик за цртање) ----------
const PAD = 8, SIDE = 2048;
(() => { // редење: секоја слика на најниското слободно место (колони од 16 px)
  const n = SIDE / 16, top = new Uint16Array(n);
  for (const [k, p] of Object.entries(PICS).sort((a, b) => b[1][1] - a[1][1] || b[1][0] - a[1][0])) {
    const c = Math.ceil((p[0] + 2 * PAD) / 16); let by = 1e9, bx = 0;
    for (let i = 0; i + c <= n; i++) { let y = 0; for (let j = 0; j < c; j++) y = Math.max(y, top[i + j]); if (y < by) { by = y; bx = i; } }
    if (by + p[1] + 2 * PAD > SIDE) throw new Error("атлас: " + k);
    top.fill(by + p[1] + 2 * PAD, bx, bx + c); p.at = [bx * 16 + PAD, by + PAD];
  }
  for (const k in M) if (M[k].pic) { const p = PICS[M[k].pic]; M[k].uv = [p.at[0] / SIDE, p.at[1] / SIDE, p[0] / SIDE, p[1] / SIDE]; }
})();
// k = 1 (2048 px) или .5 за послаби телефони
export async function drawAtlas(k, breath) {
  const c = document.createElement("canvas"); c.width = c.height = SIDE * k; const g = c.getContext("2d"); g.scale(k, k);
  for (const p of Object.values(PICS)) { const [w, h, bg, draw] = p; g.save(); g.translate(...p.at); g.beginPath(); g.rect(-PAD, -PAD, w + 2 * PAD, h + 2 * PAD); g.clip(); g.fillStyle = bg; g.fillRect(-PAD, -PAD, w + 2 * PAD, h + 2 * PAD); draw(g, w, h); g.restore(); await breath(); }
  return c;
}

// ---------- Шум за површините (се повторува без раб): R ситно зрно, G облаци, B мермер, A стебла трева ----------
export async function drawNoise(breath, n = 256) {
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, m = n - 1, d = new Uint8Array(n * n * 4);
  // мазен шум со f полиња на страна
  const val = (f) => { const t = Float32Array.from({ length: f * f }, rnd), o = new Float32Array(n * n), X = new Int32Array(n), S = new Float32Array(n); for (let i = 0; i < n; i++) { const u = i * f / n; X[i] = u | 0; const q = u - X[i]; S[i] = q * q * (3 - 2 * q); }
    for (let y = 0, i = 0; y < n; y++) { const a = X[y] * f, b = ((X[y] + 1) % f) * f, s = S[y]; for (let x = 0; x < n; x++, i++) { const p = X[x], q = (p + 1) % f, r = S[x], u = t[a + p] + (t[a + q] - t[a + p]) * r, v = t[b + p] + (t[b + q] - t[b + p]) * r; o[i] = u + (v - u) * s; } } return o; };
  const V = []; for (const f of [4, 8, 16, 32, 64, 128, 5, 11, 23, 47]) { V.push(val(f)); await breath(); }
  const [a4, a8, a16, a32, a64, a128, b5, b11, b23, b47] = V;
  const G = new Float32Array(n * n).fill(.12);
  for (let i = 0; i < 2600; i++) { let x = rnd() * n, y = rnd() * n; const a = rnd() * 6.28, l = 6 + rnd() * 11, v = .3 + rnd() * .7, cx = Math.cos(a), cy = Math.sin(a), w = rnd() < .5 ? 1 : 2; for (let j = 0; j < l; j++) { x += cx; y += cy; const q = v * (.55 + .45 * j / l); for (let k = 0; k < w; k++) { const p = ((y + k * cx) & m) * n + ((x - k * cy) & m); G[p] = Math.max(G[p], q); } } }
  for (let i = 0, p = 0; i < n * n; i++, p += 4) {
    const w = rnd(), c = a4[i] * .4 + a8[i] * .27 + a16[i] * .18 + a32[i] * .1 + a64[i] * .05;
    const v = 1 - Math.abs((b5[i] * .5 + b11[i] * .3 + b23[i] * .2) * 2 - 1) * 1.6, r = w * .55 + a128[i] * .3 + a64[i] * .15;
    d[p] = 255 * (r + (w > .985 ? .35 : 0)); d[p + 1] = 255 * Math.min(1, Math.max(0, (c - .5) * 1.7 + .5)); d[p + 2] = 255 * Math.min(1, Math.max(0, v * .55 + b47[i] * .25 + c * .2)); d[p + 3] = 255 * G[i];
  }
  return d;
}
