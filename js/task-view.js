// Интерактивное представление задачи: уровни, проверка, ишара, журнал попыток.
// Используется страницей задачи (task.html) и предпросмотром конструктора учителя (constructor.html).
import { isCorrect, matchRule, HintTracker, logAttempt } from "./checker.js";
import { createDesmosEngine } from "./desmos-task.js";
import { createGgbEngine } from "./ggb-task.js";

export function renderMath(el) {
  window.renderMathInElement?.(el, {
    delimiters: [{ left: "$", right: "$", display: false }],
    throwOnError: false,
  });
}

export function setText(el, text) {
  el.textContent = text;
  renderMath(el);
}

// root — элемент, внутри которого есть разметка задачи (см. task.html).
// Возвращает { unmount, selectLevel, diagnose, engine }.
export async function mountTask(task, root, { log = true } = {}) {
  const $ = (sel) => root.querySelector(sel);
  const ac = new AbortController();
  const on = (el, ev, fn) => el.addEventListener(ev, fn, { signal: ac.signal });
  const graphEl = $("#graph");
  const feedback = $("#feedback");
  const record = (e) => log && logAttempt(e);

  $("#task-title").textContent = task.title;
  $("#task-meta").innerHTML = `
    <span class="badge ${task.engine === "desmos" ? "badge--desmos" : "badge--ggb"}">${task.engine === "desmos" ? "Desmos" : "GeoGebra"}</span>
    <span class="badge"></span>`;
  $("#task-meta .badge:last-child").textContent = task.grade || "";
  setText($("#task-goal"), task.goal || "");

  const tabs = $("#levels");
  tabs.replaceChildren();
  task.levels.forEach((lv, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "level-tab";
    b.role = "tab";
    b.textContent = lv.level;
    on(b, "click", () => selectLevel(i));
    tabs.appendChild(b);
  });

  graphEl.classList.add("is-loading");
  graphEl.replaceChildren();
  let engine;
  try {
    engine = task.engine === "desmos"
      ? await createDesmosEngine(graphEl, $("#controls"))
      : await createGgbEngine(graphEl, $("#controls"), task);
  } catch (e) {
    graphEl.innerHTML = `<p class="graph-error"></p>`;
    graphEl.querySelector("p").textContent = e.message;
    graphEl.classList.remove("is-loading");
    return { unmount: () => ac.abort(), selectLevel: () => {}, diagnose: async () => [e.message], engine: null };
  }
  graphEl.classList.remove("is-loading");

  const hints = new HintTracker();
  let current = 0;
  let attempts = 0;
  let solved = false;

  function showFeedback(kind, title, body) {
    feedback.hidden = false;
    feedback.className = `feedback feedback--${kind}`;
    feedback.innerHTML = `<strong></strong><span></span>`;
    feedback.querySelector("strong").textContent = title;
    setText(feedback.querySelector("span"), body);
  }

  function selectLevel(i) {
    current = i;
    attempts = 0;
    solved = false;
    hints.reset();
    [...tabs.children].forEach((b, j) => {
      b.setAttribute("aria-selected", String(j === i));
      b.classList.toggle("is-active", j === i);
    });
    const lv = task.levels[i];
    setText($("#statement"), lv.statement);
    feedback.hidden = true;
    $("#solution").hidden = true;
    $("#show-solution").hidden = true;
    $("#next-level").hidden = true;
    $("#check").disabled = false;
    engine.loadLevel(lv);
  }

  on($("#check"), "click", () => {
    const lv = task.levels[current];
    const values = engine.getValues();
    if (Object.values(values).some((v) => Number.isNaN(v))) {
      showFeedback("err", "Жауап енгізілмеді", "Алдымен санды жазыңыз.");
      return;
    }
    attempts += 1;
    if (isCorrect(lv, values)) {
      solved = true;
      record({ task: task.id, level: lv.level, correct: true, attempts, rule: null });
      showFeedback("ok", "Жауабыңыз дұрыс!", lv.solution);
      engine.onSolved();
      $("#check").disabled = true;
      $("#show-solution").hidden = true;
      $("#next-level").hidden = current >= task.levels.length - 1;
      return;
    }
    const ruleIdx = matchRule(lv, values);
    const h = hints.next(lv, ruleIdx);
    record({ task: task.id, level: lv.level, correct: false, attempts, rule: ruleIdx, values });
    showFeedback("hint", `Ишара ${h.step}/${h.total}`, h.text);
    if (attempts >= 3) $("#show-solution").hidden = false;
  });

  on($("#show-solution"), "click", () => {
    const sol = $("#solution");
    sol.hidden = false;
    setText(sol.querySelector("p"), task.levels[current].solution);
    if (!solved) record({ task: task.id, level: task.levels[current].level, correct: false, attempts, rule: "solution-viewed" });
  });

  on($("#next-level"), "click", () => selectLevel(current + 1));

  selectLevel(0);

  // Ошибки построения по каждому уровню (команды GeoGebra / выражения Desmos).
  async function diagnose() {
    const out = [];
    for (let i = 0; i < task.levels.length; i++) {
      selectLevel(i);
      const errs = await engine.diagnose();
      errs.forEach((e) => out.push(`${task.levels[i].level}-деңгей: ${e}`));
    }
    selectLevel(0);
    return out;
  }

  return {
    engine,
    selectLevel,
    diagnose,
    unmount() {
      ac.abort();
      engine.destroy?.();
    },
  };
}
