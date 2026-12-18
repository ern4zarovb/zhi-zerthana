// Проверка задачи в браузере (облегчённый порт ai-pipeline/validate.py).
// Нужна конструктору учителя: всё, что сгенерировал ИИ, проверяется до публикации.
import { isCorrect, matchRule, tolFor, parseNumber } from "./checker.js";
import { evaluate } from "./expr.js";

const WORD = /[A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]+/g;
export const CATEGORY = {
  schema: "Пішім қатесі",
  math: "Математикалық қате",
  term: "Терминологиялық қате",
  pedagogy: "Педагогикалық сәйкессіздік",
  render: "Код қатесі",
};

function stripMath(s) {
  return s.replace(/\$[^$]*\$/g, " ");
}

// Все числа, упомянутые в условии (включая формулы): «1{,}5» → 1.5, «−2» → -2.
export function statementNumbers(text) {
  const s = String(text || "").replace(/[_^]\{?-?\d+\}?/g, " ") // индексы и степени (x_1, x^2) — не данные
    .replace(/\{,\}/g, ".").replace(/(\d),(\d)/g, "$1.$2").replace(/[−–]/g, "-");
  const out = new Set();
  for (const m of s.matchAll(/-?\d+(?:\.\d+)?/g)) {
    out.add(Number(m[0]));
    out.add(Math.abs(Number(m[0])));
  }
  return out;
}

const near = (a, b) => Math.abs(a - b) < 1e-9;

export function answerLeaks(lv) {
  const given = statementNumbers(lv.statement);
  const answers = Object.values(lv.answer || {}).filter((v) => typeof v === "number");
  const isGiven = (v) => given.has(v) || given.has(Math.abs(v));
  const isAnswer = (v) => answers.some((a) => near(a, v));
  // Утечка: точка целиком из ответов (вершина (m; n)) или подписанные точки вместе выдают ВСЕ искомые значения
  // (корни x₁, x₂). Случайное совпадение одной координаты с одним коэффициентом утечкой не считаем.
  const out = [];
  const revealed = new Set();
  const suspects = [];
  for (const [x, y, label] of lv.points || []) {
    if (!label) continue;
    const hits = [x, y].filter((v) => isAnswer(v) && !isGiven(v));
    if (!hits.length) continue;
    hits.forEach((v) => revealed.add(v));
    suspects.push(label);
    if (hits.length === 2 && answers.length >= 2) out.push(`сызбадағы «${label}» нүктесі жауапты (${hits.join("; ")}) ашып көрсетіп тұр`);
  }
  const hiddenAnswers = answers.filter((a) => !isGiven(a)); // числа из условия «раскрыть» нельзя
  const all = hiddenAnswers.length && hiddenAnswers.every((a) => [...revealed].some((v) => near(v, a)));
  if (all && !out.length) out.push(`сызбадағы белгіленген нүктелер (${suspects.join(", ")}) жауапты толық ашып көрсетіп тұр`);
  for (const e of lv.expressions || []) {
    const m = String(e.latex).replace(/\s/g, "").match(/^[xy]=(-?\d+(?:\.\d+)?)$/);
    if (m && isAnswer(Number(m[1])) && !isGiven(Number(m[1]))) {
      out.push(`сызбадағы «${e.latex}» сызығы жауапты ашып көрсетіп тұр`);
    }
  }
  return out;
}

export function validateTask(task, stoplist = {}) {
  const items = [];
  const err = (kind, where, msg) => items.push({ sev: "error", kind, where, msg });
  const warn = (kind, where, msg) => items.push({ sev: "warn", kind, where, msg });

  for (const k of ["title", "grade", "goal", "engine", "levels"]) {
    if (!task[k] || (Array.isArray(task[k]) && !task[k].length)) err("schema", "тапсырма", `«${k}» өрісі жоқ`);
  }
  if (!Array.isArray(task.levels)) return items;

  task.levels.forEach((lv, i) => {
    const where = `${lv.level || i + 1}-деңгей`;
    for (const k of ["statement", "solution", "answer", "tol", "check"]) {
      if (lv[k] === undefined || lv[k] === "") err("schema", where, `«${k}» өрісі жоқ`);
    }
    if (!lv.answer || !lv.check) return;

    // Тексты
    const texts = [["шарты", lv.statement], ["шешімі", lv.solution],
      ...(lv.fallbackHints || []).map((h, j) => [`жалпы ишара ${j + 1}`, h]),
      ...(lv.rules || []).flatMap((r, ri) => (r.hints || []).map((h, j) => [`ишара ${ri + 1}.${j + 1}`, h]))];
    for (const [field, text] of texts) {
      if (typeof text !== "string") continue;
      if ((text.match(/\$/g) || []).length % 2) err("schema", where, `${field}: формула белгілері ($) жұп емес`);
      if (/[\r\t\f\b\v]/.test(text)) err("schema", where, `${field}: LaTeX командасының кері қиғаш сызығы жоғалған`);
      for (const w of stripMath(text).match(WORD) || []) {
        const kk = stoplist[w.toLowerCase()];
        if (kk) warn("term", where, `${field}: «${w}» — орысша сөз/калька, глоссарий бойынша «${kk}»`);
      }
    }

    const ans = lv.answer;
    for (const v of Object.keys(ans)) {
      if (typeof tolFor(lv, v) !== "number") err("schema", where, `«${v}» үшін рұқсат етілген қателік жоқ`);
    }

    // Подсказки не должны срабатывать на правильном ответе
    try {
      const r = matchRule(lv, ans);
      if (r >= 0) err("pedagogy", where, `${r + 1}-ережедегі ишара дұрыс жауапқа да шығады`);
    } catch (e) {
      err("schema", where, `ишара ережесі оқылмады: ${e.message}`);
    }

    // Жүгірткілер
    const sliders = lv.sliders || {};
    if (lv.check.type === "sliders") {
      for (const [v, a] of Object.entries(ans)) {
        const s = sliders[v];
        if (!s) { err("schema", where, `«${v}» айнымалысына жүгірткі жоқ`); continue; }
        if (!(s.step > 0) || s.min >= s.max) err("schema", where, `«${v}» жүгірткісінің шектері қате`);
        if (a < s.min || a > s.max) err("math", where, `${v} = ${a} жауабы жүгірткі аралығынан [${s.min}; ${s.max}] тыс`);
        const steps = (a - s.min) / s.step;
        if (Math.abs(steps - Math.round(steps)) > 1e-6 && tolFor(lv, v) < s.step / 2) {
          err("math", where, `${v} = ${a} мәнін ${s.step} қадаммен алу мүмкін емес`);
        }
      }
      const startVals = Object.fromEntries(Object.entries(sliders).map(([k, s]) => [k, s.start]));
      if (Object.keys(ans).length && isCorrect(lv, startVals)) {
        err("pedagogy", where, "жүгірткілер бастапқыда дұрыс жауапта тұр — тапсырма өзінен-өзі шешіледі");
      }
    }

    // Ответ не должен быть виден на чертеже (подписанная точка или прямая с ответом),
    // если этих чисел нет в условии (тогда это исходные данные, а не подсказка).
    for (const m of answerLeaks(lv)) err("pedagogy", where, m);

    // Тест-сценарий
    const wrong = lv.test?.wrong;
    if (wrong) {
      let vals = null;
      if (wrong.sliders) vals = { ...Object.fromEntries(Object.entries(sliders).map(([k, s]) => [k, s.start])), ...wrong.sliders };
      if (wrong.answer !== undefined) vals = { x: parseNumber(wrong.answer) };
      if (vals && isCorrect(lv, vals)) err("schema", where, "«қате жауап» мысалы шын мәнінде дұрыс");
    }

    // Независимая математическая проверка
    for (const v of lv.verify || []) {
      try {
        if (v.type === "points") {
          for (const [x, y] of v.points) {
            const got = evaluate(v.expr, { ...ans, x });
            if (Math.abs(got - y) > 1e-6) err("math", where, `(${x}; ${y}) нүктесі графикте жатпайды: мәні ${+got.toFixed(4)}`);
          }
        } else if (v.type === "zero") {
          for (const e of v.exprs) {
            const got = evaluate(e, ans);
            if (!(Math.abs(got) <= 1e-6)) err("math", where, `тексеру өрнегі нөлге тең емес: ${e} = ${+Number(got).toFixed(4)}`);
          }
        }
      } catch (e) {
        err("math", where, `тексеру өрнегін есептеу мүмкін болмады: ${e.message}`);
      }
    }
    if (!(lv.verify || []).length) warn("math", where, "тәуелсіз математикалық тексеру жоқ — жауапты қолмен тексеріңіз");
  });
  return items;
}
