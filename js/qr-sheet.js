// Лист QR-кодов всех задач для печати (A4, 12 карточек).
import { getBaseUrl, setBaseUrl, taskUrl, qrSvg, isLocalHost, LOCAL_WARNING } from "./qr.js";
import { listWorkshop } from "./workshop.js";

const grid = document.getElementById("qr-grid");
const input = document.getElementById("base-url");
const warn = document.getElementById("base-warning");
const err = document.getElementById("base-error");
let tasks = [];

function render() {
  const base = getBaseUrl();
  input.value = base;
  warn.hidden = !isLocalHost(base);
  warn.textContent = LOCAL_WARNING;
  grid.replaceChildren(...tasks.map((t) => {
    const url = taskUrl(t.id, base);
    const li = document.createElement("li");
    li.className = "qr-card";
    li.innerHTML = `
      <div class="qr-head">
        <span class="task-num">${t.workshop ? `Ш${t.n}` : String(t.n).padStart(2, "0")}</span>
        <span class="badge ${t.engine === "desmos" ? "badge--desmos" : "badge--ggb"}">${t.engine === "desmos" ? "Desmos" : "GeoGebra"}</span>
        <span class="badge" data-grade></span>
      </div>
      <div class="qr-code">${qrSvg(url, t.title)}</div>
      <h3></h3>`;
    li.querySelector("h3").textContent = t.title;
    li.querySelector("[data-grade]").textContent = t.grade || "";
    return li;
  }));
}

document.getElementById("base-form").addEventListener("submit", (e) => {
  e.preventDefault();
  try {
    setBaseUrl(input.value);
    err.hidden = true;
    render();
  } catch {
    err.hidden = false;
  }
});
document.getElementById("print").addEventListener("click", () => window.print());

// 12 задач каталога + категория «ЖИ-шеберхана»
Promise.all([fetch("tasks/index.json").then((r) => r.json()), listWorkshop()])
  .then(([data, workshop]) => {
    tasks = [...data.tasks.filter((t) => t.ready), ...workshop];
    render();
  });
