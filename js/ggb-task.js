// Движок задач GeoGebra: строит чертёж командами из JSON, читает координаты/значения для проверки.
import { buildSliders, buildNumberInput, note } from "./sliders.js";
import { parseNumber, formatValue } from "./checker.js";

const GGB_SRC = "https://www.geogebra.org/apps/deployggb.js";
const COLORS = {
  primary: [11, 79, 108], accent: [224, 165, 38], muted: [90, 100, 114],
  ok: [46, 139, 87], err: [194, 65, 45],
};

let loading;
function loadGgb() {
  if (window.GGBApplet) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = GGB_SRC;
    s.onload = resolve;
    s.onerror = () => reject(new Error("GeoGebra жүктелмеді. Интернет байланысын тексеріңіз."));
    document.head.appendChild(s);
  });
  return loading;
}

function angleDeg(api, vertex, p1, p2) {
  const v = [api.getXcoord(vertex), api.getYcoord(vertex)];
  const a = [api.getXcoord(p1) - v[0], api.getYcoord(p1) - v[1]];
  const b = [api.getXcoord(p2) - v[0], api.getYcoord(p2) - v[1]];
  const cos = (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b));
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

function dist(api, p, q) {
  return Math.hypot(api.getXcoord(p) - api.getXcoord(q), api.getYcoord(p) - api.getYcoord(q));
}

const DEFAULT_NOTES = {
  ggbAngle: "Нүктені сызбада тінтуірмен немесе саусақпен жылжытыңыз, содан кейін «Тексеру» батырмасын басыңыз.",
  ggbNearest: "Сары нүктені сызбада қажетті орынға жылжытыңыз, содан кейін «Тексеру» батырмасын басыңыз.",
  sliders: "Жүгірткіні жылжытып, сызбаның өзгерісін бақылаңыз.",
};

export async function createGgbEngine(graphEl, controlsEl, task) {
  await loadGgb();
  const id = "ggbApplet";
  graphEl.innerHTML = `<div id="${id}-holder"></div>`;
  const rect = graphEl.getBoundingClientRect();
  const is3d = task.ggbApp === "3d";

  const api = await new Promise((resolve) => {
    const applet = new window.GGBApplet({
      appName: "classic", // 3D-задачи тоже в classic: у приложения "3d" не скрывается панель алгебры
      id,
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      showToolBar: false, showAlgebraInput: false, showMenuBar: false,
      enableRightClick: false, enableLabelDrags: false, enableShiftDragZoom: true,
      showResetIcon: false,
      perspective: is3d ? "T" : "G",
      language: "kk",
      borderColor: "#FFFDF7",
      appletOnLoad: (a) => {
        // параметр perspective в 3D-приложении игнорируется — задаём явно, иначе видна панель алгебры
        a.setPerspective(is3d ? "T" : "G");
        resolve(a);
      },
    }, true);
    applet.inject(`${id}-holder`);
  });

  let level;
  let lastErrors = [];
  let sliderValues = {};
  let input = null;
  let readoutEls = [];

  function color(name, key) {
    api.setColor(name, ...(COLORS[key] || COLORS.primary));
  }

  function style(lv) {
    const g = lv.ggb;
    const declared = new Set(g.commands.map((c) => c.split("=")[0].trim()).filter((n) => /^\w+$/.test(n)));
    const labels = new Set(g.labels || [...declared].filter((n) => /^[A-Z]\w?$/.test(n) && n.length <= 2));
    for (const name of api.getAllObjectNames()) {
      const type = api.getObjectType(name);
      if (type === "point") {
        api.setPointSize(name, declared.has(name) ? 5 : 3);
        api.setLabelVisible(name, labels.has(name));
        api.setLabelStyle(name, 0);
        color(name, declared.has(name) ? "primary" : "muted");
      } else if (type === "angle") {
        api.setLabelVisible(name, true);
        api.setLabelStyle(name, 2);
        color(name, "accent");
        api.setFilling(name, 0.25);
      } else if (type === "segment" || type === "line" || type === "ray") {
        color(name, "muted");
        api.setLabelVisible(name, false);
        api.setLineThickness(name, 4);
      } else if (type === "vector") {
        color(name, "primary");
        api.setLabelVisible(name, true);
        api.setLabelStyle(name, 0);
        api.setLineThickness(name, 7);
      } else if (type === "circle" || type === "function" || type === "conic") {
        color(name, "primary");
        api.setLabelVisible(name, false);
        api.setLineThickness(name, 5);
      } else if (["triangle", "quadrilateral", "polygon", "pentagon", "hexagon"].includes(type)) {
        color(name, "primary");
        api.setFilling(name, 0.06);
        api.setLabelVisible(name, false);
      } else if (type === "integral" || type === "lowersum" || type === "uppersum" || type === "leftsum") {
        color(name, "accent");
        api.setFilling(name, 0.3);
        api.setLabelVisible(name, false);
      } else {
        api.setLabelVisible(name, false);
      }
    }
    for (const [name, key] of Object.entries(g.styles || {})) {
      if (key === "dashed") api.setLineStyle(name, 1);
      else color(name, key);
    }
    for (const [name, text] of Object.entries(g.captions || {})) {
      api.setCaption(name, text);
      api.setLabelStyle(name, 3);
      api.setLabelVisible(name, true);
    }
    for (const n of g.showValue || []) {
      api.setLabelVisible(n, true);
      api.setLabelStyle(n, 2);
    }
    for (const n of g.noLabel || []) api.setLabelVisible(n, false);
    api.setGridVisible(Boolean(g.grid));
    if (!is3d) api.setAxesVisible(Boolean(g.axes), Boolean(g.axes));
  }

  function fitView(lv) {
    if (is3d) {
      const v = lv.ggb.view3d || [-1, 13, -1, 13, -1, 8];
      api.setCoordSystem(...v);
      return;
    }
    const [x1, x2, y1, y2] = lv.ggb.view || [-4.2, 4.2, -4.2, 4.2];
    const { width, height } = graphEl.getBoundingClientRect();
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    // масштаб 1:1 — расширяем ту ось, которой «не хватает»
    let hw = (x2 - x1) / 2;
    let hh = (y2 - y1) / 2;
    if (hw / hh < width / height) hw = hh * (width / height);
    else hh = hw * (height / width);
    api.setCoordSystem(cx - hw, cx + hw, cy - hh, cy + hh);
  }

  function updateReadouts() {
    for (const { el, spec } of readoutEls) {
      const v = api.getValue(spec.object);
      el.textContent = `${formatValue(Number(v.toFixed(spec.decimals ?? 1)))}${spec.unit ? " " + spec.unit : ""}`;
    }
  }

  function loadLevel(lv) {
    level = lv;
    api.newConstruction();
    api.setRounding("1");
    lastErrors = [];
    for (const cmd of lv.ggb.commands) {
      if (!api.evalCommand(cmd)) {
        lastErrors.push(`GeoGebra командасы орындалмады: «${cmd}»`);
        console.error("GeoGebra командасы орындалмады:", cmd);
      }
    }
    for (const [n, [r, deg]] of Object.entries(lv.ggb.place || {})) {
      const t = (deg * Math.PI) / 180;
      api.setCoords(n, r * Math.cos(t), r * Math.sin(t));
    }
    style(lv);
    for (const n of lv.ggb.fixed || []) api.setFixed(n, true, false);
    for (const n of [...(lv.ggb.hidden || []), ...(lv.ggb.hiddenUntilSolved || [])]) api.setVisible(n, false);
    fitView(lv);

    controlsEl.replaceChildren();
    input = null;
    readoutEls = [];
    sliderValues = buildSliders(controlsEl, lv.sliders, (name, v) => {
      api.setValue(name, v);
      updateReadouts();
    });
    for (const spec of lv.ggb.readouts || []) {
      const row = document.createElement("p");
      row.className = "readout";
      row.innerHTML = `<span></span>: <strong></strong>`;
      row.querySelector("span").textContent = spec.label;
      controlsEl.appendChild(row);
      readoutEls.push({ el: row.querySelector("strong"), spec });
    }
    updateReadouts();
    const type = lv.check.type;
    if (type === "number") input = buildNumberInput(controlsEl, lv.check.unit);
    else if (lv.note || DEFAULT_NOTES[type]) note(controlsEl, lv.note || DEFAULT_NOTES[type]);
  }

  function getValues() {
    const c = level.check;
    switch (c.type) {
      case "number": return { ...sliderValues, x: parseNumber(input.value) };
      case "ggbAngle": return { x: angleDeg(api, c.vertex, c.p1, c.p2) };
      case "ggbNearest": {
        const out = {};
        for (const [v, target] of Object.entries(c.targets)) out[v] = dist(api, c.point, target);
        return out;
      }
      case "sliders": return { ...sliderValues };
      default: throw new Error(`Белгісіз тексеру түрі: ${c.type}`);
    }
  }

  function onSolved() {
    for (const n of level.ggb.hiddenUntilSolved || []) api.setVisible(n, true);
    for (const n of level.ggb.unfixAfterSolved || []) api.setFixed(n, false, true);
  }

  async function diagnose() {
    const errs = [...lastErrors];
    for (const n of Object.keys(level.sliders || {})) {
      if (!api.exists(n)) errs.push(`«${n}» жүгірткісіне сәйкес GeoGebra саны жоқ`);
    }
    return errs;
  }

  return { loadLevel, getValues, onSolved, diagnose, destroy: () => { graphEl.replaceChildren(); } };
}
