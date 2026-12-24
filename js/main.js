{
  const root = document.documentElement;
  // јазик: на /en/ страниците js/en.js (од src/en.mjs) ги носи преводите
  const EN = window.EN, tr = (s) => (EN && EN[s]) || s, locale = EN ? "en-GB" : "mk-MK";
  const nav = document.getElementById("nav");

  // ===== Рецензии (само вистински, од js/reviews.js) =====
  const list = document.getElementById("reviewsList");
  if (list) {
    const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
    const reviews = Array.isArray(window.REVIEWS) ? window.REVIEWS : [];
    if (reviews.length) {
      list.closest("section").hidden = false;
      // една голема рецензија на екранот, другите чекаат ред; зборовите излегуваат еден по еден
      const n = reviews.length, two = (v) => String(v).padStart(2, "0"), arrow = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
      list.innerHTML = '<div class="voices__stage">' + reviews.map((r) => {
        const s = Math.min(5, Math.max(0, Math.round(r.stars) || 0)), text = tr("„") + tr(String(r.text)) + tr("“");
        return `<article class="voice${text.length > 260 ? " voice--xl" : text.length > 130 ? " voice--l" : ""}">
          <div class="voice__stars" role="img" aria-label="${tr("Оценка: ")}${s}${tr(" од 5")}">${[0, 1, 2, 3, 4].map((k) => `<i${k < s ? "" : ' class="no"'}>★</i>`).join("")}</div>
          <blockquote>${text.split(/\s+/).map((w) => `<span>${esc(w)}</span>`).join(" ")}</blockquote>
        </article>`;
      }).join("") + "</div>" + (n > 1 ? `<div class="voices__nav">
          <p class="voices__no" aria-hidden="true"><b>01</b> / ${two(n)}</p>
          <div class="voices__bars">${reviews.map((_, k) => `<button type="button" aria-label="${tr("Рецензија")} ${k + 1}"><i></i></button>`).join("")}</div>
          <button type="button" class="voices__btn" data-go="-1" aria-label="${tr("Претходна рецензија")}">${arrow("M14.5 5.500 8 12l6.500 6.500")}</button>
          <button type="button" class="voices__btn voices__hold" aria-pressed="false" aria-label="${tr("Пауза")}">${arrow("M9 6v12M15 6v12")}${arrow("M8.500 5.500v13l10-6.500z")}</button>
          <button type="button" class="voices__btn" data-go="1" aria-label="${tr("Следна рецензија")}">${arrow("M9.500 5.500 16 12l-6.500 6.500")}</button>
        </div>` : "");
      const stage = list.firstElementChild, voices = [...stage.children], bars = [...list.querySelectorAll(".voices__bars button")], no = list.querySelector(".voices__no b");
      voices.forEach((v) => v.querySelectorAll("blockquote span").forEach((w, k) => w.style.setProperty("--w", Math.min(k, 40))));
      let at = -1, since = 0;
      const show = (k, byHand) => {
        at = (k + n) % n; since = performance.now();
        stage.setAttribute("aria-live", byHand ? "polite" : "off");
        voices.forEach((v, q) => v.classList.toggle("on", q === at));
        if (n < 2) return;
        no.textContent = two(at + 1);
        bars.forEach((q, z) => { q.classList.toggle("on", z === at); q.classList.toggle("was", z < at); if (z === at) q.setAttribute("aria-current", "true"); else q.removeAttribute("aria-current"); });
      };
      voices.forEach((v, k) => bars[k]?.style.setProperty("--d", 4 + v.textContent.length * .045 + "s")); // подолг текст, повеќе време за читање
      show(0);
      if (n > 1) {
        // времето го мери самата лента (css): кога ќе се наполни, следната. Застанува под глувче, на фокус, на пауза и надвор од екранот
        const again = () => { const q = bars[at].firstElementChild; since = performance.now(); q.style.animation = "none"; void q.offsetWidth; q.style.animation = ""; };
        new IntersectionObserver((es) => { if (es[es.length - 1].isIntersecting) again(); }).observe(list); // времето почнува кога ќе се види
        list.addEventListener("animationend", (e) => {
          if (e.animationName !== "voiceBar") return;
          if (performance.now() - since < parseFloat(bars[at].style.getPropertyValue("--d")) * 900) again(); else show(at + 1); // прерано (страницата се вчитувала): одново
        });
        list.addEventListener("click", (e) => {
          const q = e.target.closest("button"); if (!q) return;
          if (q.dataset.go) show(at + Number(q.dataset.go), true);
          else if (q.classList.contains("voices__hold")) { const on = list.classList.toggle("is-held"); q.setAttribute("aria-pressed", String(on)); }
          else show(bars.indexOf(q), true);
        });
        let x0 = null; // влечење со прст
        stage.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
        stage.addEventListener("touchend", (e) => { const d = x0 === null ? 0 : e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(d) > 45) show(at + (d < 0 ? 1 : -1), true); }, { passive: true });
      }
    }
  }


  // ===== Интро: крај сам по себе или на допир =====
  const intro = document.getElementById("intro");
  let introDone = !root.classList.contains("has-intro"), introOver;
  const shown = new Promise((r) => { introOver = r; }); // 3D салата „паѓа“ дури кога ќе се тргне интрото
  if (introDone) introOver();
  const finishIntro = () => {
    if (introDone) return;
    introDone = true;
    root.classList.add("intro-done");
    onScroll(); introOver();
  };
  if (!introDone) {
    intro.addEventListener("click", () => {
      const half = getComputedStyle(intro.firstElementChild);
      if (half.transform !== "none" || half.opacity !== "1") return; // веќе се отвора сам
      root.classList.add("intro-skip");
      setTimeout(finishIntro, 450);
    }, { once: true });
    setTimeout(finishIntro, 2800);
  }

  // ===== Навигација =====
  // Телефон: заглавието се крие при скролање надолу и се враќа при скролање нагоре, а менито се спушта од него.
  // Компјутер: при скролање надолу останува само лентата со копчињата (сето тоа е во css).
  const toggle = document.getElementById("navToggle"), menu = document.getElementById("navMenu"), scrim = document.getElementById("navScrim");
  const glide = menu.querySelector(".nav__glide"), links = [...menu.querySelectorAll(".nav__list a")];
  const rest = document.querySelectorAll("main, .footer, .skip"), phone = matchMedia("(max-width: 860px)");
  let lastY = 0, open = false, openY = 0;
  function onScroll() {
    // на iPhone страницата „отскокнува“ на краевите: тоа не е скролање, па мерката останува во границите
    const y = Math.min(Math.max(window.scrollY, 0), root.scrollHeight - innerHeight);
    nav.classList.toggle("scrolled", y > 8);
    if (open && Math.abs(y - openY) > 80) setMenu(false);
    if (!open && Math.abs(y - lastY) > 6) {
      nav.classList.toggle("hide", y > lastY && y > 120);
      lastY = y;
    }
    if (y < 120) nav.classList.remove("hide");
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  requestAnimationFrame(onScroll);

  function setMenu(on, back) {
    if (on === open) return;
    open = on; openY = Math.max(window.scrollY, 0);
    nav.classList.toggle("menu-open", on);
    toggle.setAttribute("aria-expanded", String(on));
    toggle.setAttribute("aria-label", on ? tr("Затвори мени") : tr("Отвори мени"));
    rest.forEach((el) => { el.inert = on; }); // додека е отворено, тастатурата и читачот остануваат во менито
    if (on) moveTo(here);
    if (back) toggle.focus();
  }
  toggle.addEventListener("click", () => setMenu(!open));
  scrim.addEventListener("click", () => setMenu(false));
  phone.addEventListener("change", () => setMenu(false));
  window.addEventListener("keydown", (e) => {
    if (e.key === "Tab") nav.classList.remove("hide"); // со тастатура заглавието мора да може да се стигне
    if (e.key === "Escape" && open) { e.stopImmediatePropagation(); setMenu(false, true); }
  });

  // Светлото поле: лизга до копчето под глувчето или фокусот, а мирува на делот од страницата што се гледа
  // (на почетокот, кај дигачот, ниедно копче не е избрано)
  let here = null, goal = null, seen = here, goalT = 0;
  function moveTo(a) {
    glide.classList.toggle("is-none", !a); if (!a) return;
    // збир до лентата: додека редовите влетуваат (transform), offsetTop се мери од самиот ред и би бил нула
    let x = 0, y = 0;
    for (let el = a; el && el !== glide.parentElement; el = el.offsetParent) { x += el.offsetLeft; y += el.offsetTop; }
    const st = glide.style;
    st.setProperty("--x", x + "px"); st.setProperty("--y", y + "px");
    st.setProperty("--w", a.offsetWidth + "px"); st.setProperty("--h", a.offsetHeight + "px");
  }
  const setHere = (a) => {
    here = a;
    links.forEach((l) => (l === a ? l.setAttribute("aria-current", "true") : l.removeAttribute("aria-current")));
    moveTo(a);
  };
  const rail = menu.querySelector(".nav__list");
  rail.addEventListener("pointerover", (e) => { const a = e.target.closest("a"); if (a && e.pointerType === "mouse") moveTo(a); });
  rail.addEventListener("pointerleave", () => moveTo(here));
  rail.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) moveTo(e.target); });
  rail.addEventListener("focusout", () => moveTo(here));
  new ResizeObserver(() => { moveTo(here); requestAnimationFrame(() => glide.classList.add("is-set")); }).observe(rail);

  // кој дел е на екранот: оној што ја сече линијата малку над средината
  const spots = new Map(links.map((a) => { const el = document.getElementById(a.hash.slice(1)); return [el.closest("section"), a]; }));
  spots.set(document.getElementById("pocetna"), null);
  if (list) spots.set(list.closest("section"), links.find((a) => a.hash === "#za-nas")); // рецензиите се дел од „За нас“
  const looker = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    seen = spots.get(e.target);
    if (!goal && seen !== here) setHere(seen);
  }), { rootMargin: "-42% 0px -57% 0px" });
  spots.forEach((_, el) => looker.observe(el));

  // допир на линк: полето веднаш оди на него и чека страницата да стигне
  const arrive = () => { clearTimeout(goalT); goalT = setTimeout(() => { goal = null; if (seen !== here) setHere(seen); }, 220); };
  window.addEventListener("scroll", () => { if (goal) arrive(); }, { passive: true });
  menu.addEventListener("click", (e) => {
    const a = e.target.closest("a"); if (!a) return;
    if (links.includes(a)) { goal = a; setHere(a); clearTimeout(goalT); goalT = setTimeout(arrive, 500); }
    if (!open) return;
    rest.forEach((el) => { el.inert = false; }); // линкот веднаш смее да го префрли фокусот во страницата
    setTimeout(() => setMenu(false), a.hash ? 190 : 0); // колку да се види дека полето стигна
  });

  // ===== Јазик: копчето прво лизга, па се отвора истиот дел од страницата на другиот јазик =====
  const lang = nav.querySelector(".lang");
  lang.addEventListener("click", (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // нова картичка: нека си тргне самиот линк
    e.preventDefault();
    if (lang.classList.contains("is-going")) return;
    lang.classList.add("is-going");
    const to = lang.pathname + (seen ? seen.hash : "");
    setTimeout(() => { location.href = to; }, 240);
  });
  window.addEventListener("pageshow", () => lang.classList.remove("is-going")); // враќање назад од меморијата на прелистувачот

  // ===== Деловите под почетокот: веднаш по првата слика, еден по еден (секогаш одозгора надолу, па ништо не скока) =====
  const parts = [...document.querySelectorAll(".marquee ~ *, .footer")];
  const wakeAll = () => { parts.length = 0; root.classList.remove("nap"); };
  const wake = () => { if (!parts.length) { wakeAll(); return; } parts.shift().classList.add("awake"); later(); };
  const later = () => requestAnimationFrame(() => setTimeout(wake));
  if (root.classList.contains("nap")) later(); else wakeAll();
  document.addEventListener("click", (e) => { if (parts.length && e.target.closest('a[href^="#"]')) wakeAll(); }, true);

  // ===== Slide-up анимација при скрол =====
  // Секоја група (на пр. картичките во еден ред) излегува една по една.
  const groups = [
    ".hall__head > *", ".hall__frame", ".section .eyebrow, .section h2, .rm__intro p, .address, .note",
    ".tile", ".prog", ".price", ".rm__card",
    ".hours tr", ".contact", ".map-card",
    ".voices", ".cta__inner > *", ".footer__grid > *",
  ];
  const triggers = new Map(); // елемент што се следи → елементи што се анимираат
  groups.forEach((sel) => {
    document.querySelectorAll(sel).forEach((el) => {
      if (el.closest(".hero") || el.parentElement.closest(".sr")) return;
      const sibs = [...el.parentElement.children].filter((c) => c.matches(sel));
      el.classList.add("sr");
      el.style.setProperty("--sd", Math.min(sibs.indexOf(el), 5) * 0.1 + "s");
      triggers.set(el, [el]);
    });
  });
  const revealer = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      triggers.get(e.target).forEach((el) => {
        el.classList.add("in");
        // После анимацијата елементот се враќа во нормала (за hover ефектите)
        const done = (ev) => {
          if (ev.target !== el || ev.propertyName !== "transform") return;
          el.classList.remove("sr", "in");
          el.style.removeProperty("--sd");
          el.removeEventListener("transitionend", done);
        };
        el.addEventListener("transitionend", done);
      });
      revealer.unobserve(e.target);
    }),
    { rootMargin: "0px 0px -12% 0px" }
  );
  triggers.forEach((_, t) => revealer.observe(t));

  // ===== Цени: панелот ги пишува картичките, тука се редат и оживуваат =====
  const prices = document.querySelector(".prices");
  if (prices) {
    const cards = [...prices.children], value = (c) => +c.querySelector(".price__amount").textContent.replace(/\D/g, "");
    const lead = prices.querySelector(".price--featured"), rest = cards.filter((c) => c !== lead), steps = [...new Set(cards.map(value).filter(Boolean))].sort((a, b) => a - b);
    if (lead) {
      prices.classList.add("prices--lead"); lead.classList.add("price--lead");
      lead.classList.toggle("price--solo", rest.length < 3);
      lead.insertAdjacentHTML("beforeend", '<svg class="price__plate" aria-hidden="true"><use href="#g-teg"/></svg>');
      const cta = document.querySelector(".prog .btn"); if (cta) lead.append(cta.cloneNode(true));
      // последната картичка се шири за да не остане дупка во редот
      const n = rest.length, wide = n < 5 ? (n % 2 ? 2 : 1) : [1, 3, 2][(n - 4) % 3];
      if (wide > 1) rest[n - 1].classList.add("price--w" + wide);
    }
    const insta = document.querySelector("#ceni .hall__sub a");
    cards.forEach((c) => {
      const v = value(c), out = c.querySelector(".price__amount");
      if (!v && insta) { const a = insta.cloneNode(); a.textContent = tr("Прашај за цена"); out.replaceChildren(a); c.classList.add("price--ask"); }
      c.classList.toggle("price--long", v > 9999); // без внесена цена
      if (v && c !== lead) c.insertAdjacentHTML("beforeend", `<span class="price__load" aria-hidden="true">${"<i></i>".repeat(Math.max(1, Math.round(5 * (steps.indexOf(v) + 1) / steps.length)))}</span>`);
      c.querySelectorAll(".price__load i").forEach((p, i, all) => p.style.setProperty("--k", 5 - all.length + i + 1));
    });
    const count = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const c = e.target, v = value(c); count.unobserve(c); c.classList.add("go");
      if (!v || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const node = c.querySelector(".price__amount").firstChild, full = node.data, sep = /\d(\D)\d/.exec(full)?.[1] ?? "", t0 = performance.now();
      const step = (t) => {
        const p = Math.min(1, Math.max(0, (t - t0) / 1100)), now = String(Math.round(v * (1 - (1 - p) ** 3) / 10) * 10);
        node.data = p < 1 ? now.replace(/\B(?=(\d{3})+$)/g, sep) + " " : full;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }), { threshold: 0.3 });
    cards.forEach((c) => count.observe(c));
    prices.addEventListener("pointermove", (e) => e.pointerType === "mouse" && cards.forEach((c) => { const r = c.getBoundingClientRect(); c.style.setProperty("--mx", e.clientX - r.left + "px"); c.style.setProperty("--my", e.clientY - r.top + "px"); }), { passive: true });
  }

  // ===== Почеток: дигач од светлечка линија =====
  const lifter = document.querySelector(".lifter");
  const hud = document.querySelector(".hud"), spot = document.querySelector(".hero__spot");
  const MOVES = [[tr("Мртво кревање"), 180], [tr("Чучањ"), 140], [tr("Потисок од клупа"), 100]];
  if (hud) hud.innerHTML = `<p></p><b><em></em><small>${tr(" кг").trim()}</small></b><span><i></i><i></i></span>`;
  let kgNow = 0, kgRun = 0;
  const onMove = (move, reps, top) => { // секој чекор на дигачот: таблата и светлината зад него
    if (!hud) return;
    const [name, kg] = MOVES[move], out = hud.querySelector("em"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    hud.querySelector("p").textContent = name;
    hud.querySelectorAll("i").forEach((el, k) => el.classList.toggle("on", k < reps));
    if (kg !== kgNow) {
      const from = kgNow, t0 = performance.now(), run = ++kgRun; kgNow = kg;
      const go = (t) => { if (run !== kgRun) return; const p = still ? 1 : Math.min(1, Math.max(0, (t - t0) / 800)); out.textContent = Math.round((from + (kg - from) * p) / 5) * 5; if (p < 1) requestAnimationFrame(go); };
      go(t0);
    }
    if (top && !still) spot?.animate([{ scale: 1 }, { scale: 1.06, offset: .25 }, { scale: 1 }], { duration: 700, easing: "ease-out" });
  };
  if (lifter) import("/js/lifter.js?v=40dbf6aa4f").then((m) => m.initLifter(lifter, document.querySelector(".lifter__fit"), shown, onMove)).catch(() => {});
  if (spot && matchMedia("(prefers-reduced-motion: no-preference)").matches) lifter?.parentElement.addEventListener("pointermove", (e) => { // тегот лесно бега од глувчето
    if (e.pointerType !== "mouse") return;
    spot.style.setProperty("--px", Math.round((0.5 - e.clientX / innerWidth) * 36)); spot.style.setProperty("--py", Math.round((0.5 - e.clientY / innerHeight) * 24));
  }, { passive: true });

  // ===== 3D сала: се вчитува дури кога ќе се доближи до екранот; дотогаш на нејзино место стои скелетот =====
  const tour = document.querySelector(".tour3d");
  if (tour) {
    // допир пред да се вчита: групата се памети и светнува штом салата ќе биде готова
    const early = (e) => {
      const b = e.target.closest(".chip"); if (!b) return;
      const on = tour.dataset.want !== b.dataset.group; tour.dataset.want = on ? b.dataset.group : "";
      tour.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", String(on && c === b)));
    };
    tour.addEventListener("click", early);
    const loadTour = () => import("/js/tour.js?v=40dbf6aa4f")
      .then((m) => { tour.removeEventListener("click", early); return m.initTour(tour, shown); })
      .catch(() => tour.classList.add("is-fallback"));
    const near = new IntersectionObserver((list) => {
      if (list.some((e) => e.isIntersecting)) { near.disconnect(); requestAnimationFrame(() => setTimeout(loadTour)); }
    }, { rootMargin: "0px" });
    near.observe(tour.querySelector(".tour3d__stage"));
    // „3D сала“ во менито: одведува до салата и веднаш ја вклучува
    const live = () => { if (!tour.classList.contains("is-live")) tour.querySelector(".tour3d__start").click(); };
    menu.querySelector('a[href="#3d-tura"]').addEventListener("click", () => {
      if (tour.classList.contains("is-ready")) { live(); return; }
      const wait = new MutationObserver(() => { if (tour.classList.contains("is-ready")) { wait.disconnect(); live(); } }); // уште се вчитува
      wait.observe(tour, { attributeFilter: ["class"] });
    });
  }

  // ===== Калкулатор за максимум (1RM), Епли формула =====
  const rmW = document.getElementById("rmWeight");
  const rmR = document.getElementById("rmReps");
  if (rmW && rmR) {
    const zones = [
      [95, tr("Тешки синглови и дублови")],
      [90, tr("Тројки, тежок ден")],
      [85, tr("Сила · серии од 5")],
      [75, tr("Волумен · серии од 8")],
      [65, tr("Брзина и техника")],
    ];
    const round = (kg) => Math.round(kg / 2.5) * 2.5;
    const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }), fmt = (kg) => nf.format(kg);
    const maxEl = document.getElementById("rmMax");
    const table = document.getElementById("rmTable");
    table.innerHTML = zones.map(([p, what]) =>
      `<li><span class="rm__pct">${p}%</span><span class="rm__what">${what}</span><span class="rm__kg"></span><span class="rm__bar"><i></i></span></li>`
    ).join("");
    const rows = [...table.children];
    const setFill = (el) => el.style.setProperty("--fill", ((el.value - el.min) / (el.max - el.min)) * 100 + "%");

    let last = null;
    const calc = () => {
      const w = Number(rmW.value), r = Number(rmR.value);
      const max = r === 1 ? w : round(w * (1 + r / 30));
      document.getElementById("rmWeightOut").textContent = fmt(w) + tr(" кг");
      document.getElementById("rmRepsOut").textContent = r;
      maxEl.firstChild.textContent = fmt(max);
      if (last !== null && last !== max) {
        maxEl.classList.remove("pop"); void maxEl.offsetWidth; maxEl.classList.add("pop");
      }
      last = max;
      rows.forEach((li, i) => {
        li.querySelector(".rm__kg").textContent = fmt(round(max * zones[i][0] / 100)) + tr(" кг");
        li.querySelector(".rm__bar i").style.width = zones[i][0] + "%";
      });
      setFill(rmW); setFill(rmR);
    };
    [rmW, rmR].forEach((el) => el.addEventListener("input", calc));

    // Копчиња − / + (држи за брзо менување)
    document.querySelectorAll(".rm__step").forEach((btn) => {
      const el = document.getElementById(btn.dataset.target);
      const step = () => {
        el.value = Number(el.value) + Number(btn.dataset.dir) * Number(el.step);
        calc();
      };
      let hold, repeat;
      const stop = () => { clearTimeout(hold); clearInterval(repeat); };
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault(); step();
        hold = setTimeout(() => { repeat = setInterval(step, 70); }, 400);
      });
      ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => btn.addEventListener(ev, stop));
      btn.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); step(); } });
    });

    calc();
  }

  // ===== „Отворено сега“ (по време во Скопје): на почетокот и во менито =====
  const marks = document.querySelectorAll("[data-status]");
  if (marks.length) {
    // часовите ги запишува панелот на сопственикот: w = понеделник до недела, x = посебни денови
    const { w, x } = JSON.parse(document.getElementById("rabotno-vreme").dataset.hours);
    const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Skopje", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const update = () => {
      const p = Object.fromEntries(fmt.formatToParts(new Date()).map((q) => [q.type, q.value])), now = p.hour + ":" + p.minute;
      const day = (n) => new Date(Date.UTC(p.year, p.month - 1, +p.day + n));
      const plan = (n) => { const d = day(n), k = d.toISOString().slice(0, 10); return k in x ? x[k] : w[(d.getUTCDay() + 6) % 7]; };
      const today = plan(0), isOpen = !!today && now >= today[0] && now < today[1];
      let text = tr("Затворено");
      if (isOpen) text = tr("Отворено сега · до ") + today[1];
      else for (let n = 0; n < 15; n++) {
        const t = plan(n);
        if (!t || (!n && now >= t[0])) continue;
        text += tr(" · отвораме ") + (n > 1 ? `${tr("на ")}${day(n).getUTCDate()}.${day(n).getUTCMonth() + 1}. ` : n ? tr("утре ") : "") + tr("во ") + t[0];
        break;
      }
      marks.forEach((el) => {
        el.classList.toggle("open", isOpen);
        el.classList.toggle("closed", !isOpen);
        el.lastElementChild.textContent = text;
      });
      // известување и посебни денови: по последниот ден сами исчезнуваат
      const key = day(0).toISOString().slice(0, 10);
      document.querySelectorAll("[data-until]").forEach((el) => { if (el.dataset.until < key) el.remove(); });
    };
    update();
    setInterval(update, 60000);
  }

  // ===== Бројки што се бројат кога ќе се појават =====
  const forms = {}, fmtNum = (n, dec) => (forms[dec] ||= new Intl.NumberFormat(locale, { minimumFractionDigits: dec, maximumFractionDigits: dec })).format(n);
  const countUp = (el) => {
    const target = Number(el.dataset.count);
    const dec = Number(el.dataset.decimals || 0);
    const node = el.firstChild; // текстот пред <small>
    const start = performance.now(), dur = 1600;
    const tick = (now) => {
      const t = Math.min((now - start) / dur, 1);
      const eased = 1 - (1 - t) ** 3;
      const txt = fmtNum(target * eased, dec);
      if (node.data !== txt) node.data = txt; // се пишува само кога бројката навистина ќе се смени
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const counter = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    counter.unobserve(e.target);
    // во почетниот дел почекај да заврши интрото
    const wait = e.target.closest(".hero") && !introDone ? 2600 : 0;
    setTimeout(() => countUp(e.target), wait);
  }), { threshold: 0.6 });
  document.querySelectorAll("[data-count]").forEach((el) => {
    el.firstChild.textContent = fmtNum(0, Number(el.dataset.decimals || 0));
    counter.observe(el);
  });

  // ===== Liquid glass: светлина од местото каде што притиснал прстот =====
  document.addEventListener("pointerdown", (e) => {
    const btn = e.target.closest(".btn");
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    btn.style.setProperty("--x", e.clientX - r.left + "px");
    btn.style.setProperty("--y", e.clientY - r.top + "px");
    btn.classList.add("glow");
    const off = () => setTimeout(() => btn.classList.remove("glow"), 180);
    btn.addEventListener("pointerup", off, { once: true });
    btn.addEventListener("pointerleave", off, { once: true });
    btn.addEventListener("pointercancel", off, { once: true });
  });

  // ===== Програми: панелот под глувчето, допирот или фокусот се шири, другите се собираат (на телефон сите се отворени) =====
  const progs = [...document.querySelectorAll(".prog")], openProg = (e) => { const p = e.target.closest(".prog"); if (p) progs.forEach((q) => q.classList.toggle("on", q === p)); };
  progs[0]?.parentElement.addEventListener("pointerover", (e) => { if (e.pointerType === "mouse") openProg(e); });
  progs[0]?.parentElement.addEventListener("click", openProg);
  progs[0]?.parentElement.addEventListener("focusin", openProg);

  // ===== „За нас“: светлина што го следи глувчето по плочките =====
  document.querySelector(".bento")?.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    document.querySelectorAll(".tile").forEach((t) => { const r = t.getBoundingClientRect(); t.style.setProperty("--mx", e.clientX - r.left + "px"); t.style.setProperty("--my", e.clientY - r.top + "px"); });
  }, { passive: true });

  // ===== Лизгачки ленти: дуплирање за бесконечна јамка =====
  document.querySelectorAll(".marquee__track").forEach((track) => {
    const group = track.firstElementChild;
    group.innerHTML += group.innerHTML; // подолга група за широки екрани
    track.append(group.cloneNode(true));
  });

  // ===== Лентите, пулсот и позадините стојат додека се надвор од екранот =====
  const still = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("is-off", !e.isIntersecting)), { rootMargin: "80px 0px" });
  document.querySelectorAll(".marquee, .hero__bg, .pulse, .gymbg, .hall__frame, .tile, .voices, .prog, .price--lead").forEach((el) => still.observe(el));

  // ===== Година во футерот =====
  document.getElementById("year").textContent = new Date().getFullYear();
}
