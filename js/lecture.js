// Дәріс беті: JSON-нан теория (Аружан), Desmos/GeoGebra-да салу қадамдары (Нұрсұлу),
// финалда конспект пен шпаргалка (Бекболат) және тапсырмалар (Ержан).
import { observeAll } from "./motion.js";

const P = "img/guides/";
const WHO = {
  aruzhan: { name: "Аружан", color: "var(--c-aruzhan)" },
  nursulu: { name: "Нұрсұлу", color: "var(--c-nursulu)" },
  bekbolat: { name: "Бекболат", color: "var(--c-bekbolat)" },
  erzhan: { name: "Ержан", color: "var(--c-erzhan)" },
};
const img = (who, pose, extra = "") => `${P}${who}-${pose}.webp`;
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

function math(el) {
  const run = () => window.renderMathInElement?.(el, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], throwOnError: false });
  if (window.renderMathInElement) run(); else addEventListener("load", run, { once: true });
}

// ───────── Теория ─────────
function block(b) {
  switch (b.t) {
    case "p": return `<p>${esc(b.x)}</p>`;
    case "formula": return `<div class="formula" role="math">$$${esc(b.x)}$$</div>`;
    case "note": return `<div class="note"><strong>${esc(b.h)}</strong><p>${esc(b.x)}</p></div>`;
    case "example": return `<div class="example"><strong>${esc(b.h)}</strong><p>${esc(b.x)}</p></div>`;
    case "list": return `<ul>${b.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
    case "steps": return `<div class="steps"><strong>${esc(b.h)}</strong><ol>${b.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ol></div>`;
    default: return "";
  }
}

function talk({ who, pose, side, id, no, title, body, cls = "" }) {
  const w = WHO[who];
  return `
  <article class="talk talk--${side} reveal ${cls}" id="${id}" style="--who:${w.color}">
    <figure class="talk-who">
      <img src="${img(who, pose)}" alt="${w.name}" width="560" height="617" loading="lazy" decoding="async">
      <figcaption class="talk-name">${w.name}</figcaption>
    </figure>
    <div class="talk-card">
      ${no ? `<span class="talk-no" aria-hidden="true">${no}</span>` : ""}
      <h2>${esc(title)}</h2>
      ${body}
    </div>
  </article>`;
}

// ───────── Тәжірибе: движки ─────────
const DESMOS_SRC = "https://www.desmos.com/api/v1.11/calculator.js?apiKey=dcb31709b452b1cf9dc26972add0fda6";
const GGB_SRC = "https://www.geogebra.org/apps/deployggb.js";
const loaded = {};
function loadScript(src, ready, err) {
  if (ready()) return Promise.resolve();
  loaded[src] ??= new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = src; s.onload = res; s.onerror = () => rej(new Error(err));
    document.head.append(s);
  });
  return loaded[src];
}

// view [x1,x2,y1,y2] → границы с масштабом 1:1 под размер контейнера
function fitView([x1, x2, y1, y2], w, h) {
  let hw = (x2 - x1) / 2, hh = (y2 - y1) / 2;
  const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
  if (!w || !h) return { left: x1, right: x2, bottom: y1, top: y2 };
  if (hw / hh < w / h) hw = hh * (w / h); else hh = hw * (h / w);
  return { left: cx - hw, right: cx + hw, bottom: cy - hh, top: cy + hh };
}

async function desmosEngine(el, steps, view) {
  await loadScript(DESMOS_SRC, () => window.Desmos, "Desmos жүктелмеді. Интернет байланысын тексеріңіз.");
  const calc = window.Desmos.GraphingCalculator(el, {
    keypad: false, settingsMenu: false, zoomButtons: true, expressionsTopbar: false, border: false,
    pointsOfInterest: false, trace: false, lockViewport: false,
  });
  window.lectureDesmos = calc;
  const have = new Set();
  const put = (e) => {
    const o = { id: e.id };
    if (e.latex) o.latex = e.latex;
    if (e.color) o.color = e.color;
    if (e.label) { o.label = e.label; o.showLabel = true; }
    if (e.dashed) o.lineStyle = window.Desmos.Styles.DASHED;
    if (e.slider) o.sliderBounds = { min: String(e.slider[0]), max: String(e.slider[1]), step: String(e.slider[2]) };
    if (e.latex === undefined && !have.has(e.id)) return;
    calc.setExpression(o); have.add(e.id);
  };
  const fit = () => { const r = el.getBoundingClientRect(); calc.setMathBounds(fitView(view, r.width, r.height)); };
  return {
    show(i, from) {
      if (from === undefined || i < from) { calc.setBlank(); have.clear(); from = -1; }
      for (let s = from + 1; s <= i; s++) (steps[s].add || []).forEach(put);
      if (from === -1) fit();
    },
    resize() { calc.resize(); },
    destroy() { calc.destroy(); },
  };
}

async function ggbEngine(el, steps, view) {
  await loadScript(GGB_SRC, () => window.GGBApplet, "GeoGebra жүктелмеді. Интернет байланысын тексеріңіз.");
  const id = `ggb-${Math.random().toString(36).slice(2, 7)}`;
  el.innerHTML = `<div id="${id}"></div>`;
  const r = el.getBoundingClientRect();
  const api = await new Promise((resolve) => {
    new window.GGBApplet({
      appName: "classic", id, width: Math.round(r.width), height: Math.round(r.height),
      showToolBar: false, showAlgebraInput: false, showMenuBar: false, enableRightClick: false,
      enableLabelDrags: false, showResetIcon: false, perspective: "AG", language: "kk", borderColor: "#FFFFFF",
      appletOnLoad: (a) => resolve(a),
    }, true).inject(id);
  });
  window.lectureGgb = api;
  const fit = () => { const b = el.getBoundingClientRect(); const v = fitView(view, b.width * 0.62, b.height); api.setCoordSystem(v.left, v.right, v.bottom, v.top); };
  return {
    show(i, from) {
      if (from === undefined || i < from) { api.newConstruction(); api.setPerspective("AG"); from = -1; }
      for (let s = from + 1; s <= i; s++) for (const c of steps[s].cmds || []) api.evalCommand(c);
      if (from === -1) fit();
    },
    resize() {},
    destroy() { api.remove?.(); },
  };
}

// Нұрсұлудың қадамдық панелі
function labTemplate(tab, data) {
  const poses = [...new Set(data.steps.map((s) => s.pose))];
  return `
  <div class="lab">
    <div class="lab-side">
      <figure class="lab-who" style="margin-inline:8px 0">
        <div class="lab-who-imgs">${poses.map((p) => `<img data-p="${p}" src="${img("nursulu", p)}" alt="" width="560" height="617" decoding="async">`).join("")}</div>
        <figcaption class="lab-name">Нұрсұлу</figcaption>
      </figure>
      <div class="step-card" aria-live="polite">
        <p class="step-kicker"></p>
        <h3></h3>
        <p class="step-text"></p>
        <div class="codes"></div>
        <div class="step-nav">
          <button type="button" class="btn btn--ghost btn--sm" data-nav="prev">← Артқа</button>
          <div class="dots" role="group" aria-label="Қадамдар">${data.steps.map((_, i) => `<button type="button" class="dot-b" data-go="${i}" aria-label="${i + 1}-қадам"></button>`).join("")}</div>
          <button type="button" class="btn btn--sun btn--sm" data-nav="next">Алға →</button>
        </div>
      </div>
      <p class="open-hint">Нағыз ${tab === "desmos" ? "Desmos" : "GeoGebra"} калькуляторын <b>${esc(data.open)}</b> адресінен ашуға болады.</p>
    </div>
    <div class="lab-graph"><div class="live is-loading"></div></div>
  </div>`;
}

function mountLab(root, tab, data, view) {
  root.innerHTML = labTemplate(tab, data);
  const $ = (s) => root.querySelector(s);
  const imgs = [...root.querySelectorAll(".lab-who img")];
  const live = $(".live");
  let eng = null, cur = 0, shown = -1, starting = null, failed = false;

  function ui() {
    const s = data.steps[cur];
    $(".step-kicker").textContent = `${cur + 1} / ${data.steps.length}-қадам`;
    $(".step-card h3").textContent = s.title;
    $(".step-text").textContent = s.text;
    $(".codes").innerHTML = (s.code || []).map((c) => `<div class="code"><code>${esc(c)}</code><button type="button" data-copy="${esc(c)}">Көшіру</button></div>`).join("");
    $(".codes").hidden = !(s.code || []).length;
    math($(".step-card"));
    imgs.forEach((i) => i.classList.toggle("on", i.dataset.p === s.pose));
    root.querySelectorAll(".dot-b").forEach((d, i) => { d.classList.toggle("is-now", i === cur); d.classList.toggle("is-done", i < cur); if (i === cur) d.setAttribute("aria-current", "step"); else d.removeAttribute("aria-current"); });
    $('[data-nav="prev"]').disabled = cur === 0;
    $('[data-nav="next"]').disabled = cur === data.steps.length - 1;
  }
  async function sync() {
    if (!eng || failed) return;
    const from = shown; shown = cur;
    eng.show(cur, cur > from ? from : undefined);
  }
  function go(i) { cur = Math.max(0, Math.min(data.steps.length - 1, i)); ui(); sync(); }

  root.addEventListener("click", (e) => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.dataset.nav === "next") go(cur + 1);
    else if (t.dataset.nav === "prev") go(cur - 1);
    else if (t.dataset.go) go(Number(t.dataset.go));
    else if (t.dataset.copy) {
      navigator.clipboard?.writeText(t.dataset.copy).then(() => { t.textContent = "Көшірілді"; setTimeout(() => (t.textContent = "Көшіру"), 1400); }).catch(() => {});
    }
  });
  ui();

  return {
    async start() {
      if (starting) { eng?.resize(); return starting; }
      starting = (async () => {
        try {
          eng = await (tab === "desmos" ? desmosEngine : ggbEngine)(live, data.steps, view);
          live.classList.remove("is-loading");
          shown = -1; await sync();
        } catch (err) {
          failed = true; live.classList.remove("is-loading");
          live.innerHTML = `<p class="live-err">${esc(err.message)}</p>`;
        }
      })();
      return starting;
    },
  };
}

// ───────── Бет ─────────
function setMeta(lec) {
  document.title = `${lec.title}: дәріс — ЖИ-Зертхана`;
  document.getElementById("meta-desc").content = `${lec.title}: теория және Desmos пен GeoGebra-да сызбаны қадам-қадаммен салу. ${lec.grade}.`;
  document.querySelector('meta[property="og:title"]').content = document.title;
  document.getElementById("ld-lecture").textContent = JSON.stringify({
    "@context": "https://schema.org", "@type": "LearningResource", name: lec.title, inLanguage: "kk",
    educationalLevel: lec.grade, teaches: lec.topic, learningResourceType: "дәріс",
    isPartOf: { "@type": "WebSite", name: "ЖИ-Зертхана" },
  });
}

async function main() {
  const root = document.getElementById("main");
  const id = new URLSearchParams(location.search).get("id");
  let lec;
  try {
    const idx = await (await fetch("lectures/index.json")).json();
    if (!idx.lectures.some((l) => l.id === id)) throw new Error("not found");
    lec = await (await fetch(`lectures/${id}.json`)).json();
    window.__idx = idx;
  } catch {
    root.innerHTML = `<section class="wrap" style="padding-block:80px"><h1>Дәріс табылмады</h1><p><a href="lectures.html">Дәрістер тізіміне оралу</a></p></section>`;
    return;
  }
  setMeta(lec);
  const idx = window.__idx.lectures;
  const next = idx[idx.findIndex((l) => l.id === id) + 1];
  let tasksIdx = [];
  try { tasksIdx = (await (await fetch("tasks/index.json")).json()).tasks; } catch { /* тапсырмалар тізімінсіз де жұмыс істейді */ }
  const tasks = (lec.tasks || []).map((t) => tasksIdx.find((x) => x.id === t)).filter(Boolean);

  const theory = lec.theory.map((s, i) => talk({ who: "aruzhan", pose: s.pose, side: i % 2 ? "r" : "l", id: s.id, no: i + 1, title: s.title, body: s.blocks.map(block).join("") })).join("");
  const sum = lec.summary;
  const recap = talk({ who: "aruzhan", pose: sum.pose, side: lec.theory.length % 2 ? "r" : "l", id: "recap", title: sum.title, cls: "recap", body: `<ul>${sum.items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` });
  const pr = lec.practice;
  const o = lec.outro || { bekbolat: "holding_laptop", erzhan: "thumbs_up" };
  const files = `lectures/files/${lec.id}`;

  root.innerHTML = `
  <section class="hero hero--lecture" aria-labelledby="page-title">
    <div class="hero-bg" aria-hidden="true"><svg viewBox="0 0 1000 700" preserveAspectRatio="none"><path d="M-30 640 C 280 700 560 300 1040 90"/></svg></div>
    <div class="wrap hero-grid">
      <div class="hero-copy">
        <p class="crumbs"><a href="lectures.html">← Барлық дәрістер</a></p>
        <h1 id="page-title" class="hero-title"><span class="line"><span>${esc(lec.title)}</span></span></h1>
        <p class="hero-lead">${esc(lec.lead)}</p>
        <ul class="meta-row"><li>${esc(lec.grade)}</li><li>${lec.minutes} минут</li><li>Desmos</li><li>GeoGebra</li></ul>
        <h2 class="goals-title">Дәрістің соңында сен:</h2>
        <ul class="goals">${lec.goals.map((g) => `<li>${esc(g)}</li>`).join("")}</ul>
      </div>
      <div class="hero-visual"><img class="hero-person" src="${img("aruzhan", lec.heroPose || "greeting_wave")}" width="560" height="617" alt="Аружан" fetchpriority="high"></div>
    </div>
  </section>

  <nav class="toc" aria-label="Дәріс бөлімдері"><div class="wrap">
    <a href="#theory">Теория</a><a href="#practice">Desmos және GeoGebra</a><a href="#finish">Конспект және тапсырмалар</a>
  </div></nav>

  <section class="sect" id="theory" aria-labelledby="theory-h">
    <div class="wrap">
      <div class="sect-head reveal"><h2 id="theory-h" class="big big--sm">Теория: Аружанмен бірге</h2></div>
      <div class="theory">${theory}${recap}</div>
    </div>
  </section>

  <section class="sect sect--ink" id="practice" aria-labelledby="practice-h">
    <div class="wrap">
      <div class="lab-head reveal">
        <h2 id="practice-h" class="big big--sm">${esc(pr.title)}</h2>
        <p>${esc(pr.lead)}</p>
      </div>
      <div class="tool-tabs" role="tablist" aria-label="Құрал">
        <button class="tool-tab" role="tab" id="tab-desmos" aria-controls="panel-desmos" aria-selected="true" type="button">Desmos</button>
        <button class="tool-tab" role="tab" id="tab-ggb" aria-controls="panel-ggb" aria-selected="false" tabindex="-1" type="button">GeoGebra</button>
      </div>
      <div id="panel-desmos" role="tabpanel" aria-labelledby="tab-desmos"></div>
      <div id="panel-ggb" role="tabpanel" aria-labelledby="tab-ggb" hidden></div>
    </div>
  </section>

  <section class="sect sect--white" id="finish" aria-labelledby="finish-h">
    <div class="wrap">
      <div class="sect-head reveal"><h2 id="finish-h" class="big big--sm">Тақырыпты бекіт</h2></div>
      <div class="finale">
        <article class="fin-card fin-card--dl reveal" style="--i:1">
          <span class="fin-sign">Бекболат</span>
          <h2>Конспект пен шпаргалканы жүктеп ал</h2>
          <p>Дәрістің қысқаша мазмұны мен бір беттік формулалар парағы дайын. Басып шығарып, дәптеріңе жапсыр.</p>
          <div class="fin-actions">
            <a class="btn" href="${files}-konspekt.pdf" download>Конспект, PDF <small>— толық мазмұн</small></a>
            <a class="btn btn--sun" href="${files}-shpargalka.pdf" download>Шпаргалка, PDF <small>— бір бет</small></a>
          </div>
          <img class="who" src="${img("bekbolat", o.bekbolat)}" alt="Бекболат" width="560" height="617" loading="lazy">
        </article>
        <article class="fin-card fin-card--go reveal" style="--i:2">
          <span class="fin-sign">Ержан</span>
          <h2>Тапсырмаларды орында</h2>
          <p>Теорияны білу жеткіліксіз, оны қолданып көру керек. Сайттағы тапсырмада жүгірткілерді өзің жылжытасың, ал қателессең, ишара аласың.</p>
          <ul class="fin-tasks">${tasks.map((t) => `<li><a href="task.html?id=${esc(t.id)}"><span class="tn">${String(t.n).padStart(2, "0")}</span>${esc(t.title)}</a></li>`).join("")}</ul>
          <img class="who" src="${img("erzhan", o.erzhan)}" alt="Ержан" width="560" height="617" loading="lazy">
        </article>
      </div>
      <div class="next-lec">
        <p>${next ? `Келесі дәріс: ${esc(next.title)}` : "Басқа дәрістер жақында қосылады."}</p>
        <a class="btn ${next ? "btn--sun" : "btn--ghost"}" href="${next ? `lecture.html?id=${next.id}` : "tasks.html"}">${next ? "Келесі дәріске өту" : "Барлық тапсырмалар"}</a>
      </div>
    </div>
  </section>`;

  math(root);
  observeAll(root);

  // тәжірибе панельдері
  const labs = {
    desmos: mountLab(root.querySelector("#panel-desmos"), "desmos", pr.desmos, pr.desmosView),
    ggb: mountLab(root.querySelector("#panel-ggb"), "ggb", pr.ggb, pr.ggb.view),
  };
  const tabs = [...root.querySelectorAll(".tool-tab")];
  function select(key) {
    for (const t of tabs) {
      const on = t.id === `tab-${key}`;
      t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1;
      root.querySelector(`#${t.getAttribute("aria-controls")}`).hidden = !on;
    }
    labs[key].start();
  }
  tabs.forEach((t) => {
    t.addEventListener("click", () => select(t.id === "tab-desmos" ? "desmos" : "ggb"));
    t.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const other = tabs.find((x) => x !== t); other.focus(); other.click();
    });
  });
  // графикті бөлім көрінгенде ғана жүктейміз
  const io = new IntersectionObserver((en) => { if (en.some((e) => e.isIntersecting)) { io.disconnect(); labs.desmos.start(); } }, { rootMargin: "300px" });
  io.observe(root.querySelector("#practice"));

  // мазмұн-жолақ: белсенді бөлім
  const links = [...root.querySelectorAll(".toc a")];
  const secs = links.map((a) => root.querySelector(a.getAttribute("href")));
  const spy = new IntersectionObserver((en) => {
    for (const e of en) if (e.isIntersecting) links.forEach((a, i) => a.classList.toggle("is-on", secs[i] === e.target));
  }, { rootMargin: "-40% 0px -55% 0px" });
  secs.forEach((s) => s && spy.observe(s));
}
main();
