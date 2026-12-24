// Изградба: npm run build  (за проверка на кодот: npm run build -- --dev, без смалување)
// 1) 3D турата: src/tour.js -> js/tour.js, и дигачот на почетокот: src/lifter.js -> js/lifter.js
//    и скелетот што се гледа додека таа се вчитува: src/ghost.js -> img/sala-tall.svg, img/sala-wide.svg (според истиот распоред)
// 2) страницата: css/style.css + fonts/fonts.css -> css/style.min.css, js/main.js -> js/main.min.js
// 3) иста ознака ?v=… насекаде (според содржината), за прелистувачите веднаш да ја земат новата верзија
// 4) панелот на сопственикот: panel/ -> dist/admin/
// 5) dist/: само фајловите за посетителите. Единствено таа папка се објавува и се дава на мрежа
import { build, transform } from "esbuild";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { brotliCompressSync } from "node:zlib";
import { APP, EN_PAGES, OWNER, toEnglish } from "./src/en.mjs";

const dev = process.argv.includes("--dev"), target = ["es2020", "safari15"], base = { minify: !dev, target, charset: "utf8", legalComments: "none", logLevel: "warning" };
const esm = { ...base, bundle: true, format: "esm", alias: { three: "./src/three-lite.js" } };
await build({ ...esm, entryPoints: ["src/tour.js", "src/lifter.js"], outdir: "js" });

const put = (f, fn) => { const a = readFileSync(f, "utf8"), b = fn(a); if (a !== b) writeFileSync(f, b); };
// скелетот на салата и проверка дали мускулните групи во index.html се истите како во src/exercises.js
const { outputFiles: [tmp] } = await build({ ...esm, platform: "node", stdin: { contents: 'export { ghost } from "./src/ghost.js"; export { GROUPS, EXERCISES } from "./src/exercises.js"; export { KINDS, ZONES } from "./src/hall.js";', resolveDir: "." }, write: false });
const { ghost, GROUPS, EXERCISES, KINDS, ZONES } = await import("data:text/javascript;base64," + Buffer.from(tmp.contents).toString("base64"));
const GHOST = ["tall", "wide"].map((n) => { writeFileSync(`img/sala-${n}.svg`, ghost(n)); return `img/sala-${n}.svg`; });
const chips = [...readFileSync("index.html", "utf8").matchAll(/data-group="(\w+)"[^>]*><i><\/i><span>([^<]+)</g)].map((m) => m[1] + " " + m[2]).join(", "), want = GROUPS.map((g) => g.id + " " + g.name).join(", ");
if (chips !== want) { console.error("Мускулните групи не се исти.\n  index.html:       " + chips + "\n  src/exercises.js: " + want); process.exit(1); }

// англискиот (src/en.mjs): сè што го покажуваат скриптите мора да има превод
const said = [...GROUPS.flatMap((g) => [g.name, g.t]), ...Object.values(EXERCISES).flat().map((e) => e.n), ...Object.values(KINDS).flatMap((k) => [k.n, k.t]), ...ZONES.flatMap((z) => [z.name, z.text]),
  ...["js/main.js", "src/tour.js"].flatMap((f) => [...readFileSync(f, "utf8").matchAll(/\btr\("([^"]+)"\)/g)].map((m) => m[1]))];
const noEn = [...new Set(said.filter((s) => !(s in APP)))];
const enHtml = (f, s) => { const r = toEnglish(s, f); noEn.push(...r.missing); return r.html; };

const HTML = ["index.html", "404.html", "privatnost/index.html", "uslovi/index.html"];
const TAG = /([?&]v=)[0-9a-z]*/g, read = (f) => readFileSync(f, "utf8").replace(TAG, "$1");
const v = createHash("sha256").update(["css/style.css", "fonts/fonts.css", "js/main.js", "js/reviews.js", "js/tour.js", "js/lifter.js", "src/en.mjs", ...GHOST].map(read).join("\0")).digest("hex").slice(0, 10);
for (const f of [...HTML, "js/main.js", "css/style.css"]) put(f, (s) => s.replace(TAG, "$1" + v));
await build({ ...base, minify: true, entryPoints: ["js/main.js"], outfile: "js/main.min.js" });
await build({ ...base, minify: true, entryPoints: ["css/style.css"], outfile: "css/style.min.css", bundle: true, external: ["*.woff2", "../img/*"] });

// CSP во netlify.toml: од скриптите внатре во HTML смеат да работат само овие, препознаени по отпечаток
const inline = new Set();
for (const f of HTML) for (const m of readFileSync(f, "utf8").replace(/\r\n/g, "\n").matchAll(/<script>([\s\S]*?)<\/script>/g)) inline.add(`'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
put("netlify.toml", (s) => s.replace(/script-src 'self'[^;"]*/, "script-src 'self' " + [...inline].join(" ")));

const EN = {}; for (const [mk, en] of Object.entries(EN_PAGES)) EN[en] = enHtml(mk, readFileSync(mk, "utf8"));
if (noEn.length) { console.error("Без англиски превод (додај во src/en.mjs):\n  " + noEn.join("\n  ")); process.exit(1); }
const page = (f) => EN[f] ?? readFileSync(f, "utf8");

// dist/: точен список, ништо друго не може случајно да излезе (снимки, фотографии, изворен код)
const PUBLIC = [...HTML, ...Object.keys(EN), "robots.txt", "sitemap.xml", "site.webmanifest", "css/style.min.css", "js/main.min.js", "js/reviews.js", "js/tour.js", "js/lifter.js",
  ...["inter-cyr", "inter-lat", "oswald-cyr", "oswald-lat"].map((f) => `fonts/${f}.woff2`), ...["apple-touch-icon.png", "favicon-32.png", "icon-192.png", "logo.webp", "og.jpg"].map((f) => "img/" + f), ...GHOST];
for (const f of PUBLIC) {
  const to = join("dist", f); mkdirSync(dirname(to), { recursive: true });
  if (f.endsWith(".html")) writeFileSync(to, page(f).replace(/^[ \t]*<!--(?!\[)[\s\S]*?-->[ \t]*\r?\n/gm, "").replace(/<!--\[\/?\w+\]-->/g, "")); else copyFileSync(f, to); // белешките за нас не одат на сајтот
}
// dist/admin/: панелот на сопственикот. tpl/ се истите страници, со ознаките каде што панелот запишува; податоците не се тука (admin/data/ на серверот)
const PANEL = ["index.php", "lib.php", "panel.css", "panel.js"].map((f) => "admin/" + f);
mkdirSync("dist/admin/tpl", { recursive: true });
// белешките во кодот не одат на сајтот
for (const f of PANEL) { const s = readFileSync(f.replace("admin", "panel"), "utf8"); writeFileSync(join("dist", f), /\.php$/.test(f) ? s : (await transform(s, { loader: f.split(".").pop(), minify: true, target, charset: "utf8" })).code); }
put("dist/js/reviews.js", (s) => s.replace(/^\/\/.*\r?\n/gm, "").trimStart());
// шаблоните и почетните податоци се .php што веднаш запира: не се читаат преку мрежа ни ако серверот го игнорира .htaccess
const GUARD = "<?php exit; ?>\n";
for (const f of [...HTML, ...Object.keys(EN)]) { const t = "admin/tpl/" + f.replaceAll("/", "-") + ".php"; PANEL.push(t); writeFileSync("dist/" + t, GUARD + page(f).replace(/^[ \t]*<!--(?!\[)[\s\S]*?-->[ \t]*\r?\n/gm, "")); }
writeFileSync("dist/admin/tpl/.htaccess", "Require all denied\n");
const win = {}; new Function("window", readFileSync("js/reviews.js", "utf8"))(win);
writeFileSync("dist/admin/default.php", GUARD + JSON.stringify({ ...JSON.parse(readFileSync("panel/default.json", "utf8")), reviews: win.REVIEWS }));
writeFileSync("dist/admin/en.php", GUARD + JSON.stringify(OWNER)); // превод на она што го запишува панелот
writeFileSync("dist/js/en.js", "window.EN=" + JSON.stringify(APP).replace(/</g, "\\u003c") + ";\n");
PANEL.push("admin/tpl/.htaccess", "admin/default.php", "admin/en.php", "js/en.js");
// празна страница наместо список на фајлови
for (const d of ["css", "js", "img", "fonts", "admin/tpl"]) { writeFileSync(`dist/${d}/index.html`, ""); PANEL.push(d + "/index.html"); }
// .htaccess за Apache/LiteSpeed (VAMAS): истите заглавија како во netlify.toml. Важат за сите фајлови освен .php: панелот праќа свои
const heads = readFileSync("netlify.toml", "utf8").split("[[headers]]").slice(1).map((b) => [/for\s*=\s*"([^"]+)"/.exec(b)[1], [...b.matchAll(/^\s*([\w-]+)\s*=\s*"([^"]*)"/gm)].filter((m) => m[1].includes("-")).map((m) => `    Header always set ${m[1]} "${m[2]}"`)]);
const FILES = { "/*": "html|css|js|svg|png|jpg|webp|woff2|xml|txt|webmanifest", "/fonts/*": "woff2", "/css/*": "css", "/js/*": "js", "/img/*": "svg|png|jpg|webp" };
const block = ([to, list]) => { if (!FILES[to]) throw new Error("netlify.toml: непознато правило " + to); return `  <FilesMatch "\\.(${FILES[to]})$">\n${list.join("\n")}\n  </FilesMatch>`; };
writeFileSync("dist/.htaccess", `# Го прави npm run build, не се менува рачно
Options -Indexes +SymLinksIfOwnerMatch
DirectoryIndex index.html index.php
ErrorDocument 404 /404.html
AddType application/manifest+json .webmanifest
AddType font/woff2 .woff2
AddDefaultCharset UTF-8
AddCharset UTF-8 .css .js .svg .webmanifest

# помал пренос: само за готовите фајлови, не и за панелот
<IfModule mod_deflate.c>
  <FilesMatch "\\.(html|css|js|svg|xml|txt|webmanifest)$">
    SetOutputFilter DEFLATE
  </FilesMatch>
</IfModule>

<IfModule mod_rewrite.c>
  RewriteEngine On
  # само https
  RewriteCond %{HTTPS} !=on
  RewriteCond %{HTTP:X-Forwarded-Proto} !=https
  RewriteCond %{REQUEST_URI} !^/\\.well-known/
  RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]
  # една адреса за Google: без www
  RewriteCond %{HTTP_HOST} ^www\\.(.+)$ [NC]
  RewriteRule ^ https://%1%{REQUEST_URI} [R=301,L]
  # скриени фајлови и внатрешноста на панелот
  RewriteRule (^|/)\\.(?!well-known/) - [F]
  RewriteRule ^admin/(data|tpl)(/|$) - [F,NC]
  RewriteRule ^admin/(lib|default|en)\\.php$ - [F,NC]
  RewriteRule ^(css|js|img|fonts)/(index\\.html)?$ - [R=404,L,NC]
  # страници од стариот сајт
  RewriteRule ^clenstvo/?$ /#ceni [R=301,NE,L]
  RewriteRule ^za_nas/?$ /#za-nas [R=301,NE,L]
  RewriteRule ^(kontakt|termin|proba)/?$ /#rabotno-vreme [R=301,NE,L]
</IfModule>

<IfModule mod_headers.c>
${heads.map(block).join("\n")}
  <FilesMatch "\\.html$">
    Header always set Cache-Control "no-cache"
  </FilesMatch>
</IfModule>
`);
PANEL.push(".htaccess");
const keep = new Set([...PUBLIC, ...PANEL].map((f) => join("dist", f)));
for (const e of readdirSync("dist", { recursive: true, withFileTypes: true })) { const p = join(e.parentPath, e.name); if (!e.isDirectory() && !keep.has(p)) rmSync(p); }
for (const e of readdirSync("dist", { recursive: true, withFileTypes: true }).reverse()) { const p = join(e.parentPath, e.name); if (e.isDirectory() && existsSync(p) && !readdirSync(p).length) rmdirSync(p); }

for (const f of ["js/tour.js", "js/lifter.js", "js/main.min.js", "css/style.min.css"]) { const b = readFileSync(f); console.log(f, (b.length / 1024).toFixed(1) + " KB, при пренос " + (brotliCompressSync(b).length / 1024).toFixed(1) + " KB"); }
console.log("dist/ " + (PUBLIC.length + PANEL.length) + " фајлови, v=" + v);
