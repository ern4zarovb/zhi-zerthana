// Страница задачи: загружает JSON задачи (из каталога или созданную учителем) и монтирует её.
import { mountTask } from "./task-view.js";
import { taskUrl, getBaseUrl, qrSvg, isLocalHost, LOCAL_WARNING } from "./qr.js";
import { getCustomTask } from "./custom-tasks.js";
import { loadSharedTask, shareTask } from "./workshop.js";

const $ = (sel) => document.querySelector(sel);

async function loadTask() {
  const params = new URLSearchParams(location.search);
  const custom = params.get("custom");
  const remote = params.get("remote");
  if (remote) return { task: await loadSharedTask(remote), custom: false, remote };
  if (custom) return { task: getCustomTask(custom), custom: true };
  const res = await fetch(`tasks/${params.get("id")}.json`);
  if (!res.ok) throw new Error("not found");
  return { task: await res.json(), custom: false };
}

// SEO: заголовок, описание, canonical и разметка LearningResource для каждой задачи (задачи учителя из браузера не индексируем)
function seo(task, custom) {
  const desc = `${task.title}. ${task.goal || "Интерактивті математикалық тапсырма"} Desmos/GeoGebra сызбасы, автоматты тексеру және ишаралар.`.replace(/\s+/g, " ").slice(0, 300);
  $("#meta-desc")?.setAttribute("content", desc);
  $("#og-title")?.setAttribute("content", `${task.title} — ЖИ-Зертхана`);
  if (custom) { $("meta[name=robots]")?.setAttribute("content", "noindex"); return; }
  const url = new URL(`task.html?id=${encodeURIComponent(task.id)}`, location.href).href;
  $("#canon")?.setAttribute("href", url);
  const ld = $("#ld-task");
  if (ld) ld.textContent = JSON.stringify({
    "@context": "https://schema.org", "@type": "LearningResource", name: task.title, description: desc, url,
    inLanguage: "kk", learningResourceType: "interactive resource", teaches: "Математика",
    educationalLevel: task.grade || undefined, interactivityType: "active",
    isPartOf: { "@type": "WebSite", name: "ЖИ-Зертхана" },
  });
}

async function main() {
  let task;
  let custom, remote;
  try {
    ({ task, custom, remote } = await loadTask());
    if (!task) throw new Error("not found");
  } catch {
    $("#task-title").textContent = "Тапсырма табылмады";
    $("#statement").textContent = "Тапсырмалар топтамасына оралып, басқа тапсырманы таңдаңыз.";
    $("#graph").classList.remove("is-loading");
    return;
  }
  document.title = `${task.title} — ЖИ-Зертхана`;
  seo(task, custom);

  $("#qr-open").addEventListener("click", async () => {
    let sharedId = remote;
    // Задача, сохранённая только в этом браузере: сначала загружаем её в общее хранилище, чтобы QR открылся на телефоне
    if (custom && !sharedId) {
      const MAP = "zhi-zerthana-shared-ids";
      const map = JSON.parse(localStorage.getItem(MAP) || "{}");
      sharedId = map[task.id];
      if (!sharedId) {
        const btn = $("#qr-open");
        btn.disabled = true;
        try {
          sharedId = await shareTask(task);
          map[task.id] = sharedId;
          localStorage.setItem(MAP, JSON.stringify(map));
        } catch (e) {
          alert(`QR жасау мүмкін болмады: ${e.message}`);
          return;
        } finally {
          btn.disabled = false;
        }
      }
    }
    const url = sharedId ? `${getBaseUrl()}task.html?remote=${encodeURIComponent(sharedId)}` : taskUrl(task.id);
    $("#qr-box").innerHTML = qrSvg(url, task.title);
    $("#qr-url").textContent = url;
    const warn = $("#qr-warning");
    warn.hidden = !isLocalHost(url);
    warn.textContent = LOCAL_WARNING;
    $("#qr-dialog").showModal();
  });

  await mountTask(task, document);
}

main();
