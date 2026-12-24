// Локален преглед: npm start
// Дава само dist/ (истото што се објавува) и ги праќа истите безбедносни заглавија како Netlify.
// Порта 8000: за овој компјутер и за телефон на истата мрежа (само приватни адреси: Wi-Fi, хотспот)
// Панелот на сопственикот е на /admin/ и работи преку PHP; податоците за проба се во panel-data/ (не одат во git)
// Друга порта: node serve.mjs 8080
import { createServer, request } from "node:http";
import { spawn } from "node:child_process";
import { randomInt } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, "dist");
const port = Number(process.argv[2]) || 8000;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8" };
// приватни адреси; VPN мрежи како Radmin (26.x.x.x) и интернет не поминуваат
const near = (a) => /^(::1|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(String(a).replace(/^::ffff:/, ""));

// заглавијата од netlify.toml (се читаат секој пат: npm run build ги менува отпечатоците); без оние што важат само за https
const rules = () => readFileSync(join(here, "netlify.toml"), "utf8").split("[[headers]]").slice(1).map((b) => [
  new RegExp("^" + /for\s*=\s*"([^"]+)"/.exec(b)[1].replace(/\*/g, ".*") + "$"),
  [...b.matchAll(/^\s*([\w-]+)\s*=\s*"([^"]*)"/gm)].filter(([, k]) => k.includes("-") && !/^(Strict-Transport-Security|Cache-Control|Cross-Origin-Opener-Policy)$/.test(k)).map(([, k, v]) => [k, v.replace("; upgrade-insecure-requests", "")]),
]);

// PHP работи само за овој компјутер, а оваа скрипта му ги препраќа барањата
const PHP = process.env.PHP || join(here, "../GymTimeOlympia-alati/php/bin/php.exe"), data = join(here, "panel-data"), inner = port + 1000;
let php;
function startPanel() {
  if (!existsSync(PHP)) return console.log("Панел: нема PHP, /admin/ не работи.");
  mkdirSync(data, { recursive: true });
  php = spawn(PHP, ["-S", "127.0.0.1:" + inner, "-t", root], { stdio: "ignore", env: { ...process.env, GTO_DATA: data } });
  php.on("error", () => { php = null; }).on("exit", () => { php = null; });
  process.on("exit", () => php?.kill());
  for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => process.exit());
  console.log(`Панел:      http://localhost:${port}/admin/`);
  if (!existsSync(join(data, "auth.php"))) { // прво отворање: нов код
    const code = Array.from({ length: 12 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)]).join("");
    spawn(PHP, ["-r", 'file_put_contents($argv[1], "<?php exit; ?>\n" . json_encode(["hash" => password_hash($argv[2], PASSWORD_DEFAULT)]));', join(data, "setup.php"), code], { stdio: "ignore" });
    console.log("Код за прво отворање: " + code.match(/.{4}/g).join("-"));
  }
  setTimeout(() => request({ port: inner, path: "/admin/", headers: { host: "localhost" } }, (a) => a.resume()).on("error", () => {}).end(), 1500); // зачуваните промени да се видат и по нова изградба
}
function panel(q, r) {
  if (/^\/admin(\?|$)/.test(q.url)) { r.writeHead(301, { Location: "/admin/" }); return r.end(); }
  if (!php || !/^\/admin\/(index\.php|panel\.(css|js))?(\?|$)/.test(q.url)) { r.writeHead(404); return r.end(); }
  q.pipe(request({ port: inner, host: "127.0.0.1", path: q.url, method: q.method, headers: q.headers }, (a) => { r.writeHead(a.statusCode, a.headers); a.pipe(r); })
    .on("error", () => { if (!r.headersSent) r.writeHead(502); r.end(); }));
}

function answer(q, r) {
  if (!near(q.socket.remoteAddress)) return q.socket.destroy();
  if (/^\/admin(?=[/?]|$)/.test(q.url)) return panel(q, r);
  if (q.method !== "GET" && q.method !== "HEAD") { r.writeHead(405, { Allow: "GET, HEAD" }); return r.end(); }
  let p = "/404.html", code = 404;
  try {
    const u = decodeURIComponent(q.url.split("?")[0]), w = u.endsWith("/") ? u + "index.html" : u, f = resolve(root, "." + w);
    const parts = f.slice(root.length + 1).toLowerCase().split(sep);
    if (/^\/(privatnost|uslovi|en|en\/privacy|en\/terms)$/.test(u)) { r.writeHead(301, { Location: u + "/" }); return r.end(); }
    if (!w.includes(":") && f.startsWith(root + sep) && parts[0] !== "admin" && !parts.some((x) => x.startsWith(".")) && statSync(f).size && statSync(f).isFile()) { p = w; code = 200; }
  } catch { /* непостоечка или неисправна адреса: 404 */ }
  const h = { "Content-Type": TYPES[extname(p).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" };
  for (const [re, list] of rules()) if (re.test(p)) for (const [k, v] of list) h[k] = v;
  const body = readFileSync(resolve(root, "." + p));
  r.writeHead(code, h); r.end(q.method === "HEAD" ? undefined : body);
}
createServer((q, r) => { try { answer(q, r); } catch { r.writeHead(500); r.end(); } })
  .on("error", (e) => console.log(e.code === "EADDRINUSE" ? `Портата ${port} веќе работи.` : e.message)).listen(port, "0.0.0.0", () => {
  startPanel();
  console.log(`Компјутер:  http://localhost:${port}/?nointro#3d-tura`);
  for (const n of Object.values(networkInterfaces()).flat()) if (n.family === "IPv4" && !n.internal && near(n.address)) console.log(`Телефон:    http://${n.address}:${port}/?nointro#3d-tura`);
});
