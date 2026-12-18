// Страница задачи: проводник выглядывает из нижнего угла и «говорит» в облачке.
// Слушаем #feedback (ишара, дұрыс жауап, қате) — код проверки задачи не меняем.
import { createCornerGuide } from "./corner-guide.js";

const fb = document.getElementById("feedback");
const graph = document.getElementById("graph");
const next = document.getElementById("next-level");
const P = "img/guides/";

const g = createCornerGuide({
  label: "Жолбасшы",
  poses: {
    idle: `${P}aruzhan-explaining_open.webp`, wave: `${P}aruzhan-greeting_wave.webp`,
    hint: `${P}nursulu-pointing_right.webp`, hint2: `${P}nursulu-thinking.webp`,
    ok: `${P}erzhan-thumbs_up.webp`, err: `${P}erzhan-shrug_question.webp`, aha: `${P}bekbolat-surprised_aha.webp`,
  },
});
document.body.classList.add("has-corner");

const TIP = {
  title: "Кеңес", pose: "idle", kind: "hint",
  text: "Алдымен жүгірткіні жылжытып көр, жауабың дайын болса «Тексеру» батырмасын бас. Қателессең, мен ишара беремін.",
};
g.onTap(() => g.say({ ...(g.last ?? TIP), stay: 0 }));

let hints = 0;
function onFeedback() {
  if (fb.hidden) { hints = 0; if (g.isOpen) g.hide(); return; }
  const title = fb.querySelector("strong")?.textContent ?? "";
  const html = fb.querySelector("span")?.innerHTML ?? "";
  if (fb.classList.contains("feedback--ok")) {
    g.say({ title, html, kind: "ok", pose: next.hidden ? "aha" : "ok" });
  } else if (fb.classList.contains("feedback--hint")) {
    hints += 1;
    g.say({ title, html, kind: "hint", pose: hints % 2 ? "hint" : "hint2" });
  } else if (fb.classList.contains("feedback--err")) {
    g.say({ title, html, kind: "err", pose: "err" });
  }
}
new MutationObserver(onFeedback).observe(fb, { attributes: true, attributeFilter: ["class", "hidden"], childList: true });

// Тапсырма табылмаса, проводник мұны өзі айтады
const titleEl = document.getElementById("task-title");
new MutationObserver(() => {
  if (/табылмады/i.test(titleEl.textContent)) g.say({ title: "Ой…", kind: "err", pose: "err", text: "Бұл тапсырма табылмады. Тізімге оралып, басқасын таңдап көр." });
}).observe(titleEl, { childList: true, characterData: true, subtree: true });

// Бір сессияда бір рет қана амандасады; әрі қарай өздігінен кірмейді
function greet() {
  if (sessionStorage.getItem("zz-greeted")) return;
  sessionStorage.setItem("zz-greeted", "1");
  g.say({ title: "Сәлем!", kind: "hint", pose: "wave", stay: 9000,
    text: "Шартын оқы да, жүгірткіні жылжыт. Жауабың дайын болса, «Тексеру» батырмасын бас." });
}
const ready = () => !graph.classList.contains("is-loading");
if (ready()) setTimeout(greet, 900);
else {
  // сызба жүктелгенше Нұрсұлу ойланып тұрады
  g.say({ text: "Сызба жүктелуде, сәл күте тұр…", kind: "wait", pose: "hint2" });
  const mo = new MutationObserver(() => {
    if (!ready()) return;
    mo.disconnect();
    if (!/Сызба жүктелуде/.test(g.last?.text ?? "") || g.last?.kind !== "wait") return;
    g.hide(); setTimeout(greet, 700);
  });
  mo.observe(graph, { attributes: true, attributeFilter: ["class"] });
}
