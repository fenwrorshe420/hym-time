// Почетен поглед на салата, додека само се гледа. Истата камера ја користат турата и скелетот за вчитување (src/ghost.js):
// местото на камерата е секогаш исто, а на различни екрани се менува само зголемувањето. Така сликата е иста,
// само поголема или помала, и вистинската салата застанува точно врз скелетот.
import { Vector3 } from "three";
import { W, D, H } from "./hall.js";

const HP = Math.PI / 2;
export const SWAY = .16; // лесно нишање лево-десно (радијани)
// tall = телефон исправен: се гледа од рецепцијата и долгата страна оди „во длабочина“; wide = сите други екрани
export const VIEWS = { tall: { az: -1.38, el: .82, d: 44 }, wide: { az: .14, el: .78, d: 40 } };
const MID = [W / 2 + .2, 0, D / 2];

// камера за погледот v, завртена за a: место, точка кон која гледа и три правци (десно, горе, напред)
export function eyeOf(v, a = 0) {
  const az = v.az + a, t = new Vector3(...MID), c = new Vector3().setFromSphericalCoords(v.d, HP - v.el, az).add(t);
  const f = t.clone().sub(c).normalize(), r = new Vector3(Math.cos(az), 0, -Math.sin(az)), u = r.clone().cross(f);
  return { t, c, f, r, u };
}
// точка од салата на рамна слика (1 = растојание до сликата): [надесно, нагоре, длабочина]
export function flat({ c, f, r, u }, [x, y, z]) {
  const q = new Vector3(x, y, z).sub(c), k = q.dot(f);
  return [q.dot(r) / k, q.dot(u) / k, k];
}
// рамка на салата во таа слика [лево, долу, десно, горе], со место и за нишањето
export function frameOf(v) {
  const b = [9, 9, -9, -9], near = [Math.sin(v.az), Math.cos(v.az)];
  const pts = [[-.5, -.5], [W + 1.05, -.5], [W + 1.05, D + .5], [-.5, D + .5]].flatMap(([x, z]) => [[x, -.3, z], [x, (x - W / 2) * near[0] + (z - D / 2) * near[1] < 0 ? H : 0, z]]);
  for (const a of [-SWAY, 0, SWAY]) { const e = eyeOf(v, a); for (const p of pts) { const [x, y] = flat(e, p); b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } }
  return b;
}
