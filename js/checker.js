// Проверка ответа и подбор подсказки (ишара) по правилам из JSON задачи.
// Логика чистая, без DOM. Та же логика повторена в ai-pipeline/validate.py — меняйте синхронно.

// tol может быть числом или словарём {переменная: допуск}
export function tolFor(level, v) {
  return typeof level.tol === "object" ? level.tol[v] : level.tol;
}

function condHolds(cond, values, level) {
  const x = values[cond.v];
  if (x === undefined || x === null || Number.isNaN(x)) return false;
  const target = cond.to !== undefined ? cond.to : level.answer[cond.v];
  const tol = cond.tol !== undefined ? cond.tol : tolFor(level, cond.v);
  const near = Math.abs(x - target) <= tol;
  switch (cond.op) {
    case "near": return near;
    case "far": return !near;
    case "lt": return x < target - tol;
    case "gt": return x > target + tol;
    case "oppositeSign": return x !== 0 && target !== 0 && Math.sign(x) !== Math.sign(target);
    case "reciprocal": return target !== 0 && Math.abs(x - 1 / target) <= tol;
    default:
      console.warn("Белгісіз шарт:", cond.op);
      return false;
  }
}

export function isCorrect(level, values) {
  return Object.entries(level.answer).every(
    ([k, a]) => values[k] !== undefined && Math.abs(values[k] - a) <= tolFor(level, k)
  );
}

// Индекс первого сработавшего правила или -1.
export function matchRule(level, values) {
  return (level.rules || []).findIndex((r) => r.when.every((c) => condHolds(c, values, level)));
}

// Сколько подсказок по каждому правилу уже выдано; последняя повторяется.
export class HintTracker {
  constructor() { this.used = new Map(); }
  reset() { this.used.clear(); }
  next(level, ruleIdx) {
    const list = ruleIdx >= 0 ? level.rules[ruleIdx].hints : level.fallbackHints;
    const i = this.used.get(ruleIdx) || 0;
    this.used.set(ruleIdx, i + 1);
    const step = Math.min(i, list.length - 1);
    return { text: list[step], step: step + 1, total: list.length };
  }
}

// Ввод числа ученика: «2,5», «2.5», «8/3», «-1/2», «50°».
export function parseNumber(raw) {
  const s = String(raw).trim().replace(/\s+/g, "").replace(/,/g, ".").replace(/[°]/g, "").replace("−", "-");
  if (s === "") return NaN;
  const frac = s.match(/^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

// Красивый вывод чисел: десятичная запятая, кратные π.
export function formatValue(v, display) {
  if (display === "pi") {
    const n = Math.round(v / (Math.PI / 6));
    if (n === 0) return "0";
    const g = gcd(Math.abs(n), 6);
    const num = n / g;
    const den = 6 / g;
    const sign = num < 0 ? "−" : "";
    const a = Math.abs(num) === 1 ? "" : String(Math.abs(num));
    return den === 1 ? `${sign}${a}π` : `${sign}${a}π/${den}`;
  }
  const r = Math.round(v * 1000) / 1000;
  return String(r).replace(".", ",").replace("-", "−");
}

function gcd(a, b) { return b ? gcd(b, a % b) : a; }

// Журнал попыток для пилотного исследования (раздел 4 отчёта).
const LOG_KEY = "zhi-zerthana-log";
export function logAttempt(entry) {
  try {
    const log = JSON.parse(localStorage.getItem(LOG_KEY) || "[]");
    log.push({ ...entry, ts: new Date().toISOString() });
    localStorage.setItem(LOG_KEY, JSON.stringify(log));
  } catch (e) {
    console.warn("Журналға жазу мүмкін болмады", e);
  }
}
export function readLog() {
  return JSON.parse(localStorage.getItem(LOG_KEY) || "[]");
}
