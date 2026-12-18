// Басып шығаруға арналған конспект (doc=konspekt) және бір беттік шпаргалка (doc=shpargalka).
// PDF-ті scripts/make_lecture_pdfs.js осы беттен жасайды.
const q = new URLSearchParams(location.search);
const id = q.get("id");
const doc = q.get("doc") === "shpargalka" ? "shpargalka" : "konspekt";
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const L = await (await fetch(`lectures/${id}.json`)).json();
const G = (who, pose) => `img/guides/${who}-${pose}.webp`;

const head = (kick, who, pose) => `
  <header class="pr-head">
    <div>
      <p class="kick">ЖИ-Зертхана · ${kick}</p>
      <h1>${esc(L.title)}</h1>
      <ul class="tags"><li>${esc(L.grade)}</li><li>${esc(L.topic)}</li><li>Desmos</li><li>GeoGebra</li></ul>
    </div>
    <img src="${G(who, pose)}" alt="" width="560" height="617">
  </header>`;
const foot = `<footer class="pr-foot"><span>Абай атындағы ҚазҰПУ · Математика – Физика · 2026</span><span>ЖИ-Зертхана · дәріс ${L.n}</span></footer>`;
const cmdList = (rows) => `<table class="cmds"><tbody>${rows.map(([c, t]) => `<tr><td><span class="cmd">${esc(c)}</span></td><td>${esc(t)}</td></tr>`).join("")}</tbody></table>`;

let html;
if (doc === "konspekt") {
  const desmos = L.practice.desmos.steps.filter((s) => s.code?.length);
  const ggb = L.practice.ggb.steps.filter((s) => s.code?.length);
  const build = (steps) => `<ol>${steps.map((s) => `<li><b>${esc(s.title)}.</b> ${s.code.map((c) => `<code>${esc(c)}</code>`).join(" ")}</li>`).join("")}</ol>`;
  html = `<div class="sheet">${head("конспект", "aruzhan", "explaining_open")}
    ${L.cheat.konspekt.map((s) => `<section class="pr-sec"><h2>${esc(s.h)}</h2><ul>${s.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></section>`).join("")}
    <div class="pr-two">
      <section class="pr-box pr-box--d"><h3>Desmos-та салу</h3>${build(desmos)}</section>
      <section class="pr-box pr-box--g"><h3>GeoGebra-да салу</h3>${build(ggb)}</section>
    </div>${foot}</div>`;
} else {
  const s = L.cheat.sheet;
  html = `<div class="sheet">${head("шпаргалка", "nursulu", "pointing_right")}
    <div class="cards">${s.cards.map((c) => `<div class="card-s"><h3>${esc(c.h)}</h3>${c.tex ? `<div class="tex">$${esc(c.tex)}$</div>` : `<p>${esc(c.note)}</p>`}</div>`).join("")}</div>
    <div class="pr-two">
      <section class="pr-box pr-box--d"><h3>Desmos командалары</h3>${cmdList(s.desmos)}</section>
      <section class="pr-box pr-box--g"><h3>GeoGebra командалары</h3>${cmdList(s.ggb)}</section>
    </div>${foot}</div>`;
}
document.title = `${doc === "konspekt" ? "Конспект" : "Шпаргалка"}: ${L.title}`;
const root = document.getElementById("doc");
root.innerHTML = html;
// card h3 мен ұяшықтардағы $…$ формулалары да KaTeX арқылы көрсетіледі
const run = () => { window.renderMathInElement?.(root, { delimiters: [{ left: "$", right: "$", display: false }], throwOnError: false }); document.body.dataset.ready = "1"; };
if (window.renderMathInElement) run(); else addEventListener("load", run, { once: true });
