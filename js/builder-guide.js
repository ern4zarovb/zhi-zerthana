// Конструктор учителя: Бекболат (1) объясняет, как пользоваться (экскурсия по форме),
// (2) пока идёт генерация, выходит из угла экрана и говорит разные фразы.
// Логику конструктора (constructor.js) не меняем: слушаем #status.
import { createCornerGuide } from "./corner-guide.js";

const $ = (s) => document.querySelector(s);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const P = "img/guides/bekbolat-";

// ───────── 1. Экскурсия ─────────
const STEPS = [
  { t: "Сәлем! Мен Бекболатпын. Тапсырма қосу бірнеше қадамнан тұрады, қазір бәрін көрсетемін." },
  { sel: "task", t: "Есептің мәтінін жаз немесе кітаптағы есептің фотосын жүкте. Мәтін мен фотоны бірге де беруге болады." },
  { sel: "opts", t: "Құралды (Desmos немесе GeoGebra), деңгей санын және сыныпты таңда. Сынып бос қалса, Gemini өзі анықтайды." },
  { sel: "go", t: "Енді «Тапсырманы құрастыру» батырмасын бас. Gemini сызба мен ишараларды жасайды, жүйе оларды тексереді. Мен жанында тұрып, қалай жүріп жатқанын айтып тұрамын." },
  { sel: "result", t: "Дайын тапсырма осы жерде пайда болады. Тексеруден өтсе, оны «ЖИ-шеберхана» бөліміне қосуға болады." },
];
let step = 0;
const els = { n: $("#tour-next"), p: $("#tour-prev"), t: $("#tour-text"), s: $("#tour-step") };

function focusTarget(sel) {
  document.querySelectorAll(".tour-focus").forEach((e) => e.classList.remove("tour-focus"));
  if (!sel) return;
  const el = document.querySelector(`[data-tour="${sel}"]`);
  if (!el) return;
  el.classList.add("tour-focus");
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
}

function showStep(i, { scroll = true } = {}) {
  step = Math.max(0, Math.min(STEPS.length - 1, i));
  const s = STEPS[step];
  const swap = () => {
    els.t.textContent = s.t;
    els.s.textContent = step ? `${step} / ${STEPS.length - 1} қадам` : "";
    els.p.hidden = step === 0;
    els.n.textContent = step === 0 ? "Бастайық" : step === STEPS.length - 1 ? "Қайта көрсет" : "Келесі";
    els.t.classList.remove("is-swap"); els.s.classList.remove("is-swap");
  };
  if (reduce) swap(); else { els.t.classList.add("is-swap"); els.s.classList.add("is-swap"); setTimeout(swap, 150); }
  if (scroll) focusTarget(s.sel);
}
els.n.addEventListener("click", () => showStep(step === STEPS.length - 1 ? 0 : step + 1));
els.p.addEventListener("click", () => showStep(step - 1));
showStep(0, { scroll: false });
// Формадағы жұмыс басталса, жарықтандыру кедергі болмасын
document.addEventListener("focusin", (e) => { if (e.target.closest("#builder-form")) document.querySelectorAll(".tour-focus").forEach((x) => x.classList.remove("tour-focus")); });

// ───────── 2. Бекболат ожидания: выходит из угла и говорит ─────────
const guide = createCornerGuide({
  label: "Бекболат",
  poses: {
    idle: `${P}explaining_open.webp`, think: `${P}thinking.webp`, laptop: `${P}holding_laptop.webp`,
    tablet: `${P}holding_tablet.webp`, idea: `${P}pointing_up_idea.webp`,
    ok: `${P}surprised_aha.webp`, err: `${P}shrug_question.webp`,
  },
});

const POOLS = {
  work: [
    ["Жақында дайын болады…", "think"],
    ["Тапсырмаңыз әзірленуде…", "laptop"],
    ["Есептің шартын мұқият оқып жатырмын…", "think"],
    ["Аздап қалды, шыдай тұрыңыз!", "idea"],
    ["Графикті сызып жатырмын…", "tablet"],
    ["Ишараларды ойластырып жатырмын…", "think"],
    ["Жүгірткілерді реттеп жатырмын…", "laptop"],
    ["Тағы бір сәт, дайын болуға жақын!", "idea"],
  ],
  check: [
    ["Енді жауабын тексеріп жатырмын…", "laptop"],
    ["Терминдерді қарап жатырмын…", "think"],
    ["Сызба дұрыс екенін көріп жатырмын…", "tablet"],
    ["Осыған дейін аз қалды!", "idea"],
  ],
  repair: [
    ["Қате шықты, мен оны түзетіп жатырмын…", "think"],
    ["Gemini-мен бірге түзетіп жатырмын…", "laptop"],
    ["Түзету көп уақыт алмайды!", "idea"],
  ],
  publish: [
    ["Тапсырманы каталогқа қосып жатырмын…", "laptop"],
    ["Соңғы қадам, сәл күте тұр!", "idea"],
  ],
};

let timer = 0, pool = null, idx = 0;
const TITLES = { work: "Құрастырып жатырмын", check: "Тексеріп жатырмын", repair: "Түзетіп жатырмын", publish: "Қосып жатырмын" };

function tick() {
  const [text, pose] = POOLS[pool][idx % POOLS[pool].length];
  guide.say({ title: TITLES[pool], text, pose, kind: "wait" });
  idx += 1;
}
function work(kind) {
  if (pool === kind && timer) return;
  pool = kind; idx = 0;
  clearInterval(timer);
  tick();
  timer = setInterval(tick, 3600);
}
function stopWork() { clearInterval(timer); timer = 0; pool = null; }

const statusEl = $("#status");
let prev = "";
function onStatus() {
  const cls = statusEl.className, text = statusEl.textContent.trim();
  const key = cls + "|" + text;
  if (key === prev) return;
  prev = key;
  if (cls.includes("is-busy")) {
    work(/тексеріл/i.test(text) ? "check" : /түзет/i.test(text) ? "repair" : /қосылып/i.test(text) ? "publish" : "work");
    return;
  }
  stopWork();
  if (cls.includes("is-error")) {
    guide.say({ title: "Қате шықты", text, pose: "err", kind: "err" });
  } else if (/^Дайын/.test(text)) {
    guide.say({ title: "Дайын!", text: "Тапсырма құрастырылды. Оң жақтан қарап көр.", pose: "ok", kind: "ok", stay: 8000 });
    document.querySelector('[data-tour="result"]')?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  } else if (/Тоқтатылды/.test(text)) {
    guide.hide();
  }
}
new MutationObserver(onStatus).observe(statusEl, { attributes: true, childList: true, characterData: true, subtree: true });
guide.onTap(() => guide.say({ title: "Кеңес", text: "Есептің мәтінін жаз не фотосын жүкте, сосын «Тапсырманы құрастыру» батырмасын бас. Қалғанын мен айтып тұрамын.", pose: "idle", kind: "hint" }));
