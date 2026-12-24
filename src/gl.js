// Мотор за цртање (WebGL2), направен само за оваа сала. Салата стои, па светлото се пресметува еднаш на графичката:
// колку небо гледа секоја точка (меки сенки), главна светлина и светли дамки од цевките. Потоа секоја слика е евтина.
import { Matrix4, Vector3 } from "three";
import { KEYS } from "./shapes.js";

const HEAD = "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;\n";

// ---------- Заедничко светло ----------
const LIGHT = `
uniform vec3 eye; uniform vec4 hl; uniform vec2 dim; uniform float lit; uniform vec4 sky; out vec4 o;
const vec3 KD = vec3(-.3602, .8605, -.3602);
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// околина за одблесоци: под, ѕидови, таван и редови цевки; рапава површина = поширок и послаб одблесок
vec3 env(vec3 p, vec3 r, float ro) {
  float s = .06 + ro * .7;
  vec3 c = mix(vec3(.085, .088, .092), vec3(.34, .35, .36), smoothstep(-s - .12, s, r.y));
  c = mix(c, vec3(.42, .43, .45), smoothstep(.1, .5 + s, r.y));
  float up = max(r.y, .02), t = max(sky.x - p.y, .05) / up; vec2 q = p.xz + r.xz * t;
  float w = .035 + ro * ro * t * 1.1 + ro * .1;
  float dz = abs(fract(q.y / 2.9 + .22) - .5) * 2.9, dx = max(abs(fract(q.x / 3.3 + .1) - .5) * 3.3 - .7, 0.);
  float k = exp(-(dz * dz + dx * dx) / (w * w)) * .075 / (.03 + w), m = smoothstep(.5, 1.5, w);
  return c + vec3(1., 1.02, 1.05) * mix(k * 2.6, .16, m) * smoothstep(.02, .2, r.y) * smoothstep(26., 9., t) * smoothstep(0., .2, sky.x - p.y);
}
vec3 shade(vec3 P, vec3 N, vec3 alb, float ro, float me, vec4 L) {
  vec3 V = normalize(eye - P), R = reflect(-V, N), H = normalize(V + KD);
  float nl = max(dot(N, KD), 0.), nv = clamp(dot(N, V), 0., 1.), up = .5 + .5 * N.y;
  vec3 irr = vec3(.68, .69, .70) * L.r + vec3(.74, .73, .71) * (nl * L.g) + vec3(.34, .345, .35) * L.b * (.35 + .65 * L.a) + vec3(.265, .27, .275) * (L.a * (1. - .55 * up));
  vec3 f0 = mix(vec3(.04), alb, me), F = f0 + (max(vec3(1. - ro), f0) - f0) * pow(1. - nv, 5.);
  float oc = clamp(L.a * 1.35 - .05, 0., 1.);
  vec3 sp = env(P, R, ro) * F * mix(oc, 1., .25 * me);
  float a = ro * ro + .002, nh = max(dot(N, H), 0.), d = nh * nh * (a * a - 1.) + 1.;
  sp += F * (nl * L.g) * min(a * a / (3.1416 * d * d), 30.) * .22;
  return alb * (1. - me) * irr + sp;
}
vec3 tone(vec3 c) { // неутрално: боите остануваат верни, светлите места не „горат“
  float x = min(c.r, min(c.g, c.b)), f = x < .02 ? x - 25. * x * x : .01; c -= f;
  float p = max(c.r, max(c.g, c.b)); if (p < .76) return c;
  float n = 1. - .0576 / (p - .52); c *= n / p; return mix(c, vec3(n), 1. - 1. / (.15 * (p - n) + 1.));
}
vec3 srgb(vec3 c) { c = clamp(c, 0., 1.); return mix(1.055 * pow(c, vec3(1. / 2.4)) - .055, c * 12.92, lessThan(c, vec3(.0031308))); }
// излез: тон, затемнување додека свети мускулна група и бојата на означените справи
void done(vec3 c, vec3 N) {
  c = srgb(tone(c)) + (hash(gl_FragCoord.xy) - .5) / 255.;
  c = mix(c, vec3(.03, .032, .037), dim.x * .72);
  if (lit > .5) c = mix(c, srgb(hl.rgb * (.4 + .6 * max(dot(N, vec3(-.36, .86, -.36)), 0.))), hl.a * .9);
  o = vec4(c, 1.);
}
`;

const VERT = `
layout(location = 0) in vec3 p; layout(location = 1) in vec4 n; layout(location = 2) in vec4 l;
uniform mat4 VP; uniform vec3 eye; uniform float fat, sy; uniform sampler2D pal;
out vec3 vP, vN, vC; out vec4 vL; out vec2 vM;
#ifdef UV
layout(location = 3) in vec2 t; out vec2 vT;
#endif
#ifdef SURF
out vec4 vQ;
#endif
void main() {
  int m = int(n.w * 127. + .5); vec4 c = texelFetch(pal, ivec2(m, 0), 0);
  vC = c.rgb; vM = c.a < 0. ? vec2(-1., -c.a) : vec2(floor(c.a) * .01, fract(c.a)); vL = l; vN = n.xyz;
#ifdef UV
  vT = t;
#endif
#ifdef SURF
  vQ = texelFetch(pal, ivec2(m, 1), 0);
#endif
  vP = p; vP.y *= sy;
  if (fat > 0.) vP += n.xyz * (distance(p, eye) * fat); // означените справи малку се „дебелеат“ со оддалеченоста: се гледаат и тенките цевки
  gl_Position = VP * vec4(vP, 1.);
}`;

const FRAG = `
in vec3 vP, vN, vC; in vec4 vL; in vec2 vM;
#ifdef TEX
in vec2 vT; uniform sampler2D atl;
#endif
void main() {
  vec3 c = vC, N = normalize(gl_FrontFacing ? vN : -vN);
#ifdef TEX
  c *= texture(atl, vT).rgb;
#endif
  done(vM.x < 0. ? c * vM.y : shade(vP, N, c, max(vM.x, .06), vM.y, vL), N);
}`;

// површини со шара: плочки, гума, тепих, малтер, трева; шарата е во вистинска големина (метри) и не се повторува
const SURF = `
in vec3 vP, vN, vC; in vec4 vL; in vec2 vM, vT; in vec4 vQ; uniform sampler2D noi;
#ifdef FLOOR
uniform sampler2D lm; uniform vec4 lmR;
#endif
// мрежа од фуги со дебелина w (во плочки), мазна и од далеку
float grid(vec2 g, float w) {
  vec2 d = max(fwidth(g), 1e-5), dw = clamp(vec2(w), d, vec2(.5)), a = d * 1.4, q = 1. - abs(fract(g) * 2. - 1.);
  vec2 k = smoothstep(dw + a, dw - a, q) * clamp(w / dw, 0., 1.); k = mix(k, vec2(w), clamp(d * 2. - 1., 0., 1.));
  return mix(k.x, 1., k.y);
}
void main() {
  vec3 c = vC, N = normalize(vN); vec2 t = vT; float ro = vM.x, me = vM.y; int k = int(vQ.x + .5);
#ifdef FLOOR
  vec4 L = texture(lm, (vP.xz - lmR.xy) * lmR.zw);
#else
  vec4 L = vL;
#endif
  float far = clamp(length(fwidth(t)) * 1.6 - .2, 0., 1.); // од далеку шарата се смирува
  if (k == 1) { // плочки: vQ = [, страна, фуга, мермер]
    vec2 g = t / vQ.y, i = floor(g); float h = hash(i + 7.), j = grid(g, vQ.z / vQ.y);
    float m = texture(noi, t * 1.7 + h * 5.3).b;
    c *= 1. + (h - .5) * .09 + (m - .5) * vQ.w;
    N = normalize(N + (vec3(hash(i + 3.), hash(i + 5.), hash(i + 9.)) - .5) * .022 * (1. - far));
    c = mix(c, vec3(.17, .175, .18) * (.35 + vC.g * .8), j); ro = mix(ro, .9, j);
  } else if (k == 2) { // гумени плочки 48 × 48 cm: секоја со свој тон, ситно зрно, темни споеви
    vec2 g = t / .48, i = floor(g); float h = hash(i), h2 = hash(i + 41.), j = grid(g, .0125);
    float z = texture(noi, t * 2.3 + h2 * 3.).r, z2 = texture(noi, t * .21).g;
    c *= .88 + .24 * h * h2 + .13 * step(.74, h) + (z - .5) * .5 * (1. - far * .7) + (z2 - .5) * vQ.y;
    c *= 1. - .62 * j; ro -= (z - .5) * .12;
  } else if (k == 3) { // тепих кај рецепцијата
    float z = texture(noi, t * 2.9).r, y = texture(noi, t * 1.13 + .4).r, q = texture(noi, t * .3).g;
    c *= .62 + z * .5 + y * .3 + (q - .5) * .22;
  } else if (k == 4) { // малтер и фарба
    float q = texture(noi, t * .23).g, z = texture(noi, t * 1.3).r; c *= 1. + (q - .5) * vQ.y + (z - .5) * vQ.z * (1. - far);
  } else if (k == 5) { // вештачка трева: стебла во три слоја
    float a = texture(noi, t * 1.55).a, b = texture(noi, t.yx * 2.2 + .37).a, q = texture(noi, t * .5).g, e = max(a, b * .8);
    c *= mix(.20 + 1.6 * e * e, .66, far * .75) + (q - .5) * .18; c += vec3(.028, .042, .004) * smoothstep(.72, 1., e);
  } else if (k == 6) { // рапав таван
    float a = texture(noi, t * .9).r, b = texture(noi, t * .9 + vec2(.006, .004)).r, q = texture(noi, t * .17).g;
    c *= 1. + (q - .5) * .2 + (a - b) * 1.6 * (1. - far);
  } else if (k == 7) { // дрво
    float q = texture(noi, vec2(t.x * .12, t.y * 2.4)).g, z = texture(noi, vec2(t.x * .3, t.y * 5.)).r; c *= .8 + q * .45 + (z - .5) * .16;
  }
  done(shade(vP, N, c, clamp(ro, .06, 1.), me, L), N);
}`;

// огледало: вистинска слика на салата (сцената нацртана од другата страна), инаку само околината
const MIRROR = `
in vec3 vP, vN; uniform sampler2D ref; uniform vec3 rz;
void main() {
  vec3 N = normalize(vN), V = normalize(eye - vP);
  if (rz.z > .5) { vec3 c = texture(ref, gl_FragCoord.xy * rz.xy).rgb; o = vec4(mix(c * vec3(.93, .965, .955), vec3(.9), .012), 1.); }
  else done(env(vP, reflect(-V, N), .05) * vec3(.8, .84, .84), N);
}`;
const GLASS = `
in vec3 vP, vN; uniform vec4 tint;
void main() {
  vec3 N = normalize(vN), V = normalize(eye - vP); if (dot(N, V) < 0.) N = -N;
  float f = .05 + .95 * pow(1. - clamp(dot(N, V), 0., 1.), 5.);
  vec3 c = srgb(tone(env(vP, reflect(-V, N), .05) * f * 1.5 + tint.rgb * .02)); float a = clamp(f * .9 + tint.a, 0., .92);
  o = vec4(mix(c, vec3(.03, .032, .037) * a, dim.x * .72), a);
}`;
const QUADV = "layout(location = 0) in vec3 p; layout(location = 1) in vec3 n; uniform mat4 VP; uniform float sy; out vec3 vP, vN; void main() { vP = p; vP.y *= sy; vN = n; gl_Position = VP * vec4(vP, 1.); }";
// светли дамки под означените справи
const GLOWV = "layout(location = 0) in vec3 p; layout(location = 1) in vec4 q; uniform mat4 VP; out vec4 v; void main() { v = q; gl_Position = VP * vec4(p, 1.); }";
const GLOWF = "in vec4 v; uniform vec4 c; out vec4 o; void main() { float a = 1. - min(length(max(abs(v.xy) - v.zw, 0.)) / .7, 1.); a = a * a * .5; o = vec4(c.rgb, c.a * a); }";

// мек сјај зад салата (au = средина и полупречници во пиксели); ситниот шум ги крие скалилата меѓу темните тонови, а на рабовите останува точно бојата на страницата
const AURAF = "out vec4 o; uniform vec4 au, c; uniform vec3 bg; void main() { vec2 d = (gl_FragCoord.xy - au.xy) / au.zw; float a = max(1. - dot(d, d), 0.), n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); o = vec4(bg + c.rgb * (a * a * c.a) + (n - .5) * min(a * 30., 1.) / 255., 1.); }";

// ---------- Пресметка на светлото ----------
const DIRN = 8;
const DEPTHV = `layout(location = 0) in vec3 p; uniform mat4 L[${DIRN}]; void main() { vec4 q = L[gl_InstanceID] * vec4(p, 1.); gl_Position = vec4(q.xyz * 2. - 1., 1.); }`;
const NONE = "void main() {}";
const ACC = `
uniform mat4 L[${DIRN}]; uniform vec3 D[${DIRN}]; uniform sampler2DShadow sm; uniform float w, key; uniform vec4 tb[48]; uniform int nt;
vec4 acc(vec3 P, vec3 N, float px) {
  vec4 s = vec4(0.);
  for (int j = 0; j < ${DIRN}; j++) {
    float c = dot(N, D[j]); vec3 q = (L[j] * vec4(P + N * .02 + D[j] * .012, 1.)).xyz;
    float v = px > 0. ? (texture(sm, q + vec3(px, px * .4, 0.)) + texture(sm, q + vec3(-px, -px * .4, 0.)) + texture(sm, q + vec3(-px * .4, px, 0.)) + texture(sm, q + vec3(px * .4, -px, 0.))) * .25 : textureLod(sm, q, 0.);
    if (key > .5) s.g += v; else { s.r += 2. * max(c, 0.) * v; s.a += v; }
  }
  s *= w;
  for (int j = 0; j < nt; j++) { // цевки: tb = [x, y, z, 0 = по x, 1 = по z]
    vec3 a = tb[j].w > .5 ? vec3(0., 0., .5) : vec3(.5, 0., 0.);
    for (int i = -1; i < 2; i += 2) { vec3 d = tb[j].xyz + a * float(i) - P; float r = dot(d, d) + .06; s.b += max(dot(N, d) / sqrt(r), 0.) / r * .115; }
  }
  return s;
}`;
// секоја точка на сликата = едно теме; местото и нормалата се читаат од две слики
const ACCF = `uniform highp sampler2D tp; uniform highp sampler2D tn; out vec4 o; ${ACC} void main() { ivec2 q = ivec2(gl_FragCoord.xy); o = acc(texelFetch(tp, q, 0).xyz, normalize(texelFetch(tn, q, 0).xyz + 1e-6), 0.); }`;
const FLOORV = "out vec2 u; void main() { u = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(u * 2. - 1., 0., 1.); }";
const FLOORF = `in vec2 u; out vec4 o; uniform vec4 fr; ${ACC} void main() { o = acc(vec3(fr.x + u.x * fr.z, 0., fr.y + u.y * fr.w), vec3(0., 1., 0.), ${(1 / 2600).toFixed(6)}); }`;

const LW = 2048; // ширина на сликата со светло по теме (редот = 2048 темиња)

export function makeGL(canvas, low) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const par = gl.getExtension("KHR_parallel_shader_compile"), aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  const progs = [], meshes = [], tex = {}, dyn = {};

  // програмите се градат паралелно, без чекање; пораките за грешка се читаат само ако нешто не успее
  function prog(vs, fs, def = "") {
    const D = def.split(" ").filter(Boolean).map((d) => `#define ${d}\n`).join(""), p = gl.createProgram(), S = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([k, src]) => { const s = gl.createShader(k); gl.shaderSource(s, HEAD + D + src); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p);
    const o = { p, u: null, S }; progs.push(o); return o;
  }
  const P = {
    p: prog(VERT, LIGHT + FRAG), t: prog(VERT, LIGHT + FRAG, "UV TEX"), s: prog(VERT, LIGHT + SURF, "UV SURF"), f: prog(VERT, LIGHT + SURF, "UV SURF FLOOR"),
    m: prog(QUADV, LIGHT + MIRROR), g: prog(QUADV, LIGHT + GLASS), h: prog(GLOWV, GLOWF), k: prog(FLOORV, AURAF),
    d: prog(DEPTHV, NONE), a: prog(FLOORV, ACCF), b: prog(FLOORV, FLOORF),
  };
  function finish(o) {
    if (!gl.getProgramParameter(o.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error("GL: " + (gl.getProgramInfoLog(o.p) || "") + o.S.map((s) => gl.getShaderInfoLog(s) || "").join(""));
    o.u = {}; for (let i = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(o.p, i).name.replace(/\[0\]$/, ""); o.u[n] = gl.getUniformLocation(o.p, n); }
    o.S.forEach((s) => gl.deleteShader(s));
    gl.useProgram(o.p); // секоја слика има свое место
    for (const [n, k] of [["pal", 0], ["atl", 1], ["noi", 2], ["lm", 3], ["ref", 4], ["sm", 5], ["tp", 6], ["tn", 7]]) if (o.u[n]) gl.uniform1i(o.u[n], k);
  }
  async function ready(pause) {
    for (const o of progs) { if (o.u) continue; if (par) while (!gl.isContextLost() && !gl.getProgramParameter(o.p, par.COMPLETION_STATUS_KHR)) await pause(); finish(o); }
  }
  const use = (o) => { gl.useProgram(o.p); return o.u; };

  function texture(unit, o) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.wrap || gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, o.wrap || gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.min || gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, o.mag || gl.LINEAR);
    if (o.an && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(o.an, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  }
  // бои и материјали: 2 реда од по 128
  function setPalette(d) { if (tex.pal) gl.deleteTexture(tex.pal); tex.pal = texture(0, { min: gl.NEAREST, mag: gl.NEAREST }); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 128, 2, 0, gl.RGBA, gl.FLOAT, d); }
  function setAtlas(c) {
    if (!tex.atl) tex.atl = texture(1, { min: gl.LINEAR_MIPMAP_LINEAR, an: 8 }); else { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.atl); }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4); gl.generateMipmap(gl.TEXTURE_2D);
  }
  function setNoise(d, n) { tex.noi = texture(2, { min: gl.LINEAR_MIPMAP_LINEAR, wrap: gl.REPEAT, an: 4 }); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); }

  // ---------- Мрежи ----------
  // m = Mesh од shapes.js: темињата на трите дела стојат едно по друго
  function upload(m) {
    const g = { m, at: {}, vao: {}, n: 0, ni: 0 }; for (const k of KEYS) { g.at[k] = [g.n, g.ni]; g.n += m.sec[k].nv; g.ni += m.sec[k].ni; }
    const buf = (kind, size) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, size, gl.STATIC_DRAW); return b; };
    gl.bindVertexArray(null);
    g.rows = Math.max(1, Math.ceil(g.n / LW)); const cap = LW * g.rows; // полни редови: од истата меморија се прави слика за пресметката на светлото
    g.pos = buf(gl.ARRAY_BUFFER, cap * 12); for (const k of KEYS) gl.bufferSubData(gl.ARRAY_BUFFER, g.at[k][0] * 12, m.sec[k].P, 0, m.sec[k].nv * 3);
    g.nor = buf(gl.ARRAY_BUFFER, cap * 4); for (const k of KEYS) gl.bufferSubData(gl.ARRAY_BUFFER, g.at[k][0] * 4, m.sec[k].N, 0, m.sec[k].nv * 4);
    const nt = m.sec.t.nv, ns = m.sec.s.nv; g.uv = buf(gl.ARRAY_BUFFER, Math.max(8, (nt + ns) * 8)); if (nt) gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.sec.t.U, 0, nt * 2); if (ns) gl.bufferSubData(gl.ARRAY_BUFFER, nt * 8, m.sec.s.U, 0, ns * 2);
    g.lig = buf(gl.ARRAY_BUFFER, cap * 4);
    g.idx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.ni * 4, gl.STATIC_DRAW); for (const k of KEYS) gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, g.at[k][1] * 4, m.sec[k].I, 0, m.sec[k].ni);
    for (const k of KEYS) {
      const v = g.at[k][0]; gl.bindVertexArray((g.vao[k] = gl.createVertexArray()));
      gl.bindBuffer(gl.ARRAY_BUFFER, g.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, v * 12);
      gl.bindBuffer(gl.ARRAY_BUFFER, g.nor); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 0, v * 4);
      gl.bindBuffer(gl.ARRAY_BUFFER, g.lig); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, v * 4);
      if (k !== "p") { gl.bindBuffer(gl.ARRAY_BUFFER, g.uv); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 0, k === "t" ? 0 : nt * 8); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.idx);
    }
    gl.bindVertexArray(null);
    meshes.push(g); return g;
  }
  function drop(g) { if (!g) return; meshes.splice(meshes.indexOf(g), 1); for (const b of [g.pos, g.nor, g.uv, g.lig, g.idx]) gl.deleteBuffer(b); for (const k of KEYS) gl.deleteVertexArray(g.vao[k]); }
  // темни (огледала, стакла): правоаголници { o, u, v, n, g } = почеток, две страни, нормала, група
  function quads(list) {
    const d = []; for (const { o, u, v, n } of list) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) d.push(o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b, ...n);
    const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d.length ? d : 6), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.bindVertexArray(null);
    return { vao, b, list, free() { gl.deleteVertexArray(vao); gl.deleteBuffer(b); } };
  }

  // чека графичката да ја заврши досегашната работа, без да ја блокира страницата
  async function idle(pause) {
    const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; gl.flush(); const t0 = performance.now();
    while (!gl.isContextLost() && gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED && performance.now() - t0 < 900) await pause(4);
    gl.deleteSync(s);
  }

  // ---------- Светло ----------
  const LMP = low ? 30 : 38; // точки на метар за подот
  // sc: { box: [x0, y0, z0, x1, y1, z1], fr: [x, z, ширина, длабочина] на подот, tubes }; cast = мрежа што фрла сенка, all/key = нејзини опсези; to = мрежи што примаат
  async function bake(sc, cast, all, key, to, floor, pause) {
    const T = Math.min(low ? 768 : 1024, gl.getParameter(gl.MAX_TEXTURE_SIZE) >> 2), AW = T * 4, AH = T * 2;
    const sm = texture(5, {}); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, AW, AH); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    const fd = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fd); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sm, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    const target = (w, h, unit, o) => { const t = texture(unit, o); gl.texStorage2D(gl.TEXTURE_2D, o.lv || 1, gl.RGBA8, w, h); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f, w, h }; };
    const near = { min: gl.NEAREST, mag: gl.NEAREST }, fromBuf = (unit, b, w, h, kind, fmt, type) => { const t = texture(unit, near); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, b); gl.texImage2D(gl.TEXTURE_2D, 0, kind, w, h, 0, fmt, type, 0); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); return t; };
    const V = to.map((g) => ({ g, ...target(LW, g.rows, 6, near), tp: fromBuf(6, g.pos, LW, g.rows, gl.RGB32F, gl.RGB, gl.FLOAT), tn: fromBuf(7, g.nor, LW, g.rows, gl.RGBA8_SNORM, gl.RGBA, gl.BYTE) }));
    let F = null; if (floor) { const w = Math.min(2048, Math.round(sc.fr[2] * LMP)), h = Math.min(2048, Math.round(sc.fr[3] * LMP)); F = target(w, h, 6, { min: gl.LINEAR_MIPMAP_LINEAR, an: 4, lv: 5 }); }
    // правци: рамномерно по полутопка (небо) и тесен сноп околу главната светлина
    const NS = 56, NK = 24, dirs = [];
    for (let i = 0; i < NS; i++) { const y = .06 + .94 * (i * 37 % NS + .5) / NS, a = i * 2.39996, r = Math.sqrt(1 - y * y); dirs.push([r * Math.cos(a), y, r * Math.sin(a)]); }
    const K = new Vector3(-.3602, .8605, -.3602), kx = new Vector3(0, 1, 0).cross(K).normalize(), ky = K.clone().cross(kx);
    for (let i = 0; i < NK; i++) { const r = .19 * Math.sqrt((i + .5) / NK), a = i * 2.39996, v = K.clone().addScaledVector(kx, r * Math.cos(a)).addScaledVector(ky, r * Math.sin(a)).normalize(); dirs.push([v.x, v.y, v.z]); }
    const c8 = []; for (const x of [0, 3]) for (const y of [1, 4]) for (const z of [2, 5]) c8.push(new Vector3(sc.box[x], sc.box[y], sc.box[z]));
    const L = new Float32Array(16 * DIRN), DD = new Float32Array(3 * DIRN), tb = new Float32Array(192); sc.tubes.slice(0, 48).forEach((t, i) => tb.set(t, i * 4));
    for (let b = 0; b < dirs.length / DIRN; b++) {
      if (gl.isContextLost()) return;
      const isKey = b * DIRN >= NS, rg = isKey ? key : all;
      for (let j = 0; j < DIRN; j++) {
        const d = new Vector3(...dirs[b * DIRN + j]), x = (Math.abs(d.y) > .99 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0).cross(d)).normalize(), y = d.clone().cross(x), a = [1e9, 1e9, 1e9], e = [-1e9, -1e9, -1e9];
        for (const p of c8) [p.dot(x), p.dot(y), p.dot(d)].forEach((v, q) => { a[q] = Math.min(a[q], v); e[q] = Math.max(e[q], v); });
        const m = 6 / T, sx = (1 - 2 * m) / (e[0] - a[0]) / 4, sy = (1 - 2 * m) / (e[1] - a[1]) / 2, sz = -.98 / (e[2] - a[2]), ox = (j % 4 + m) / 4 - a[0] * sx, oy = ((j >> 2) + m) / 2 - a[1] * sy, oz = .01 - e[2] * sz;
        L.set([x.x * sx, y.x * sy, d.x * sz, 0, x.y * sx, y.y * sy, d.y * sz, 0, x.z * sx, y.z * sy, d.z * sz, 0, ox, oy, oz, 1], j * 16); DD.set([d.x, d.y, d.z], j * 3);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, fd); gl.viewport(0, 0, AW, AH); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
      let u = use(P.d); gl.uniformMatrix4fv(u.L, false, L);
      for (const k of KEYS) { gl.bindVertexArray(cast.vao[k]); for (const [i0, i1] of rg[k]) gl.drawElementsInstanced(gl.TRIANGLES, i1 - i0, gl.UNSIGNED_INT, (cast.at[k][1] + i0) * 4, DIRN); }
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      const set = (u) => { gl.uniformMatrix4fv(u.L, false, L); gl.uniform3fv(u.D, DD); gl.uniform1f(u.w, 1 / (isKey ? NK : NS)); gl.uniform1f(u.key, isKey ? 1 : 0); gl.uniform4fv(u.tb, tb); gl.uniform1i(u.nt, b ? 0 : Math.min(48, sc.tubes.length)); };
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, sm);
      u = use(P.a); set(u);
      gl.bindVertexArray(dyn.nil || (dyn.nil = gl.createVertexArray()));
      for (const { g, f, tp, tn } of V) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, LW, g.rows); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, tp); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tn); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      if (F) { u = use(P.b); set(u); gl.uniform4fv(u.fr, sc.fr); gl.bindFramebuffer(gl.FRAMEBUFFER, F.f); gl.viewport(0, 0, F.w, F.h); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.bindVertexArray(null); gl.disable(gl.BLEND);
      await idle(pause);
    }
    // светлото по теме оди право во меморијата за темиња, без да мине низ процесорот
    for (const { g, t, f, tp, tn } of V) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, g.lig); gl.readPixels(0, 0, LW, g.rows, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteFramebuffer(f); for (const q of [t, tp, tn]) gl.deleteTexture(q); g.baked = true; }
    if (F) { if (tex.lm) gl.deleteTexture(tex.lm); tex.lm = F.t; tex.fr = [sc.fr[0], sc.fr[1], 1 / sc.fr[2], 1 / sc.fr[3]]; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, F.t); gl.generateMipmap(gl.TEXTURE_2D); gl.deleteFramebuffer(F.f); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fd); gl.deleteTexture(sm);
  }

  // ---------- Слика ----------
  let W = 1, H = 1;
  function resize(w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } W = w; H = h; }
  const rz = {}; // слики за огледалата, по рамнина
  function refTarget(k, w, h) {
    const q = rz[k]; if (q && q.w === w && q.h === h) return q;
    if (q) { gl.deleteFramebuffer(q.f); gl.deleteFramebuffer(q.m); gl.deleteTexture(q.t); gl.deleteRenderbuffer(q.d); gl.deleteRenderbuffer(q.c); }
    const t = texture(4, {}); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); const f = gl.createFramebuffer(), m = gl.createFramebuffer(), rb = (kind, at) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), kind, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, b); return b; };
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, m); const c = rb(gl.RGBA8, gl.COLOR_ATTACHMENT0), d = rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT); // мазни рабови и во огледалото
    return (rz[k] = { t, f, m, c, d, w, h });
  }
  const bindTex = () => { [tex.pal, tex.atl, tex.noi, tex.lm].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); };
  const stats = { calls: 0, tris: 0 };
  // S: { eye, dim, hl, sky }; VP; items: список [{ g (мрежа), rg, lit, sy, floor }]
  function pass(S, VP, eye, list) {
    for (const k of ["p", "t", "s", "f"]) {
      const sec = k === "f" ? "s" : k, L = list.filter((q) => q.rg[sec] && !!q.floor === (k === "f")); if (!L.length) continue;
      const u = use(P[k]); gl.uniformMatrix4fv(u.VP, false, VP); gl.uniform3fv(u.eye, eye); gl.uniform2f(u.dim, S.dim, 0); gl.uniform4fv(u.hl, S.hl); gl.uniform4fv(u.sky, S.sky); if (u.lmR) gl.uniform4fv(u.lmR, tex.fr);
      let cg = null, cl = -1, cs = -1, a = 0, b = 0;
      const flush = () => { if (b > a) { gl.drawElements(gl.TRIANGLES, b - a, gl.UNSIGNED_INT, (cg.at[sec][1] + a) * 4); stats.calls++; stats.tris += (b - a) / 3; } a = b = 0; };
      for (const q of L) {
        const r = q.rg[sec], l = q.lit ? 1 : 0, s = q.sy ?? 1;
        if (q.g !== cg || l !== cl || s !== cs || r[2] !== b) {
          flush(); a = r[2];
          if (q.g !== cg) { cg = q.g; gl.bindVertexArray(cg.vao[sec]); }
          if (l !== cl) { cl = l; gl.uniform1f(u.lit, l); if (u.fat) gl.uniform1f(u.fat, l ? .0011 * S.hl[3] : 0); if (l) gl.uniform2f(u.dim, 0, 0); else gl.uniform2f(u.dim, S.dim, 0); }
          if (s !== cs) { cs = s; gl.uniform1f(u.sy, s); }
        }
        b = r[3];
      }
      flush();
    }
    gl.bindVertexArray(null);
  }
  function frame(S) {
    stats.calls = stats.tris = 0; bindTex();
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.clearColor(...S.bg, 1); gl.clearDepth(1);
    // огледала: сцената од другата страна, во помала слика и само каде што се гледа огледалото
    for (const q of S.refl) {
      const w = Math.max(2, Math.round(W * S.rs)), h = Math.max(2, Math.round(H * S.rs)), t = refTarget(q.k, w, h), [x0, y0, x1, y1] = q.sc.map((v, i) => Math.round(v * (i % 2 ? h : w)));
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.m); gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.frontFace(gl.CW);
      pass(S, q.VP, q.eye, q.list); gl.disable(gl.SCISSOR_TEST); gl.frontFace(gl.CCW);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.m); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.f); gl.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (S.aura && S.aura.c[3] > 0) { const u = use(P.k), k = S.aura; gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.uniform4f(u.au, k.x * W, k.y * H, k.rx * W, k.ry * H); gl.uniform4fv(u.c, k.c); gl.uniform3fv(u.bg, S.bg); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); }
    pass(S, S.VP, S.eye, S.list);
    if (S.mirrors) {
      const u = use(P.m); gl.uniformMatrix4fv(u.VP, false, S.VP); gl.uniform3fv(u.eye, S.eye); gl.uniform2f(u.dim, S.dim, 0); gl.uniform4fv(u.sky, S.sky); gl.uniform4f(u.hl, 0, 0, 0, 0); gl.uniform1f(u.lit, 0); gl.bindVertexArray(S.mirrors.vao);
      S.mirrors.list.forEach((q, i) => { const sy = S.wall(q.g); if (sy <= 0) return; gl.uniform1f(u.sy, sy); const r = S.refl.find((e) => e.k === q.k); if (r) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, rz[q.k].t); } gl.uniform3f(u.rz, 1 / W, 1 / H, r ? 1 : 0); gl.drawArrays(gl.TRIANGLES, i * 6, 6); stats.calls++; });
    }
    gl.enable(gl.BLEND); gl.depthMask(false);
    if (S.glow && S.glow.n) { const u = use(P.h); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniformMatrix4fv(u.VP, false, S.VP); gl.uniform4fv(u.c, S.glow.c); gl.bindVertexArray(S.glow.vao); gl.drawArrays(gl.TRIANGLES, 0, S.glow.n); }
    if (S.glass) {
      const u = use(P.g); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); gl.uniformMatrix4fv(u.VP, false, S.VP); gl.uniform3fv(u.eye, S.eye); gl.uniform2f(u.dim, S.dim, 0); gl.uniform4fv(u.sky, S.sky); gl.uniform4f(u.tint, .8, .9, 1, .045); gl.bindVertexArray(S.glass.vao);
      S.glass.list.forEach((q, i) => { const sy = S.wall(q.g); if (sy <= 0) return; gl.uniform1f(u.sy, sy); gl.drawArrays(gl.TRIANGLES, i * 6, 6); stats.calls++; });
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
  // мала променлива мрежа: [x, y, z, q0, q1, q2, q3] по теме (дамки)
  function spots() {
    const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12); gl.bindVertexArray(null);
    const o = { vao, n: 0, c: [1, 1, 1, 0], set(d) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.DYNAMIC_DRAW); o.n = d.length / 7; } }; return o;
  }
  return { gl, ready, setPalette, setAtlas, setNoise, upload, drop, quads, spots, bake, idle, resize, frame, stats, px: () => gl.finish() };
}

// ---------- Помошни пресметки за камерата ----------
// шест рамнини на видното поле од матрицата (по редови), за да не се цртаат справи надвор од сликата
export function planes(m) {
  const o = []; for (const [i, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) o.push([m[3] + s * m[i], m[7] + s * m[4 + i], m[11] + s * m[8 + i], m[15] + s * m[12 + i]]);
  return o;
}
export const seen = (pl, lo, hi) => { for (const [a, b, c, d] of pl) if (a * (a > 0 ? hi[0] : lo[0]) + b * (b > 0 ? hi[1] : lo[1]) + c * (c > 0 ? hi[2] : lo[2]) + d < 0) return false; return true; };
// матрица за слика во огледало: рамнина n·X + d = 0 (n кон салата); сè зад огледалото се отсекува
export function mirrorVP(VP, n, d, box) {
  const S = new Matrix4().set(1 - 2 * n[0] * n[0], -2 * n[0] * n[1], -2 * n[0] * n[2], -2 * n[0] * d, -2 * n[1] * n[0], 1 - 2 * n[1] * n[1], -2 * n[1] * n[2], -2 * n[1] * d, -2 * n[2] * n[0], -2 * n[2] * n[1], 1 - 2 * n[2] * n[2], -2 * n[2] * d, 0, 0, 0, 1);
  const M = VP.clone().multiply(S), e = M.elements; let k = 1e9;
  for (const x of [box[0], box[3]]) for (const y of [box[1], box[4]]) for (const z of [box[2], box[5]]) { const w = Math.max(e[3] * x + e[7] * y + e[11] * z + e[15], .4), f = n[0] * x + n[1] * y + n[2] * z + d; if (f > 1e-3) k = Math.min(k, 2 * w / f); }
  k *= .98; e[2] = k * n[0] - e[3]; e[6] = k * n[1] - e[7]; e[10] = k * n[2] - e[11]; e[14] = k * d - e[15];
  return { M, S };
}
