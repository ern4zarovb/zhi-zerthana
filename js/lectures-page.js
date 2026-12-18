// Тізім беті: дәрістер карточкалары (lectures/index.json)
import { observeAll } from "./motion.js";

const ART = {
  linear: `<path d="M14 118 L146 22"/><circle cx="80" cy="70" r="6" class="dot"/><path d="M14 118 H146 M14 118 V22" class="thin"/>`,
  quadratic: `<path d="M16 14 Q80 150 144 14"/><circle cx="80" cy="82" r="6" class="dot"/><path d="M80 14 V122" class="thin"/>`,
};
const WIN = [["var(--sun)", "#FFE9A6"], ["var(--sky-deep)", "var(--sky)"], ["var(--mint)", "var(--mint-soft)"], ["var(--clay)", "var(--clay-soft)"]];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const list = document.getElementById("lec-list");
const { lectures } = await (await fetch("lectures/index.json")).json();
list.innerHTML = lectures.map((l, i) => {
  const [c, soft] = WIN[i % WIN.length];
  return `<li class="lec-card reveal" style="--win:${c};--win-soft:${soft};--i:${i}">
    <a href="lecture.html?id=${esc(l.id)}">
      <span class="win-bar"><span>Дәріс</span><span class="win-num">${String(l.n).padStart(2, "0")}</span></span>
      <svg class="win-art" viewBox="0 0 160 130" aria-hidden="true" preserveAspectRatio="xMidYMid meet">${ART[l.art] ?? ART.linear}</svg>
      <h3>${esc(l.title)}</h3>
      <span class="task-badges"><span class="badge">${esc(l.grade)}</span><span class="badge">${l.minutes} минут</span><span class="badge badge--desmos">Desmos</span><span class="badge badge--ggb">GeoGebra</span></span>
      <span class="go">Дәрісті бастау</span>
    </a></li>`;
}).join("");
observeAll();
