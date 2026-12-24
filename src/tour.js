// 3D макета на Gym Time Olympia: распоред и справи според снимката и фотографиите од салата.
// Стои на почетокот од страницата: main.js ја вчитува веднаш по првата слика, а дотогаш се гледа скелетот (src/ghost.js).
// Изградба: npm run build  ->  js/tour.js
import { PerspectiveCamera, Matrix4, Quaternion, Vector3, Spherical } from "three";
import { OrbitControls } from "../node_modules/three/examples/jsm/controls/OrbitControls.js";
import { GROUPS, EXERCISES, videoUrl } from "./exercises.js"; // мускулни групи, вежби и видеа
import { tr, english } from "./tr.js"; // македонски или англиски
import { PI, HP, UP, KEYS, setFine, Mesh } from "./shapes.js";
import { PAL, drawAtlas, drawNoise } from "./materials.js";
import { W, D, H, XS, DS, EYE, setFace, ZONES, KINDS, LAYOUT, RIGHT, TUBES, buildRoom, buildCeiling, buildKind, wallsDef, solid } from "./hall.js";
import { makeGL, planes, seen, mirrorVP } from "./gl.js";
import { VIEWS as IDLE, SWAY, eyeOf, frameOf } from "./view.js"; // почетниот поглед, ист како на скелетот

const BG = [11 / 255, 11 / 255, 12 / 255]; // темна позадина како на страницата
// root = почетниот дел (.tour3d); shown = кога ќе се тргне интрото на страницата
export function initTour(root, shown = Promise.resolve()) {
  const $ = (q) => root.querySelector(q);
  const stage = $(".tour3d__stage"), fitEl = $(".tour3d__fit"), pinsEl = $(".tour3d__pins"), chipsEl = $(".tour3d__chips"), infoEl = $(".tour3d__info"), cardEl = $(".tour3d__card");
  const tall = matchMedia("(max-width: 640px) and (orientation: portrait)"); // исправен телефон (истото правило е и во css за скелетот)
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, coarse = matchMedia("(pointer: coarse)").matches;
  const canvas = document.createElement("canvas");
  let E = null; // моторот за цртање
  try { E = makeGL(canvas, coarse); } catch (e) { /* без графика */ }
  if (!E) { root.classList.add("is-fallback"); return; }
  canvas.className = "tour3d__canvas"; canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", tr("3D макета на теретаната"));
  stage.prepend(canvas);

  const mk = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt) n.textContent = txt; return n; };

  // ---------- Вчитување во мали чекори: страницата останува мазна ----------
  const later = (ms = 0) => new Promise((r) => setTimeout(r, ms));
  let slice = 0; // почеток на тековниот чекор
  const breath = async () => { if (performance.now() - slice > 7) { await later(); slice = performance.now(); } };
  const start = async () => { await later(); slice = performance.now(); };
  const idleTime = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 900 }) : setTimeout(r, 60)));

  // ---------- Справи ----------
  // items = сè од распоредот; секоја справа има лесна и целосна мрежа (целосната се додава подоцна)
  const protos = new Map(), keyOf = (k, o) => k + "|" + (o ?? "");
  const liteOf = (k, o) => { const q = keyOf(k, o); if (!protos.has(q)) { setFine(false); protos.set(q, buildKind(k, o)); setFine(true); } return protos.get(q); };
  const mkItem = ([k, x, z, r = 0, o]) => ({ k, x, z, r, o, n: KINDS[k].n, t: KINDS[k].t, tap: KINDS[k].tap !== false, gs: new Set((EXERCISES[k] || []).flatMap((e) => e.g)) });
  const all = [...LAYOUT, ...RIGHT].map(mkItem), items = all.filter((it) => it.tap);
  let room = null, lite = null, full = null, ceil = null; // { mesh, g (во графичката) }
  let loaded = false, job = 0, hold = true, over = false;
  shown.then(() => { over = true; });

  setFace(tall.matches);
  // at = што се гледа кога ќе се избере: целата рамка или само делот look (кај соблекувалните: ѕидот со двете врати)
  const setBox = (it, part) => {
    it.lo = part.lo; it.hi = part.hi; it.at = part; const q = KINDS[it.k].look; if (!q) return;
    const c = Math.cos(it.r), s = Math.sin(it.r), P = [0, 3].flatMap((i) => [2, 5].map((j) => [q[i] * c + q[j] * s + it.x, q[j] * c - q[i] * s + it.z])), X = P.map((p) => p[0]), Z = P.map((p) => p[1]);
    it.at = { lo: [Math.min(...X), q[1], Math.min(...Z)], hi: [Math.max(...X), q[4], Math.max(...Z)] };
  };
  // лесна мрежа: сите справи + ѕидовите
  async function makeLite(my) {
    for (const it of all) { it.pr = liteOf(it.k, it.o); await breath(); if (my !== job) return false; }
    if (!room) { setFine(true); room = buildRoom(); await breath(); }
    const mesh = new Mesh();
    for (const it of all) { it.lite = mesh.add(it.pr, it.x, it.z, it.r); setBox(it, it.lite); }
    await breath(); for (const p of room.parts) p.part = mesh.add(p.o);
    await breath(); if (my !== job) return false;
    const g = E.upload(mesh); if (lite) E.drop(lite.g); lite = { mesh, g };
    return true;
  }
  // целосна мрежа: справа по справа, кога прелистувачот е слободен
  async function makeFull(my) {
    const kinds = new Map(), mesh = new Mesh(), own = new Map();
    for (const it of all) { const q = keyOf(it.k, it.o); kinds.set(q, [...(kinds.get(q) || []), it]); }
    for (const list of kinds.values()) {
      while (busy()) { await later(120); if (my !== job) return; }
      await idleTime(); if (my !== job) return;
      setFine(true); const o = buildKind(list[0].k, list[0].o);
      for (const it of list) own.set(it, mesh.add(o, it.x, it.z, it.r));
    }
    await start(); if (my !== job) return;
    const g = E.upload(mesh); mesh.sec = Object.fromEntries(KEYS.map((k) => [k, { nv: mesh.sec[k].nv, ni: mesh.sec[k].ni }])); // низите остануваат само во графичката
    await light([g], false);
    if (my !== job || E.gl.isContextLost()) { E.drop(g); return; }
    if (full) E.drop(full.g); full = { g };
    for (const [it, p] of own) { delete p.o; it.full = p; }
    wake();
  }
  // меко светло и сенки: сенка фрлаат справите и ѕидовите; главната светлина не ја сечат ѕидовите (се кријат пред камерата)
  function light(to, floor) {
    const runs = (list) => { const o = {}; for (const k of KEYS) { const L = list.map((p) => p.rg[k]).filter(Boolean).map((r) => [r[2], r[3]]).sort((a, b) => a[0] - b[0]), q = []; for (const r of L) { const e = q[q.length - 1]; if (e && e[1] === r[0]) e[1] = r[1]; else q.push([...r]); } o[k] = q; } return o; };
    const own = all.map((it) => it.lite), walls = room.parts.filter((p) => p.g !== "floor").map((p) => p.part);
    return E.bake({ box: [-.3, 0, -.3, W + .6, H + .02, D + .4], fr: [-.8, -.8, W + 2.1, D + 1.6], tubes: TUBES() }, lite.g, runs([...own, ...walls]), runs(own), to, floor, later);
  }
  let quadsM = null, quadsG = null, glowS = null, noise = null;
  function roomQuads() { for (const q of [quadsM, quadsG]) if (q) q.free(); quadsM = room.mirrors.length ? E.quads(room.mirrors) : null; quadsG = room.glass.length ? E.quads(room.glass) : null; }
  // фонтот за натписите обично е веќе вчитан; ако доцни, сликите се прецртуваат
  let fontOk = false; const fonts = document.fonts && document.fonts.load ? Promise.all(["GYM", "ПРАВ"].map((s) => document.fonts.load("700 40px Oswald", s))).then(() => { fontOk = true; }, () => {}) : Promise.resolve();
  async function boot() {
    const my = ++job; loaded = false;
    try {
      await start();
      E.setPalette(PAL);
      if (!(await makeLite(my))) return;
      noise = noise || await drawNoise(breath); E.setNoise(noise, 256);
      await Promise.race([fonts, later(700)]); await start();
      const had = fontOk; E.setAtlas(await drawAtlas(1, breath)); await start();
      if (!had) fonts.then(async () => { if (fontOk && my === job) { await start(); const c = await drawAtlas(1, breath); if (my === job) { E.setAtlas(c); wake(); } } });
      roomQuads(); glowS = E.spots(); if (group) setHl(groupOf(group));
      await E.ready(later); if (my !== job) return;
      await light([lite.g], true); if (my !== job || E.gl.isContextLost()) return;
      loaded = true;
      if (hold) { // првата слика се црта зад интрото (тогаш графиката ги подготвува програмите), а влезот чека да се гледа
        // скелетот веќе се гледал: вистинската сала само се појавува на негово место; ако го криело интрото, салата „паѓа“ и скелетот го снемува веднаш
        if (intro) intro.drop = !over; root.classList.toggle("is-drop", !!intro && !over);
        draw(); await shown; if (my !== job) return; hold = false;
      }
      ready();
      await later(reduce ? 200 : 1700); // прво влезот, па деталите
      if (my === job) await makeFull(my);
    } catch (e) { if (!E.gl.isContextLost()) { console.error(e); if (!loaded) root.classList.add("is-fallback"); } }
  }
  // телефонот знае да ја исклучи графиката додека страницата е во позадина: по враќањето сè се праќа одново,
  // а дотогаш се гледа „Се вчитува“ (ако графиката не се врати за 5 s, копче за повторно вчитување)
  let lostT = 0;
  const waitBack = () => { clearTimeout(lostT); lostT = setTimeout(() => { if (!document.hidden && root.classList.contains("is-lost")) root.classList.add("is-stuck"); }, 5000); };
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); job++; loaded = false; root.classList.add("is-lost"); waitBack(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && root.classList.contains("is-lost")) waitBack(); });
  $(".tour3d__again").addEventListener("click", () => location.reload());
  canvas.addEventListener("webglcontextrestored", () => { full = lite = ceil = quadsM = null; all.forEach((it) => { it.full = null; }); E = makeGL(canvas, coarse); resize(); boot(); });

  // ---------- Означување на мускулна група: салата се затемнува, а справите за неа светат во бојата на групата ----------
  const hl = { c: [1, 1, 1], a: 0, d: 0, to: 0, t: 0, set: new Set() }; // боја, светлина, затемнување
  const lin = (v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  function setHl(g) {
    hl.set.clear(); hl.c = rgb(g.c).map(lin); hl.a = 0;
    const v = [];
    for (const it of items) {
      if (!it.gs.has(g.id)) continue;
      hl.set.add(it); if (!it.lo) continue;
      // светла дамка на подот околу справата (не излегува од својата сала)
      const { lo: a, hi: b } = it, cx = (a[0] + b[0]) / 2, cz = (a[2] + b[2]) / 2, side = cx < XS && cz > DS;
      const x0 = Math.max(a[0] - .7, cz > DS && !side ? XS : 0), x1 = Math.min(b[0] + .7, side ? XS - .2 : W), z0 = Math.max(a[2] - .7, side ? DS + .2 : 0), z1 = Math.min(b[2] + .7, cx < XS && !side ? DS : D);
      const q = (x, z) => v.push(x, .03, z, x - cx, z - cz, (b[0] - a[0]) / 2, (b[2] - a[2]) / 2);
      q(x0, z0); q(x1, z1); q(x1, z0); q(x0, z0); q(x0, z1); q(x1, z1);
    }
    if (glowS) glowS.set(v);
  }
  // постепено палење и гасење (околу 0.35 s)
  function stepHl(now) {
    const st = reduce ? 1 : Math.min(Math.max(now - hl.t, 0), 50) / 350; hl.t = now;
    if (hl.a === hl.to && hl.d === hl.to) return false;
    for (const k of ["a", "d"]) hl[k] = hl.to ? Math.min(hl[k] + st, 1) : Math.max(hl[k] - st, 0);
    return true;
  }

  const camera = new PerspectiveCamera(45, 1, .05, 200);
  const controls = new OrbitControls(camera);
  controls.enableDamping = true; controls.dampingFactor = .09;
  controls.screenSpacePanning = false;

  // ---------- Поглед од горе ----------
  const top = { minD: 2.2, maxD: 66 };
  const TOP_FOV = 45, probe = new PerspectiveCamera(TOP_FOV, 1, .05, 200); // помошна камера за пресметки
  let w = 0, h = 0; // големина на сцената
  function setTopLimits() {
    controls.minDistance = top.minD; controls.maxDistance = top.maxD;
    controls.minPolarAngle = .12; controls.maxPolarAngle = 1.32;
    controls.enableZoom = true; controls.enablePan = true; controls.rotateSpeed = 1;
    controls.zoomSpeed = 1.1;
  }
  // додека само се гледа: истата слика како скелетот, во местото .tour3d__fit; се менува само зголемувањето (агол на камерата) и поместувањето
  const rectOf = (el) => { const a = stage.getBoundingClientRect(), b = el.getBoundingClientRect(); return [b.left - a.left, b.top - a.top, b.width, b.height]; };
  function idlePose() {
    const v = tall.matches ? IDLE.tall : IDLE.wide, [x0, y0, x1, y1] = frameOf(v), [fx, fy, fw, fh] = rectOf(fitEl), { t, c } = eyeOf(v), k = Math.min(fw / (x1 - x0), fh / (y1 - y0));
    return { t, c, fov: Math.atan(h / 2 / k) * 360 / PI, s: [fx + fw / 2 - w / 2 - (x0 + x1) / 2 * k, fy + fh / 2 - h / 2 + (y0 + y1) / 2 * k] };
  }
  // во живо: целата сала колку што може поголема, во делот од сцената што не го покрива описот на групата (компјутер)
  function liveArea() {
    if (infoEl.hidden || picked) return [0, 0, w, h];
    const [x, y, a, b] = rectOf(infoEl); return y + b > 0 && y < h && x + a < w * .6 ? [x + a, 0, w - x - a, h] : [0, 0, w, h];
  }
  function overviewPose() {
    const [fx, , fw, fh] = liveArea(), up = tall.matches, cam = probe, t = new Vector3(W / 2, 0, D / 2), q = new Vector3();
    // на телефон (исправен) се гледа од рецепцијата и долгата страна оди „во длабочина“
    const az = up ? -1.38 : .12, el = up ? .98 : .93, right = new Vector3(Math.cos(az), 0, -Math.sin(az)), near = new Vector3(Math.sin(az), 0, Math.cos(az));
    const pts = [[0, 0], [W + .5, 0], [W + .5, D], [0, D]].flatMap(([x, z]) => [new Vector3(x, 0, z), new Vector3(x, (x - W / 2) * near.x + (z - D / 2) * near.z < 0 ? H * .9 : .15, z)]);
    cam.fov = TOP_FOV; cam.aspect = fw / fh; cam.updateProjectionMatrix();
    const edges = (d) => { // обрисот на екранот: [лево, десно, долу, горе] од -1 до 1
      cam.position.setFromSphericalCoords(d, HP - el, az).add(t); cam.lookAt(t); cam.updateMatrixWorld();
      const b = [9, -9, 9, -9];
      for (const p of pts) { q.copy(p).project(cam); b[0] = Math.min(b[0], q.x); b[1] = Math.max(b[1], q.x); b[2] = Math.min(b[2], q.y); b[3] = Math.max(b[3], q.y); }
      return b;
    };
    for (let d = 14; d < 120; d += .5) {
      const k = d * Math.tan(TOP_FOV * PI / 360);
      for (let i = 0; i < 4; i++) { const b = edges(d); t.addScaledVector(right, (b[0] + b[1]) / 2 * k * cam.aspect).addScaledVector(near, -((b[2] + b[3]) / 2 + .04) * k / Math.sin(el)); }
      const b = edges(d); if (b[0] > -.97 && b[1] < .97 && b[2] > -.88 && b[3] < .8) break; // горе остануваат копчињата, долу упатството
    }
    return { t, c: cam.position.clone(), s: [fx + fw / 2 - w / 2, 0] };
  }
  const flyOver = (ms, fov) => { const o = overviewPose(); fly(o.t, o.c, ms, undefined, fov, o.s); };

  // ---------- Анимација на камерата ----------
  let tween = null;
  const walkFov = () => (stage.clientHeight > stage.clientWidth ? 72 : 60);
  // поместување на сликата во пиксели: избраната справа стои во слободниот дел покрај картичката
  let shift = [0, 0];
  function setShift(x, y) {
    shift = [x, y];
    if (Math.abs(x) + Math.abs(y) > .5) camera.setViewOffset(w, h, -x, -y, w, h); else camera.clearViewOffset();
  }
  const sph = (c, t) => new Spherical().setFromVector3(c.clone().sub(t));
  function fly(toT, toC, ms = 1100, done, toFov = mode === "top" ? TOP_FOV : camera.fov, toS = [0, 0]) {
    if (reduce) ms = 1;
    // меѓу два погледа од горе камерата кружи и се приближува (не оди право преку справите)
    const a = sph(camera.position, controls.target), b = sph(toC, toT), orb = mode === "top" && a.radius > 1 && b.radius > 1;
    tween = { ft: controls.target.clone(), fc: camera.position.clone(), tt: toT, tc: toC, ff: camera.fov, tf: toFov, fs: shift, ts: toS,
      orb, a, b, turn: ((b.theta - a.theta + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI, t0: performance.now(), ms, done };
    wake();
  }
  // во прошетката: позицијата и правецот на погледот се менуваат одделно (камерата никогаш не се превртува)
  function flyWalk(pos, dir, ms = 1000) {
    if (reduce) ms = 1;
    tween = { walk: true, fc: camera.position.clone(), tc: pos, fd: controls.target.clone().sub(camera.position).normalize(),
      td: dir.clone().normalize(), ff: camera.fov, tf: camera.fov, t0: performance.now(), ms };
    wake();
  }
  const tmpD = new Vector3();
  const ease = (k) => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

  // ---------- Режими и избор ----------
  let mode = "top", interactive = false;
  let selected = null; // зона (само во прошетката)
  let group = null;    // избрана мускулна група
  let picked = null;   // избрана справа
  let before = null;   // погледот пред зумирањето
  let opened = 0;      // кога се отворила картичката
  const chips = [], groupOf = (id) => GROUPS.find((g) => g.id === id) || null;
  const infoH = infoEl.querySelector("h3"), infoP = infoEl.querySelector("p"), listEl = infoEl.querySelector(".tour3d__list");
  const cardH = cardEl.querySelector("h3"), cardP = cardEl.querySelector("p"), bodyEl = cardEl.querySelector(".tour3d__body"), vidsEl = cardEl.querySelector(".tour3d__vids");
  function showInfo(name, text, color = "", list = []) {
    infoH.textContent = name; infoP.textContent = text; listEl.replaceChildren(...list);
    infoEl.style.setProperty("--c", color || "var(--accent)"); infoEl.hidden = false;
  }
  // групата свети само додека не е отворена справа
  function paint() {
    const lit = !!group && !picked && mode === "top";
    hl.to = lit ? 1 : 0;
    root.classList.toggle("is-lit", lit); root.classList.toggle("is-picked", !!picked);
    chips.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.group === group)));
    wake();
  }
  function closeCard() { picked = before = null; cardEl.hidden = true; mark.style.visibility = "hidden"; }
  // по избор сцената (и картичката долу во неа) да е на екранот
  function showStage() {
    const r = stage.getBoundingClientRect();
    if (r.top < -r.height * .2 || r.bottom > innerHeight + (picked ? 4 : r.height * .2)) stage.scrollIntoView({ block: "nearest" }); // мазно е според css
  }
  // мускулна група: светат сите справи за неа; повторен допир ја исклучува
  function selectGroup(id) {
    const g = id === group && !picked ? null : groupOf(id);
    closeCard();
    if (g && g.id !== group) setHl(g);
    group = g && g.id;
    if (!interactive) setInteractive(true);
    showGroup(); paint();
    if (mode !== "top") setMode("top"); else flyOver(1000);
    if (g) showStage();
  }
  function showGroup() {
    const g = groupOf(group);
    if (!g) { infoEl.hidden = true; return; }
    const by = new Map(), n = hl.set.size;
    for (const it of hl.set) by.set(it.k, [...(by.get(it.k) || []), it]);
    // прво машините само за оваа група, па сајлите, клупите, шипките и дамбелите
    const kinds = [...by.values()].sort((a, b) => a[0].gs.size - b[0].gs.size);
    showInfo(g.name, g.t, g.c, kinds.map((a) => {
      const b = mk("button", "", a[0].n + (a.length > 1 ? " ×" + a.length : "")); b.type = "button";
      b.addEventListener("click", () => { pickItem(a[(a.indexOf(picked) + 1) % a.length]); }); // повторен допир: следната иста справа
      return b;
    }));
    infoH.append(mk("small", "", n + ((english ? n === 1 : n % 10 === 1 && n % 100 !== 11) ? tr(" справа") : tr(" справи"))));
  }
  // справа: означувањето се гасне, камерата се приближува, а картичката кажува што е и како се вежба на неа
  function pickItem(it) {
    if (!loaded) return;
    if (!interactive) setInteractive(true);
    if (!before) before = tween && !tween.walk ? { t: tween.tt.clone(), c: tween.tc.clone(), s: tween.ts } : { t: controls.target.clone(), c: camera.position.clone(), s: shift };
    picked = it;
    showCard(it); paint(); showStage();
    const p = itemPose(it); fly(p.t, p.c, 1100, undefined, TOP_FOV, p.s);
  }
  function unpick(goBack) {
    const b = before;
    closeCard(); paint();
    if (goBack && b) fly(b.t, b.c, 1000, undefined, TOP_FOV, b.s);
  }
  const PLAY = '<svg viewBox="0 0 30 21" aria-hidden="true"><rect width="30" height="21" rx="6" fill="#f03"/><path d="M12 5.8v9.4l8-4.7z" fill="#fff"/></svg>';
  function showCard(it) {
    if (cardEl.hidden) opened = performance.now();
    const ex = EXERCISES[it.k] || [], g = groupOf(group), mine = g ? ex.filter((e) => e.g.includes(g.id)) : [], rest = ex.filter((e) => !mine.includes(e));
    const row = (e) => {
      const a = mk("a", "vid"), n = mk("span", "vid__n", e.n), s = mk("small");
      a.href = videoUrl(e.id); a.target = "_blank"; a.rel = "noopener"; a.innerHTML = PLAY;
      for (const q of e.g.map(groupOf)) { const t = mk("i", "", q.name); t.style.setProperty("--c", q.c); s.append(t); }
      if (e.g.length) n.append(s);
      const go = mk("span", "vid__go", "YouTube"), up = mk("span", "", " ↗\uFE0E"); up.setAttribute("aria-hidden", "true");
      go.append(up, mk("span", "vh", tr(" видео, нова страница"))); a.append(n, go);
      return a;
    };
    cardEl.style.setProperty("--c", g ? g.c : "var(--accent)");
    cardH.textContent = it.n; cardP.textContent = it.t;
    vidsEl.replaceChildren(...(ex.length ? [mk("p", "vid__h", tr("Како се изведува"))] : []), ...mine.map(row),
      ...(mine.length && rest.length ? [mk("p", "vid__h", tr("Други вежби тука"))] : []), ...rest.map(row));
    cardEl.hidden = false; bodyEl.scrollTop = 0;
    cardEl.classList.toggle("is-long", bodyEl.scrollHeight > bodyEl.clientHeight + 4); // има уште подолу
  }

  // ---------- Зрак и справи: допир и проверка што заклонува (по лесната мрежа) ----------
  // најблиската справа од листата на зракот; со lim: дали има која било поблиску од lim метри
  function castAt(o, d, list, lim = 0) {
    let best = null, bd = lim || Infinity;
    for (const it of list) {
      const { lo, hi } = it; let a = 0, b = bd; // брзо: рамката на справата
      for (let i = 0; i < 3 && a <= b; i++) { const O = o.getComponent(i), q = 1 / (d.getComponent(i) || 1e-12), u = (lo[i] - O) * q, v = (hi[i] - O) * q; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }
      if (a > b) continue;
      const c = Math.cos(it.r), s = Math.sin(it.r), px = o.x - it.x, pz = o.z - it.z, ox = px * c - pz * s, oy = o.y, oz = px * s + pz * c, dx = d.x * c - d.z * s, dy = d.y, dz = d.x * s + d.z * c;
      for (const k of KEYS) {
        const { P, I } = it.pr[k];
        for (let i = 0; i < I.length; i += 3) { // пресек со триаголник, од двете страни
          const A = I[i] * 3, B = I[i + 1] * 3, C = I[i + 2] * 3, x = P[A], y = P[A + 1], z = P[A + 2], e1 = P[B] - x, e2 = P[B + 1] - y, e3 = P[B + 2] - z, f1 = P[C] - x, f2 = P[C + 1] - y, f3 = P[C + 2] - z;
          const h1 = dy * f3 - dz * f2, h2 = dz * f1 - dx * f3, h3 = dx * f2 - dy * f1, det = e1 * h1 + e2 * h2 + e3 * h3; if (det < 1e-12 && det > -1e-12) continue;
          const q = 1 / det, s1 = ox - x, s2 = oy - y, s3 = oz - z, u = (s1 * h1 + s2 * h2 + s3 * h3) * q; if (u < 0 || u > 1) continue;
          const r1 = s2 * e3 - s3 * e2, r2 = s3 * e1 - s1 * e3, r3 = s1 * e2 - s2 * e1, v = (dx * r1 + dy * r2 + dz * r3) * q; if (v < 0 || u + v > 1) continue;
          const t = (f1 * r1 + f2 * r2 + f3 * r3) * q; if (t > 1e-4 && t < bd) { bd = t; best = it; if (lim) return it; }
        }
      }
    }
    return best;
  }
  const ndcAt = (cx, cy) => { const r = canvas.getBoundingClientRect(); return [((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1]; };
  function rayAt(cx, cy) { const [x, y] = ndcAt(cx, cy); camera.updateMatrixWorld(); return { o: camera.position, d: new Vector3(x, y, .5).unproject(camera).sub(camera.position).normalize() }; }
  function floorAt(cx, cy) { const { o, d } = rayAt(cx, cy); return d.y < -1e-4 ? o.clone().addScaledVector(d, -o.y / d.y) : null; }
  // која справа е под прстот: зраци во мал круг, средните вредат најмногу (и тенка справа покрај голема може да се погоди)
  const itemAt = (cx, cy, rad) => {
    const score = new Map(), lit = hl.to ? [...hl.set] : null, c = new Vector3(), s = new Vector3();
    let near = null, nd = Infinity, list = items;
    const add = (it, v) => { if (it) score.set(it, (score.get(it) || 0) + v); };
    const cast = (a, R, from) => { const { o, d } = rayAt(cx + Math.cos(a) * R, cy + Math.sin(a) * R); return castAt(o, d, from); };
    const ring = (R, turn, from, v) => { for (let q = 0; q < 8; q++) add(cast((q + turn) * PI / 4, R, from), v); };
    const m = rayAt(cx, cy), pl = [];
    for (const it of items) { // ако не погоди ниеден дел: најблиската рамка
      c.set((it.lo[0] + it.hi[0]) / 2, (it.lo[1] + it.hi[1]) / 2, (it.lo[2] + it.hi[2]) / 2); s.set(it.hi[0] - it.lo[0], it.hi[1] - it.lo[1], it.hi[2] - it.lo[2]);
      let a = 0, b = Infinity; for (let i = 0; i < 3; i++) { const O = m.o.getComponent(i), q = 1 / (m.d.getComponent(i) || 1e-12), u = (it.lo[i] - O) * q, v = (it.hi[i] - O) * q; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }
      if (a > b) continue; pl.push(it);
      const q = c.clone().sub(m.o), k = q.dot(m.d), dist = Math.sqrt(Math.max(0, q.lengthSq() - k * k)) / s.length(); if (dist < nd) { nd = dist; near = it; }
    }
    add(castAt(m.o, m.d, items), 3); ring(rad / 5, .5, items, 1); ring(rad / 2, 0, items, 1); // густо околу средината: и тенка цевка се погодува
    // додека свети група: ако под прстот има означена справа, другите не се бројат
    if (lit && lit.some((it) => score.has(it))) { list = lit; for (const it of [...score.keys()]) if (!hl.set.has(it)) score.delete(it); }
    ring(rad, .5, list, .4);
    if (lit) ring(rad * 2, 0, lit, .5); // доволно е и малку покрај неа
    let best = near, ts = 0;
    for (const [it, v] of score) if (v > ts) { ts = v; best = it; }
    return best;
  };

  // ---------- Тркалце на глувчето: зум кон местото под покажувачот ----------
  // камерата и целта се приближуваат кон точката под покажувачот, па таа останува на истото место во сликата
  const zoom = { left: 0, x: 0, y: 0, lift: 0, t: 0, home: null };
  // на целата сцена (и врз натписите), освен врз картичката и списокот што сами се лизгаат
  stage.addEventListener("wheel", (e) => {
    if (!interactive || mode !== "top" || cardEl.contains(e.target) || infoEl.contains(e.target)) return; // додека само се гледа, тркалцето ја движи страницата
    e.preventDefault(); e.stopImmediatePropagation(); // зумот на OrbitControls оди кон средината
    if (!loaded || hold) return;
    const step = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 300 : 1) * (e.ctrlKey ? 6 : 1) * .0016;
    if (step * zoom.left < 0) zoom.left = 0; // сменета насока: веднаш
    if (!zoom.left) { zoom.t = performance.now(); if (step > 0) { const { t, c } = overviewPose(); zoom.home = { x: t.x, z: t.z, r: c.distanceTo(t) }; } }
    zoom.left = Math.min(Math.max(zoom.left + step, -1.4), 1.4);
    zoom.x = e.clientX; zoom.y = e.clientY;
    const m = rayAt(zoom.x, zoom.y), it = castAt(m.o, m.d, items);
    zoom.lift = it ? Math.min((it.lo[1] + it.hi[1]) / 2, 1.2) : 0; // над справа: кон нејзината средина, инаку кон подот
    wake();
  }, { passive: false, capture: true });
  const inHall = (v) => { v.x = Math.min(Math.max(v.x, 0), W); v.z = Math.min(Math.max(v.z, 0), D); return v; };
  function stepZoom(now) {
    if (!zoom.left) return false;
    let k = zoom.left * (reduce ? 1 : 1 - Math.exp(-Math.min(Math.max(now - zoom.t, 0), 50) / 85)); zoom.t = now;
    if (Math.abs(zoom.left - k) < .002) k = zoom.left;
    zoom.left -= k;
    const T = controls.target, r = camera.position.distanceTo(T), s = Math.min(Math.max(r * Math.exp(k), top.minD), top.maxD) / r;
    if (Math.abs(s - 1) < 1e-6) { if (Math.abs(k) > 1e-4) zoom.left = 0; return true; }
    const { o, d } = rayAt(zoom.x, zoom.y), y = s < 1 ? zoom.lift : T.y;
    const P = d.y < -.02 && o.y > y + .05 ? inHall(o.clone().addScaledVector(d, (y - o.y) / d.y)) : T.clone();
    camera.position.sub(P).multiplyScalar(s).add(P);
    const t = T.clone().sub(P).multiplyScalar(s).add(P), q = inHall(t.clone());
    if (s > 1 && zoom.home) { // при оддалечување салата полека се враќа во средината
      const f = 1 - Math.min(r * s / zoom.home.r, 1) ** 2, { x, z } = zoom.home;
      q.x = Math.min(Math.max(q.x, x - x * f), x + (W - x) * f); q.z = Math.min(Math.max(q.z, z - z * f), z + (D - z) * f);
    }
    camera.position.add(q).sub(t); T.copy(q);
    return true;
  }

  // ---------- Поглед на избрана справа ----------
  // слободен дел од сцената во пиксели [x, y, ширина, висина]: покрај картичката и копчињата горе
  function freeArea() {
    const l = cardEl.offsetLeft, t = cardEl.offsetTop, cw = cardEl.offsetWidth;
    if (cardEl.hidden) return [0, 40, w, h - 52];
    return cw > w * .6 ? [0, 30, w, t - 36] : [l + cw, 60, w - l - cw, h - 80];
  }
  // агли според предната страна на справата: [настрана, над подот, казна]; се зема првиот од кој справата добро се гледа
  const VIEWS = [[.6, .42, 0], [-.6, .42, .04], [.95, .42, .08], [-.95, .42, .12], [.3, .42, .14], [-.3, .42, .16], [.6, .66, .2], [-.6, .66, .24], [.95, .66, .28], [-.95, .66, .32],
    [1.4, .42, .36], [-1.4, .42, .4], [.6, .95, .45], [-.6, .95, .5], [2.2, .66, .55], [-2.2, .66, .6], [2.8, .95, .7]];
  // точки по справата: со нив се проверува колку ја заклонуваат другите справи
  function dotsOf(it, n = 14) {
    const see = KINDS[it.k].see; // каде мора да се гледа [x, z]: кај соблекувалните двете врати, кај компактниот кросовер теговите и средината
    if (see) return see.flatMap(([x, z]) => [-.3, 0, .3].flatMap((e) => [.3, 1.1, 1.8].map((y) => new Vector3((x + e) * Math.cos(it.r) + z * Math.sin(it.r) + it.x, y, z * Math.cos(it.r) - (x + e) * Math.sin(it.r) + it.z))));
    const out = [], c = Math.cos(it.r), s = Math.sin(it.r), tot = KEYS.reduce((q, k) => q + it.pr[k].I.length / 3, 0), st = Math.max(1, tot / n);
    let from = 0, next = st / 2;
    for (const k of KEYS) { const { P, I } = it.pr[k], m = I.length / 3; for (; next < from + m; next += st) { const a = I[Math.floor(next - from) * 3] * 3; out.push(new Vector3(P[a] * c + P[a + 2] * s + it.x, P[a + 1], P[a + 2] * c - P[a] * s + it.z)); } from += m; }
    return out;
  }
  const GRID = [-.38, -.13, .13, .38].flatMap((x) => [-.36, 0, .36].map((y) => [x, y])); // зраци низ слободниот дел: што стои пред справата
  const inSolid = (o, d, lim, S) => o.z > 0 && S.some((b) => { let a = 0, e = lim; for (let i = 0; i < 3 && a <= e; i++) { const O = o.getComponent(i), q = 1 / (d.getComponent(i) || 1e-12), u = (b[i] - O) * q, v = (b[i + 3] - O) * q; a = Math.max(a, Math.min(u, v)); e = Math.min(e, Math.max(u, v)); } return a <= e; });
  function itemPose(it) {
    const [fx, fy, fw, fh] = freeArea(), { lo: a, hi: b } = it.at, c = new Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), diag = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), pts = [];
    for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) pts.push(new Vector3(x, y, z));
    const S = solid(), dots = dotsOf(it), others = all.filter((q) => q !== it), p = new Vector3(), dir = new Vector3(), eye = probe.position, d2 = new Vector3();
    const side = Math.sin(Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z) - it.r) < 0 ? -1 : 1; // прво страната од која веќе се гледа
    let best = null;
    probe.aspect = w / h; probe.updateProjectionMatrix();
    for (const [da, el, cost] of VIEWS) {
      if (best && best.sc <= cost) break;
      const an = it.r + da * side;
      dir.set(Math.sin(an) * Math.cos(el), Math.sin(el), Math.cos(an) * Math.cos(el));
      let d = Math.max(2.4, diag / 2 + .6), x0, x1, y0, y1;
      for (; d < 40; d *= 1.04) { // најблиску од каде што цела собира
        eye.copy(c).addScaledVector(dir, d); probe.lookAt(c); probe.updateMatrixWorld();
        x0 = y0 = 1e9; x1 = y1 = -1e9;
        for (const q of pts) { p.copy(q).project(probe); const X = (p.x + 1) / 2 * w, Y = (1 - p.y) / 2 * h; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
        if (x1 - x0 < fw * .9 && y1 - y0 < fh * .94) break;
      }
      const blocked = (q, k, off) => { const L = eye.distanceTo(q) * k - off; d2.copy(q).sub(eye).normalize(); return inSolid(eye, d2, L, S) || castAt(eye, d2, others, L); };
      const hid = dots.filter((q) => blocked(q, 1, .06)).length / dots.length;
      // колку од сликата го зафаќа нешто сосема напред (столб, ѕид, друга справа)
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, near = GRID.filter(([u, v]) => { p.set((mx + u * fw) / w * 2 - 1, 1 - (my + v * fh) / h * 2, .5).unproject(probe).sub(eye).setLength(d).add(eye); return blocked(p, .55, 0); }).length / GRID.length;
      // подобро камерата да остане во истата сала (ѕидот меѓу неа и справата се спушта, ама се гледа празно)
      const far = eye.x < EDGE || eye.x > W - EDGE || eye.z < EDGE || eye.z > D - EDGE, wall = (eye.x < XS && eye.z > DS) !== (c.x < XS && c.z > DS), sc = cost + hid * 2 + near * .7 + (far ? .42 : wall ? .3 : 0);
      if (!best || sc < best.sc) best = { sc, hid, near, da: da * side, el, t: c.clone(), c: eye.clone(), s: [fx + fw / 2 - mx, fy + fh / 2 - my] };
    }
    lastPose = best;
    return best;
  }
  let lastPose = null; // за проверка

  // зона во прошетката
  function selectZone(id, moveCam = true) {
    const z = ZONES.find((q) => q.id === id);
    if (!z) return;
    selected = id; showInfo(z.name, z.text);
    if (moveCam && mode === "walk") { const [x, zz, lx, lz] = z.walk, pos = new Vector3(x, EYE, zz); flyWalk(pos, new Vector3(lx, 1.2, lz).sub(pos)); }
    wake();
  }
  // таванот се гради дури кога ќе се влезе во салата
  async function needCeiling() {
    if (ceil || !loaded) return;
    const mesh = new Mesh(), part = mesh.add(buildCeiling()), g = E.upload(mesh); ceil = { g, part, on: false };
    await light([g], false); if (ceil) ceil.on = true; wake();
  }
  function setMode(next) {
    if (next === mode) {
      // „Цела сала“: од справа враќа на целата сала (групата пак свети), а повторно ја исклучува и групата
      if (mode === "top") {
        if (!picked) group = null;
        closeCard(); showGroup(); paint();
        if (!interactive) setInteractive(true);
        flyOver(1000);
      }
      return;
    }
    mode = next;
    closeCard(); paint();
    root.dataset.mode = mode;
    root.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
    if (!interactive) setInteractive(true);
    if (mode === "walk") {
      needCeiling();
      const z = ZONES.find((q) => q.id === (selected || "rec"));
      const [x, zz, lx, lz] = z.walk;
      const pos = new Vector3(x, EYE, zz);
      const look = new Vector3(lx, 1.2, lz).sub(pos).normalize();
      fly(pos.clone().add(look.multiplyScalar(.01)), pos, 1300, () => {
        controls.minDistance = .005; controls.maxDistance = .02; // не точно иста бројка: грешка на заокружување би „мрдала“ секоја рамка
        controls.minPolarAngle = .7; controls.maxPolarAngle = 2.3;
        controls.enableZoom = false; controls.enablePan = false; controls.rotateSpeed = -.38;
      }, walkFov());
      selectZone(z.id, false);
    } else {
      selected = null; showGroup();
      setTopLimits();
      flyOver(1300, TOP_FOV);
    }
  }

  // ---------- Допир: на страницата не „краде“ скрол, додека не се вклучи ----------
  function setInteractive(on) {
    interactive = on;
    root.classList.toggle("is-live", on);
    if (on) { if (!controls.domElement) controls.connect(canvas); sway = false; }
    else {
      if (controls.domElement) { controls.disconnect(); controls.domElement = null; }
      canvas.style.touchAction = "pan-y";
      group = null; closeCard(); showGroup(); paint();
      if (mode === "top") { const o = idlePose(); fly(o.t, o.c, 900, startSway, o.fov, o.s); }
    }
    wake();
  }
  const goLive = () => { setInteractive(true); flyOver(900, TOP_FOV); };
  $(".tour3d__start").addEventListener("click", () => { goLive(); $(".tour3d__done").focus({ preventScroll: true }); });
  $(".tour3d__done").addEventListener("click", () => {
    if (mode === "walk") setMode("top");
    setInteractive(false); $(".tour3d__start").focus({ preventScroll: true });
  });
  root.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
  cardEl.querySelector(".tour3d__close").addEventListener("click", () => unpick(true));
  // двоен допир на справа: вториот паѓа врз штотуку отворената картичка и не смее да отвори видео
  cardEl.addEventListener("click", (e) => { if (performance.now() - opened < 400) { e.preventDefault(); e.stopPropagation(); } }, true);
  addEventListener("keydown", (e) => { if (e.key !== "Escape" || !interactive) return; if (picked) unpick(true); else if (group) selectGroup(group); });

  // кратко допирање: од горе избира справа, во прошетката оди до допрената точка на подот
  // се чека „click“, а не само кревање на прстот: картичката се отвора под прстот, па истиот допир би го отворил линкот во неа
  let down = null;
  canvas.addEventListener("pointerdown", (e) => { down = e.isPrimary ? { x: e.clientX, y: e.clientY, t: performance.now(), mouse: e.pointerType === "mouse" } : null; });
  canvas.addEventListener("click", (e) => {
    if (!down || !loaded || hold) return;
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || performance.now() - down.t > 450) return;
    if (!interactive) { goLive(); return; } // додека само се гледа справите се ситни: првиот допир ја зголемува салата
    if (mode === "top") {
      const best = itemAt(e.clientX, e.clientY, down.mouse ? 6 : 9);
      if (best) pickItem(best); else if (picked) unpick(false);
      return;
    }
    const f = floorAt(e.clientX, e.clientY);
    if (!f) return;
    f.x = Math.min(Math.max(f.x, .6), W - .6); f.z = Math.min(Math.max(f.z, .6), D - .6);
    flyWalk(new Vector3(f.x, EYE, f.z), controls.target.clone().sub(camera.position), 700);
    const z = ZONES.find((q) => q.r.some(([x0, z0, x1, z1]) => f.x >= x0 && f.x <= x1 && f.z >= z0 && f.z <= z1));
    if (z && z.id !== selected) selectZone(z.id, false);
  });

  // ---------- Ознака за влезот и копчиња за мускулните групи ----------
  const pins = [], recIt = items.find((it) => it.k === "rec");
  if (recIt) {
    const el = mk("button", "pin", tr("Влез · Рецепција")); el.type = "button";
    el.addEventListener("click", () => pickItem(recIt));
    pinsEl.append(el); pins.push({ el, p: new Vector3(1.55, 1.7, 7.25) });
  }
  const mark = mk("span", "tour3d__mark"); // стрелка над избраната справа
  mark.style.visibility = "hidden"; pinsEl.append(mark);
  for (const g of GROUPS) { // копчињата се веќе во страницата; тука ја добиваат бојата и работата
    const b = chipsEl.querySelector(`[data-group="${g.id}"]`); if (!b) continue;
    b.style.setProperty("--c", g.c); b.addEventListener("click", () => selectGroup(g.id)); chips.push(b);
  }
  const v = new Vector3();
  function placePins(w, h) {
    const put = (el, on) => {
      v.project(camera);
      const show = on && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      el.style.visibility = show ? "visible" : "hidden";
      if (show) el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -100%)`;
    };
    for (const { el, p } of pins) { v.copy(p); put(el, loaded && interactive && !intro && !picked && mode === "top"); }
    if (picked) { const { lo, hi } = picked.at; v.set((lo[0] + hi[0]) / 2, hi[1] + .1, (lo[2] + hi[2]) / 2); put(mark, mode === "top"); }
  }

  // ---------- Влез: салата „паѓа“ на своето место ----------
  let intro = reduce ? null : { t0: 0, drop: true };
  // лесно нишање лево-десно додека макетата само се гледа (не врти во круг)
  let sway = false, swayBase = null, swayT0 = 0, lastSway = 0;
  const startSway = () => { swayBase = camera.position.clone(); swayT0 = 0; sway = !reduce; };
  // ако телефонот е преслаб, помала резолуција (се мери за време на влезот)
  const introDt = [], MAXPX = 3.6e6; // на голем екран со густи пиксели: најмногу толку точки
  let lastNow = 0, lowered = false, dense = Math.min(devicePixelRatio || 1, 3), dpr = dense;

  // ---------- Ѕидови: оној меѓу камерата и салата се спушта до подот, како куќа за кукли ----------
  const wallV = { N: 1, S: 1, E: 1, Wl: 1, A: 1, St: 1 }, LOW = .045, EDGE = .3; let wallT = 0;
  function stepWalls(now) {
    const c = camera.position, t = picked ? { x: (picked.at.lo[0] + picked.at.hi[0]) / 2, z: (picked.at.lo[2] + picked.at.hi[2]) / 2 } : null, dt = reduce || !wallT ? 1 : Math.min(now - wallT, 50) / 240; let go = false; wallT = now;
    for (const [k, [nx, nz, wx, wz]] of Object.entries(wallsDef())) {
      let show = mode === "walk" || (c.x - wx) * nx + (c.z - wz) * nz < -EDGE;
      if (mode !== "walk" && t) { // избрана справа: внатрешниот ѕид се спушта само ако е меѓу неа и камерата
        if (k === "A") show = (c.z > DS) === (t.z > DS);
        if (k === "St") show = Math.max(c.z, t.z) < DS ? c.x > XS : (c.x > XS) === (t.x > XS);
      }
      const q = show ? 1 : 0, o = wallV[k]; if (o === q) continue;
      wallV[k] = q > o ? Math.min(q, o + dt) : Math.max(q, o - dt); go = true;
    }
    return go;
  }
  const wallS = (g) => (g in wallV ? LOW + (1 - LOW) * ease(wallV[g]) : 1);

  // ---------- Големина и цртање ----------
  let visible = false, raf = 0, idleFrames = 0;
  const busy = () => !!tween || !!intro || interactive && idleFrames === 0;
  function resize() {
    const w0 = w, h0 = h;
    w = stage.clientWidth; h = stage.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(dense, Math.sqrt(MAXPX / (w * h)));
    E.resize(Math.round(w * dpr), Math.round(h * dpr));
    camera.aspect = w / h; setShift(...shift); // ја обновува и проекцијата
    if (picked && (w !== w0 || h !== h0)) { showCard(picked); const p = itemPose(picked); fly(p.t, p.c, 300, undefined, TOP_FOV, p.s); }
    else if (interactive && mode === "top" && Math.max(Math.abs(w / w0 - 1), Math.abs(h / h0 - 1)) > .15) flyOver(300, TOP_FOV); // завртен телефон
    else if (!interactive) placeIdle();
    wake();
  }
  // мирниот поглед се намешта без лет: при прво отворање, друга големина или кога фонтот ќе ја смени висината на текстот
  function placeIdle() {
    if (interactive || mode !== "top" || !w) return;
    const o = idlePose(); tween = null; camera.fov = o.fov; controls.target.copy(o.t);
    if (!sway || !swayBase) camera.position.copy(o.c); swayBase = o.c.clone();
    camera.lookAt(o.t); setShift(...o.s);
  }
  new ResizeObserver(resize).observe(stage);
  new ResizeObserver(() => { placeIdle(); wake(); }).observe(fitEl);

  const VP = new Matrix4(), PV = new Matrix4(), IPV = new Matrix4(), eye = new Vector3(), tq = new Quaternion(), one = new Vector3(1, 1, 1), tp = new Vector3();
  // листа за цртање: справи и ѕидови во видното поле; целосна верзија само каде што се гледа разликата
  function listFor(pl, e, near) {
    const out = [];
    for (const it of all) {
      if (!it.lite || it.off || !seen(pl, it.lo, it.hi)) continue;
      const dx = Math.max(it.lo[0] - e.x, e.x - it.hi[0], 0), dy = Math.max(it.lo[1] - e.y, e.y - it.hi[1], 0), dz = Math.max(it.lo[2] - e.z, e.z - it.hi[2], 0), f = near && it.full && Math.hypot(dx, dy, dz) < near, p = f ? it.full : it.lite;
      out.push({ g: f ? full.g : lite.g, rg: p.rg, lit: hl.a > 0 && hl.set.has(it) });
    }
    for (const p of room.parts) if (seen(pl, p.part.lo, p.part.hi)) out.push({ g: lite.g, rg: p.part.rg, sy: wallS(p.g), floor: p.floor });
    if (ceil && ceil.on && mode === "walk") out.push({ g: ceil.g, rg: ceil.part.rg });
    return out;
  }
  // огледала што се гледаат: сцената се црта и од другата страна (само во видливиот правоаголник)
  function mirrorsFor(VP, e) {
    const by = new Map(); for (const q of room.mirrors) by.set(q.k, [...(by.get(q.k) || []), q]);
    const out = [], p = [0, 0, 0, 0], m = VP.elements;
    for (const [k, L] of by) {
      if (wallS(L[0].g) < .98) continue;
      const n = L[0].n, d = -(n[0] * L[0].o[0] + n[2] * L[0].o[2]); if (n[0] * e.x + n[2] * e.z + d < .05) continue;
      let x0 = 1, y0 = 1, x1 = 0, y1 = 0, hit = false;
      for (const q of L) {
        const c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => { const x = q.o[0] + q.u[0] * a, y = q.o[1] + q.v[1] * b, z = q.o[2] + q.u[2] * a; return [0, 1, 2, 3].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i]); });
        // делот пред камерата (раб по раб се отсекува на w = 0.05)
        for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], pt = (s) => { const X = (s[0] / s[3] + 1) / 2, Y = (s[1] / s[3] + 1) / 2; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); hit = true; }; if (a[3] > .05) pt(a); if ((a[3] > .05) !== (b[3] > .05)) { const t = (.05 - a[3]) / (b[3] - a[3]); pt(a.map((v, j) => v + (b[j] - v) * t)); } }
      }
      x0 = Math.max(x0, 0); y0 = Math.max(y0, 0); x1 = Math.min(x1, 1); y1 = Math.min(y1, 1);
      if (!hit || x1 - x0 < .01 || y1 - y0 < .01) continue;
      out.push({ k, n, d, area: (x1 - x0) * (y1 - y0), sc: [x0, y0, x1, y1] });
    }
    const box = [-.3, 0, -.3, W + .6, H, D + .3];
    return out.sort((a, b) => b.area - a.area).slice(0, lowered ? 0 : coarse ? 1 : 2).map((q) => {
      const { M: V, S } = mirrorVP(VP, q.n, q.d, box), e2 = e.clone().applyMatrix4(S);
      return { k: q.k, sc: q.sc, VP: V.elements, eye: e2.toArray(), list: listFor(planes(V.elements), e2, 0) };
    });
  }
  function draw() {
    // рамнините на камерата тесно околу салата: точна длабочина и од далеку
    const p = camera.position, dx = Math.max(-1 - p.x, p.x - W - 1, 0), dy = Math.max(p.y - H, 0), dz = Math.max(-1 - p.z, p.z - D - 1, 0), nd = Math.hypot(dx, dy, dz);
    camera.near = intro ? 5 : Math.max(.05, nd * .9 - .2); camera.far = nd + 52 + (intro ? 20 : 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); eye.copy(p);
    if (pivot.y || pivot.r) { PV.compose(tp.set(W / 2, pivot.y, D / 2), tq.setFromAxisAngle(UP, pivot.r), one).multiply(IPV.makeTranslation(-W / 2, 0, -D / 2)); VP.multiply(PV); eye.applyMatrix4(IPV.copy(PV).invert()); }
    const near = h * dpr / 2 / Math.tan(camera.fov * PI / 360) / 95; // под 95 пиксели на метар лесната верзија изгледа исто
    const rgb = hl.c.map((v) => (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)); if (glowS) glowS.c = [...rgb, hl.a];
    E.frame({ aura: mode === "top" ? auraOf(rgb) : null, VP: VP.elements, eye: eye.toArray(), bg: BG, dim: hl.d, hl: [...hl.c, hl.a], sky: [H, 0, 0, 0], list: listFor(planes(VP.elements), eye, full ? near : 0), refl: intro && intro.drop ? [] : mirrorsFor(VP, eye), rs: coarse ? .55 : .7,
      mirrors: quadsM, glass: quadsG, wall: (g) => (wallS(g) > .98 ? 1 : 0), glow: hl.a > 0 ? glowS : null });
  }

  // мек зелен сјај зад салата, а додека свети група во нејзината боја; кога камерата е блиску до справа го нема
  const GREEN = [.2, .95, .34], au = new Vector3();
  function auraOf(rgb) {
    const p = camera.position, far = Math.min(Math.max((p.distanceTo(controls.target) - 13) / 15, 0), 1); if (!far) return null;
    au.set(W / 2, 0, D / 2).applyMatrix4(VP); const x = au.x / 2 + .5, y = au.y / 2 + .5, ry = Math.max(Math.min(y, 1 - y), .2);
    const r = W / 2 / p.distanceTo(controls.target) / Math.tan(camera.fov * PI / 360) / 2 * 1.45; // ширината на салата на екранот, во висини на сцената
    return { x, y, rx: r / camera.aspect, ry: Math.min(ry, r), c: [...GREEN.map((v, i) => v + (rgb[i] - v) * hl.a), .42 * far] };
  }

  // рамката сама мери дали камерата навистина мрдна (не се потпира на „change“ од контролите)
  let inFrame = false, lastFov = 0;
  const lastPos = new Vector3(), lastQ = new Quaternion(), pivot = { y: 0, r: 0 };
  function frame(now) {
    raf = 0; if (!loaded || hold) return;
    inFrame = true;
    let moving = false;
    if (intro) {
      if (!intro.t0) intro.t0 = now;
      if (lastNow) introDt.push(now - lastNow);
      const k = Math.min((now - intro.t0) / 1400, 1);
      if (intro.drop) { pivot.y = (1 - ease(k)) * 9; pivot.r = (1 - ease(k)) * -.5; }
      if (k >= 1) {
        intro = null; pivot.y = pivot.r = 0;
        const dt = introDt.slice(3).sort((a, b) => a - b), med = dt[dt.length >> 1] || 0;
        if (med > 45 && dpr > 1.5) { lowered = true; dense = 1.5; resize(); }
      }
      moving = true;
    }
    lastNow = now;
    if (tween) { zoom.left = 0;
      const k = Math.min(Math.max(now - tween.t0, 0) / tween.ms, 1), e = ease(k);
      if (!tween.orb) camera.position.lerpVectors(tween.fc, tween.tc, e);
      if (tween.orb) {
        const { a, b } = tween, r = a.radius * Math.pow(b.radius / a.radius, e), dr = b.radius - a.radius;
        controls.target.lerpVectors(tween.ft, tween.tt, Math.abs(dr) > .5 ? (r - a.radius) / dr : e); // целта „стигнува“ колку што се приближува камерата: справата не бега од кадарот
        camera.position.setFromSphericalCoords(r, a.phi + (b.phi - a.phi) * e, a.theta + tween.turn * e).add(controls.target);
      } else if (tween.walk) {
        tmpD.lerpVectors(tween.fd, tween.td, e);
        if (tmpD.lengthSq() < 1e-6) tmpD.copy(tween.td);
        controls.target.copy(camera.position).addScaledVector(tmpD.normalize(), .01);
      } else controls.target.lerpVectors(tween.ft, tween.tt, e);
      if (tween.ff !== tween.tf) { camera.fov = tween.ff + (tween.tf - tween.ff) * e; camera.updateProjectionMatrix(); }
      if (tween.fs && (tween.fs[0] !== tween.ts[0] || tween.fs[1] !== tween.ts[1])) setShift(tween.fs[0] + (tween.ts[0] - tween.fs[0]) * e, tween.fs[1] + (tween.ts[1] - tween.fs[1]) * e);
      camera.lookAt(controls.target);
      if (k >= 1) { const d = tween.done; tween = null; d && d(); controls.update(); }
      moving = true;
    } else { if (stepZoom(now)) moving = true; controls.update(); }
    if (mode === "top") {
      // не дозволувај камерата да „избега“ од салата
      controls.target.x = Math.min(Math.max(controls.target.x, 0), W);
      controls.target.z = Math.min(Math.max(controls.target.z, 0), D);
      controls.target.y = Math.min(Math.max(controls.target.y, 0), 1.6);
    }
    if (stepHl(now)) moving = true;
    if (sway && swayBase && !tween) {
      if (now - lastSway < 33) { inFrame = false; schedule(); return; } // ~30 сл/с штеди батерија
      lastSway = now;
      if (!swayT0) swayT0 = now;
      const age = now - swayT0, fade = Math.min(Math.max((40000 - age) / 10000, 0), 1);
      const a = Math.sin(age / 1000 * .45) * SWAY * fade;
      if (fade === 0) sway = false;
      const o = swayBase.clone().sub(controls.target);
      camera.position.copy(controls.target).add(o.applyAxisAngle(UP, a));
      camera.lookAt(controls.target);
    }
    if (camera.position.distanceToSquared(lastPos) > 1e-10 || 1 - Math.abs(camera.quaternion.dot(lastQ)) > 1e-12 || camera.fov !== lastFov) moving = true;
    lastPos.copy(camera.position); lastQ.copy(camera.quaternion); lastFov = camera.fov;
    if (stepWalls(now)) moving = true;
    draw();
    placePins(w, h);
    inFrame = false;
    idleFrames = moving || sway ? 0 : idleFrames + 1;
    if (visible && idleFrames < 3) schedule();
  }
  // најмногу една закажана рамка (инаку бројот на рамки се дуплира и телефонот „заглавува“)
  function schedule() { if (!raf && loaded && !hold) raf = requestAnimationFrame(frame); }
  function wake() { idleFrames = 0; if (visible) schedule(); }
  controls.addEventListener("change", () => { if (!inFrame) wake(); }); // само допир/глувче ја буди петљата

  new IntersectionObserver((list) => { // пораките стигаат и по повеќе одеднаш: важи последната, инаку салата останува црна
    visible = list[list.length - 1].isIntersecting;
    if (visible) { if (!interactive && !sway && !tween && !intro) startSway(); wake(); return; }
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (interactive && !group && !picked && mode === "top") setInteractive(false); // отиде подолу без избор: кога ќе се врати, сцената пак не го запира скролањето
  }, { threshold: .05 }).observe(stage);
  document.addEventListener("visibilitychange", () => { if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; } else wake(); });

  // почетна поза
  setTopLimits(); resize(); placeIdle();
  sway = !reduce; root.dataset.mode = "top";
  let first = true;
  function ready() { // првата слика е готова
    clearTimeout(lostT); root.classList.remove("is-lost", "is-stuck");
    lastNow = 0; wake();
    if (!first) return;
    first = false; root.classList.add("is-ready");
  }

  if (root.dataset.want) selectGroup(root.dataset.want); // допрено уште додека се вчитуваше
  boot();
  return {
    selectZone, selectGroup, setMode, setInteractive, idlePose,
    pick: (i) => pickItem(items[i]),
    _items: () => items.map((it, i) => ({ i, k: it.k, n: it.n, gs: [...it.gs] })),
    _state: () => ({ group, picked: picked && items.indexOf(picked), lit: [...hl.set].map((it) => items.indexOf(it)), a: hl.a, d: hl.d, to: hl.to, shift, pose: lastPose && { hid: +lastPose.hid.toFixed(2), near: +lastPose.near.toFixed(2), da: lastPose.da, el: lastPose.el, sc: +lastPose.sc.toFixed(2) } }),
    // само за проверка со фотографии: камера во точка (x, висина, z во метри), правец yaw (0 = кон +x, 90 = кон +z), наклон, fov
    _pose: (x, y, z, yaw, pitch, fov) => {
      intro = null; pivot.y = pivot.r = 0; sway = false; tween = null; setShift(0, 0);
      mode = "walk"; needCeiling();
      controls.minDistance = 0; controls.maxDistance = 1e3; controls.minPolarAngle = 0; controls.maxPolarAngle = PI;
      const a = yaw * PI / 180, p = pitch * PI / 180;
      camera.position.set(x, y, z);
      controls.target.copy(camera.position).add(new Vector3(Math.cos(a) * Math.cos(p), Math.sin(p), Math.sin(a) * Math.cos(p)));
      camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(controls.target);
      wake();
    },
    _boxes: () => all.map(({ k, lo, hi }) => ({ k, b: [lo[0], lo[2], hi[0], hi[2], hi[1]].map((v) => +v.toFixed(2)) })),
    _scr: (x, y, z) => { camera.updateMatrixWorld(); const v = new Vector3(x, y, z).project(camera), r = canvas.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; },
    _gl: () => E, _full: () => !!full,
    _debug: () => ({ cam: camera.position.toArray().map((n) => +n.toFixed(2)), t: controls.target.toArray().map((n) => +n.toFixed(2)), dir: controls.target.clone().sub(camera.position).normalize().toArray().map((n) => +n.toFixed(3)), hallY: +pivot.y.toFixed(2), fov: Math.round(camera.fov), tween: !!tween, sway, mode, raf: !!raf, visible, w, h, tris: E.stats.tris, calls: E.stats.calls, full: !!full, loaded, dpr, lowered, items: items.length, walls: { ...wallV } }),
  };
}
