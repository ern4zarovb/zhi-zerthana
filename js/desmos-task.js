// Движок задач Desmos: выражения из JSON + казахские жүгірткілер вместо панели Desmos.
// Desmos API v1.11, демо-ключ только для разработки.
import { buildSliders, buildNumberInput } from "./sliders.js";
import { parseNumber } from "./checker.js";

const DESMOS_SRC = "https://www.desmos.com/api/v1.11/calculator.js?apiKey=dcb31709b452b1cf9dc26972add0fda6";
const COLORS = { primary: "#0B4F6C", accent: "#E0A526", muted: "#5A6472", ok: "#2E8B57", err: "#C2412D" };

let loading;
function loadDesmos() {
  if (window.Desmos) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = DESMOS_SRC;
    s.onload = resolve;
    s.onerror = () => reject(new Error("Desmos жүктелмеді. Интернет байланысын тексеріңіз."));
    document.head.appendChild(s);
  });
  return loading;
}

export async function createDesmosEngine(graphEl, controlsEl) {
  await loadDesmos();
  const calc = window.Desmos.GraphingCalculator(graphEl, {
    expressions: false, keypad: false, settingsMenu: false, zoomButtons: true,
    border: false, pointsOfInterest: true, trace: true,
  });
  window.desmosCalc = calc; // для автотестов
  let level;
  let values = {};
  let input = null;

  function loadLevel(lv) {
    level = lv;
    calc.setBlank();
    controlsEl.replaceChildren();
    input = null;
    calc.updateSettings({ xAxisLabel: lv.axes?.x || "", yAxisLabel: lv.axes?.y || "" });

    values = buildSliders(controlsEl, lv.sliders, (name, v) => {
      const tex = lv.sliders[name].tex || name;
      calc.setExpression({ id: `var-${name}`, latex: `${tex}=${v}` });
    });
    if (lv.check?.type === "number") input = buildNumberInput(controlsEl, lv.check.unit);

    (lv.expressions || []).forEach((e, i) => {
      calc.setExpression({
        id: `ex-${i}`, latex: e.latex,
        color: COLORS[e.color || "primary"],
        lineStyle: e.style === "dashed" ? window.Desmos.Styles.DASHED : window.Desmos.Styles.SOLID,
        lineWidth: e.width || 3.5,
        hidden: Boolean(e.hiddenUntilSolved),
        showLabel: Boolean(e.label), label: e.label || "",
      });
    });
    (lv.points || []).forEach(([x, y, label], i) => {
      calc.setExpression({
        id: `pt-${i}`, latex: `(${x},${y})`, color: COLORS.muted, pointSize: label ? 14 : 11,
        showLabel: Boolean(label), label: label || "",
      });
    });
    const b = lv.bounds || autoBounds(lv.points || []);
    calc.setMathBounds(b);
  }

  function autoBounds(points) {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    return {
      left: Math.min(-6, ...xs) - 1, right: Math.max(6, ...xs) + 1,
      bottom: Math.min(-6, ...ys) - 1, top: Math.max(6, ...ys) + 1,
    };
  }

  function getValues() {
    if (input) return { ...values, x: parseNumber(input.value) };
    return { ...values };
  }

  function onSolved() {
    (level.expressions || []).forEach((e, i) => {
      if (e.hiddenUntilSolved) calc.setExpression({ id: `ex-${i}`, hidden: false });
    });
  }

  // Ошибки разбора выражений Desmos на текущем уровне (для конструктора).
  async function diagnose() {
    await new Promise((r) => setTimeout(r, 400));
    const analysis = calc.expressionAnalysis || {};
    return Object.entries(analysis)
      .filter(([, a]) => a.isError)
      .map(([id, a]) => {
        const ex = calc.getExpressions().find((e) => e.id === id);
        return `Desmos өрнегі қате: «${ex?.latex ?? id}» — ${a.errorMessage || "белгісіз қате"}`;
      });
  }

  return { loadLevel, getValues, onSolved, diagnose, destroy: () => calc.destroy() };
}
