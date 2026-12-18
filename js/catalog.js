// Каталог задач: 12 задач из tasks/index.json, категория «ЖИ-шеберхана» (tasks/workshop.json) и фильтры.
// Карточки — «терезелер»: тайтл-жолақтан сүйреп жылжытуға болады (тек тінтуір/қалам; сенсорда айналдыру бұзылмайды).
import { listCustomTasks } from "./custom-tasks.js";
import { listWorkshop } from "./workshop.js";
import { observe } from "./motion.js";

// Тексты задач «ЖИ-шеберхана» пришли от ИИ — вставляем их только через экранирование.
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const list = document.getElementById("catalog");
const wsSection = document.getElementById("workshop");
const wsList = document.getElementById("workshop-catalog");
const chipBox = document.getElementById("filters");
const searchEl = document.getElementById("task-search");
const countEl = document.getElementById("task-count");
const emptyEl = document.getElementById("task-empty");
const resetBtn = document.getElementById("board-reset");
const limit = Number(list?.dataset.limit) || 0; // на главной показываем только первые N карточек, без фильтров
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Цвет окна: чередуем четыре цвета палитры
const WIN = [
  ["var(--sun)", "#FFE9A6"], ["var(--sky-deep)", "var(--sky)"], ["var(--mint)", "var(--mint-soft)"], ["var(--clay)", "var(--clay-soft)"],
];

// Мини-чертёж на окне подбирается по теме задачи
const ART = {
  linear: `<path d="M14 74 L146 18"/><circle cx="80" cy="46" r="6" class="dot"/>`,
  quadratic: `<path d="M16 14 Q80 124 144 14"/><circle cx="80" cy="64" r="6" class="dot"/>`,
  system: `<path d="M14 74 L146 22"/><path d="M14 22 L146 74"/><circle cx="80" cy="48" r="7" class="dot"/>`,
  oscillation: `<path d="M8 46 C28 -2 50 -2 70 46 S112 94 132 46 S150 24 154 30"/>`,
  tangent: `<path d="M14 76 Q80 -16 146 76"/><path d="M34 22 L126 22" class="thin"/><circle cx="80" cy="22" r="6" class="dot"/>`,
  hooke: `<path d="M8 46 L30 46 L38 24 L52 68 L66 24 L80 68 L94 24 L108 68 L116 46 L152 46"/>`,
  centers: `<path d="M80 10 L148 80 L12 80 Z"/><circle cx="80" cy="58" r="22"/><circle cx="80" cy="58" r="4" class="dot"/>`,
  pythagoras: `<path d="M28 78 L28 26 L108 78 Z"/><path d="M28 78 h14 v-14 h-14" class="thin"/>`,
  inscribed: `<circle cx="80" cy="46" r="38"/><path d="M80 8 L113 64 L47 64 Z"/>`,
  forces: `<rect x="52" y="40" width="56" height="34" rx="6"/><path d="M80 40 L80 10 M74 18 L80 8 L86 18"/><path d="M110 58 L150 58 M142 52 L152 58 L142 64"/>`,
  riemann: `<path d="M12 78 Q80 -30 148 78" class="thin"/><rect x="22" y="54" width="18" height="24" rx="2"/><rect x="42" y="34" width="18" height="44" rx="2"/><rect x="62" y="26" width="18" height="52" rx="2"/><rect x="82" y="26" width="18" height="52" rx="2"/><rect x="102" y="34" width="18" height="44" rx="2"/><rect x="122" y="54" width="18" height="24" rx="2"/>`,
  box: `<path d="M34 34 L104 34 L104 80 L34 80 Z M34 34 L58 12 L128 12 L104 34 M128 12 L128 58 L104 80"/>`,
};
const artFor = (id) => ART[String(id).split("-").pop()] ?? ART.oscillation;

function card(t, i) {
  const li = document.createElement("li");
  const [c, soft] = WIN[i % WIN.length];
  li.className = `task-card win${t.ready ? "" : " is-soon"}`;
  li.style.cssText = `--win:${c}; --win-soft:${soft}; --i:${i % 8}`;
  li.dataset.engine = t.engine;
  li.dataset.physics = t.physics;
  li.dataset.aiError = t.aiError;
  li.dataset.workshop = Boolean(t.workshop || t.custom);
  li.dataset.topic = t.topic ?? "";
  li.dataset.title = String(t.title ?? "").toLowerCase();
  const engine = t.engine === "desmos" ? "Desmos" : "GeoGebra";
  const badges = [
    `<span class="badge">${esc(t.grade)}</span>`,
    t.physics ? `<span class="badge badge--phys">Физика</span>` : "",
    t.aiError ? `<span class="badge badge--ai">ЖИ қатесін тап</span>` : "",
    t.custom ? `<span class="badge">Тек осы браузерде</span>` : "",
  ].join("");
  const num = t.workshop ? `Ш${t.n}` : t.custom ? "Ш" : String(t.n).padStart(2, "0");
  const href = t.custom ? `task.html?custom=${encodeURIComponent(t.id)}` : `task.html?id=${encodeURIComponent(t.id)}`;
  const art = `<svg class="win-art" viewBox="0 0 160 92" aria-hidden="true">${artFor(t.id)}</svg>`;
  const bar = `<div class="win-bar"><span class="win-engine">${engine}</span><span class="win-num">${num}</span><span class="win-grip" aria-hidden="true"></span></div>`;
  li.innerHTML = t.ready
    ? `${bar}<a class="task-link" href="${href}">${art}
         <h3 class="task-name">${esc(t.title)}</h3>
         <div class="task-badges">${badges}</div>
         <span class="task-topic">${esc(t.topic)}</span>
       </a>`
    : `${bar}<div class="task-link" aria-disabled="true">${art}
         <h3 class="task-name">${esc(t.title)}</h3>
         <div class="task-badges">${badges}</div>
         <span class="task-topic">Дайындалуда</span>
       </div>`;
  enableDrag(li);
  observe(li);
  return li;
}

// ───────── Сүйреу ─────────
// Рука ведёт окно 1:1 (transform), на отпускании окно остаётся там, где его оставили.
let zTop = 10;
const moved = new Set();

function enableDrag(li) {
  const bar = li.querySelector(".win-bar");
  let ox = 0, oy = 0, sx = 0, sy = 0, active = false;
  li._pos = () => [ox, oy];
  li._set = (x, y) => { ox = x; oy = y; li.style.transform = x || y ? `translate3d(${x}px, ${y}px, 0)` : ""; };

  bar.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" || e.button !== 0) return;
    li.getAnimations().forEach((a) => a.cancel());
    active = true;
    bar.setPointerCapture(e.pointerId);
    sx = e.clientX - ox; sy = e.clientY - oy;
    li.style.zIndex = String(++zTop);
    li.classList.add("is-dragging");
  });
  bar.addEventListener("pointermove", (e) => {
    if (!active) return;
    ox = e.clientX - sx; oy = e.clientY - sy;
    li.style.transform = `translate3d(${ox}px, ${oy}px, 0) rotate(-0.8deg)`;
  });
  const end = () => {
    if (!active) return;
    active = false;
    li.classList.remove("is-dragging");
    li.style.transform = `translate3d(${ox}px, ${oy}px, 0)`;
    if (ox || oy) { moved.add(li); if (resetBtn) resetBtn.hidden = false; }
  };
  bar.addEventListener("pointerup", end);
  bar.addEventListener("pointercancel", end);
  bar.addEventListener("lostpointercapture", end);
  // Двойное нажатие на полосу возвращает окно на место
  bar.addEventListener("dblclick", () => settle(li));
}

// Возврат на место: пружинная кривая, прерывается новым касанием
function settle(li) {
  const [x, y] = li._pos();
  if (!x && !y) return;
  const from = `translate3d(${x}px, ${y}px, 0)`;
  li._set(0, 0);
  moved.delete(li);
  if (!moved.size && resetBtn) resetBtn.hidden = true;
  if (reduce) return;
  li.animate([{ transform: from }, { transform: "translate3d(0,0,0)" }], { duration: 520, easing: "cubic-bezier(0.32, 0.72, 0, 1)" });
}
resetBtn?.addEventListener("click", () => [...moved].forEach(settle));

let filter = "all";
let query = "";
const allCards = () => [...(list?.children ?? []), ...(wsList?.children ?? [])];

function matches(li, f) {
  return f === "all"
    || (f === "desmos" && li.dataset.engine === "desmos")
    || (f === "geogebra" && li.dataset.engine === "geogebra")
    || (f === "physics" && li.dataset.physics === "true")
    || (f === "aiError" && li.dataset.aiError === "true")
    || (f === "workshop" && li.dataset.workshop === "true")
    || (f.startsWith("topic:") && li.dataset.topic === f.slice(6));
}

function applyFilter() {
  let shown = 0;
  for (const li of allCards()) {
    const show = matches(li, filter) && (!query || (li.dataset.title ?? "").includes(query));
    li.hidden = !show;
    if (show) shown += 1;
  }
  if (wsSection) wsSection.hidden = !wsList.children.length || ![...wsList.children].some((li) => !li.hidden);
  if (countEl) countEl.textContent = String(shown);
  if (emptyEl) emptyEl.hidden = shown > 0;
}

chipBox?.addEventListener("click", (e) => {
  const c = e.target.closest(".chip[data-filter]");
  if (!c) return;
  chipBox.querySelectorAll(".chip[data-filter]").forEach((x) => x.classList.toggle("is-active", x === c));
  filter = c.dataset.filter;
  applyFilter();
  if (filter === "workshop" && wsSection && !wsSection.hidden) wsSection.scrollIntoView({ behavior: "smooth", block: "start" });
});
searchEl?.addEventListener("input", () => { query = searchEl.value.trim().toLowerCase(); applyFilter(); });

// Тақырып сүзгілері тапсырмалардың өз деректерінен жасалады
function topicChips(tasks) {
  if (!chipBox) return;
  const box = document.getElementById("topic-chips");
  if (!box) return;
  [...new Set(tasks.map((t) => t.topic).filter(Boolean))].forEach((topic) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "chip"; b.dataset.filter = `topic:${topic}`; b.textContent = topic;
    box.appendChild(b);
  });
}

// ItemList для поисковиков: собирается из тех же данных каталога
function structuredData(tasks) {
  const el = document.getElementById("ld-tasks");
  if (!el) return;
  el.textContent = JSON.stringify({
    "@context": "https://schema.org", "@type": "ItemList", name: "Интерактивті математикалық тапсырмалар",
    itemListElement: tasks.filter((t) => t.ready).map((t, i) => ({
      "@type": "ListItem", position: i + 1, name: t.title,
      url: new URL(`task.html?id=${encodeURIComponent(t.id)}`, location.href).href,
    })),
  });
}

fetch("tasks/index.json")
  .then((r) => r.json())
  .then((data) => {
    const tasks = data.tasks;
    (limit ? tasks.slice(0, limit) : tasks).forEach((t, i) => list.appendChild(card(t, i)));
    topicChips(tasks);
    structuredData(tasks);
    applyFilter();
  })
  .catch(() => {
    list.innerHTML = `<li class="feedback feedback--err">Тапсырмалар тізімі жүктелмеді. Сайтты жергілікті сервер арқылы ашыңыз.</li>`;
  });

// «ЖИ-шеберхана»: задачи с сервера + (без сервера) сохранённые в этом браузере
(async () => {
  if (!wsSection) return;
  const items = [
    ...(await listWorkshop()),
    ...listCustomTasks().map((t) => ({ id: t.id, title: t.title, grade: t.grade, engine: t.engine, topic: "ЖИ-шеберхана",
      ready: true, custom: true })),
  ];
  items.forEach((t, i) => wsList.appendChild(card(t, i + 1)));
  wsSection.hidden = !items.length;
  applyFilter();
  if (location.hash === "#workshop" && items.length) wsSection.scrollIntoView();
})();
