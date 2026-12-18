// Общие казахские ползунки (жүгірткі) для Desmos и GeoGebra.
import { formatValue } from "./checker.js";

// specs: { var: {min, max, step, start, label?, display?, unit?} }
// onChange(var, value) вызывается сразу со стартовым значением и при каждом движении.
export function buildSliders(container, specs, onChange) {
  const values = {};
  for (const [name, s] of Object.entries(specs || {})) {
    const id = `slider-${name}`;
    const row = document.createElement("div");
    row.className = "slider-row";
    const label = s.label || name;
    const unit = s.unit ? ` ${s.unit}` : "";
    row.innerHTML = `
      <label for="${id}"><span class="var"></span> =
        <output id="${id}-out"></output><span class="unit">${unit}</span></label>
      <input type="range" id="${id}" min="${s.min}" max="${s.max}" step="${s.step}" value="${s.start}">
      <div class="slider-scale"><span>${formatValue(s.min, s.display)}</span><span>${formatValue(s.max, s.display)}</span></div>`;
    row.querySelector(".var").textContent = label;
    const input = row.querySelector("input");
    const out = row.querySelector("output");
    const update = () => {
      const v = Number(input.value);
      values[name] = v;
      out.textContent = formatValue(v, s.display);
      onChange(name, v);
    };
    input.addEventListener("input", update);
    container.appendChild(row);
    update();
  }
  return values;
}

export function buildNumberInput(container, unit) {
  const row = document.createElement("div");
  row.className = "answer-row";
  row.innerHTML = `
    <label for="answer-input">Жауабыңыз</label>
    <div class="answer-input">
      <input id="answer-input" type="text" inputmode="decimal" autocomplete="off" placeholder="мысалы, 2,5 немесе 8/3">
      <span>${unit || ""}</span>
    </div>`;
  container.appendChild(row);
  return row.querySelector("input");
}

export function note(container, text) {
  const p = document.createElement("p");
  p.className = "controls-note";
  p.textContent = text;
  container.appendChild(p);
}
