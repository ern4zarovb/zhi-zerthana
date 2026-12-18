// Мұғалімнің ЖИ-конструкторы: текст/фото → Gemini → задача → проверка → авто-исправление → предпросмотр
// → автоматически в каталог, категория «ЖИ-шеберхана».
// Режим «сервер» (server.py): ключ Gemini хранится на компьютере учителя и браузеру не виден,
// готовые задачи сервер проверяет validate.py и сам добавляет в каталог.
// Запасной режим (сайт открыт без server.py): ключ в localStorage, задачи — только в этом браузере.
import { MODELS, getKey, setKey, getCode, setCode, getModel, setModel, generateJson, imageToInlineData, GeminiError, detectServer } from "./gemini.js";
import { TASK_SCHEMA, systemPrompt, repairMessage, convertTask } from "./generator.js";
import { validateTask, CATEGORY } from "./task-check.js";
import { mountTask, setText } from "./task-view.js";
import { listCustomTasks, saveCustomTask, deleteCustomTask } from "./custom-tasks.js";
import { listWorkshop, addToWorkshop, deleteFromWorkshop, sendGenerationLog, shareTask } from "./workshop.js";

const MAX_REPAIRS = 2;
const LOG_KEY = "zhi-zerthana-constructor-log";
const $ = (s) => document.querySelector(s);

let glossary = { terms: [], stoplist: {} };
let photo = null; // { mimeType, data, preview }
let current = null; // текущая задача
let view = null; // смонтированный предпросмотр
let aborter = null;
let server = { server: false };
const viaProxy = () => !server.server && Boolean(server.worker && server.gemini); // GitHub Pages + прокси

// ---------- режим и форма ----------

async function initMode() {
  server = await detectServer();
  const manual = $("#key-manual");
  const info = $("#key-server");
  if (server.server && server.gemini) {
    manual.hidden = true;
    info.hidden = false;
    info.className = "key-state is-ok";
    info.textContent = "Кілт серверде қорғалған: браузерге жіберілмейді.";
    setKey(""); // ранее сохранённый в браузере ключ больше не нужен
  } else if (server.worker && server.gemini) {
    manual.hidden = true;
    info.hidden = false;
    info.className = "key-state is-ok";
    info.textContent = "Кілт прокси-серверде қорғалған: браузерге жіберілмейді. Тапсырмалар осы браузерде сақталады.";
    $("#access-box").hidden = true; // код вшит в config.js
    setKey("");
  } else if (server.server) {
    manual.hidden = true;
    info.hidden = false;
    info.className = "key-state is-warn";
    info.innerHTML = "Серверде Gemini кілті жоқ. Компьютердің терминалында орындаңыз: <code>python server.py --set-key</code>";
  } else {
    manual.hidden = false;
    info.hidden = false;
    info.className = "key-state is-warn";
    info.textContent = "Сервер іске қосылмаған: кілт осы браузерде сақталады. Қауіпсіз режим үшін сайтты server.py арқылы ашыңыз.";
  }
  if (server.server && !server.canWrite) {
    $("#generate").disabled = true;
    status("Конструктор тек мұғалімнің компьютерінде жұмыс істейді.", "error");
  }
  $("#saved-hint").textContent = server.server
    ? "Тексеруден өткен тапсырмалар каталогтың «ЖИ-шеберхана» бөліміне автоматты түрде қосылады. QR-код арқылы телефоннан да ашылады."
    : "Сервер жоқ кезде тапсырмалар тек осы браузерде сақталады.";
  renderSaved();
}

function initForm() {
  $("#api-key").value = getKey();
  $("#model").value = getModel();
  $("#model-list").innerHTML = MODELS.map((m) => `<option value="${m.id}">${m.label}</option>`).join("");
  $("#api-key").addEventListener("change", (e) => setKey(e.target.value));
  $("#access-code").value = getCode();
  $("#access-code").addEventListener("change", (e) => setCode(e.target.value));
  $("#model").addEventListener("change", (e) => e.target.value.trim() && setModel(e.target.value));

  $("#task-photo").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      photo = await imageToInlineData(file);
      $("#photo-name").textContent = file.name;
      const box = $("#photo-preview");
      box.querySelector("img")?.remove();
      const img = document.createElement("img");
      img.src = photo.preview;
      img.alt = "Есептің фотосы";
      box.prepend(img);
      box.hidden = false;
    } catch {
      status("Фотоны оқу мүмкін болмады. Басқа суретті таңдаңыз.", "error");
    }
  });
  $("#photo-remove").addEventListener("click", () => {
    photo = null;
    $("#task-photo").value = "";
    $("#photo-name").textContent = "Фото таңдалмаған";
    $("#photo-preview").hidden = true;
  });

  $("#builder-form").addEventListener("submit", (e) => {
    e.preventDefault();
    generate();
  });
  $("#stop").addEventListener("click", () => aborter?.abort());
  $("#save").addEventListener("click", () => publish(current, true));
  $("#download").addEventListener("click", () => current && download(`${current.id}.json`, JSON.stringify(current, null, 2)));
  $("#export-log").addEventListener("click", () => download(`constructor-log-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(readLog(), null, 2)));
}

function status(text, kind = "") {
  const el = $("#status");
  el.textContent = text;
  el.className = `status${kind === "busy" ? " is-busy" : kind === "error" ? " is-error" : ""}`;
}

function busy(on) {
  $("#generate").disabled = on;
  $("#stop").hidden = !on;
}

// ---------- генерация ----------

async function generate() {
  const viaServer = Boolean(server.server && server.gemini);
  const viaWorker = !server.server && Boolean(server.worker && server.gemini);
  const key = viaServer || viaWorker ? "" : $("#api-key").value.trim();
  const model = $("#model").value.trim() || MODELS[0].id;
  const text = $("#task-text").value.trim();
  const engine = document.querySelector("input[name=engine]:checked").value;
  const levels = Number(document.querySelector("input[name=levels]:checked").value);
  const grade = $("#grade").value;
  if (server.server && !server.gemini) return status("Серверде Gemini кілті жоқ: python server.py --set-key", "error");
  if (!viaServer && !viaWorker && !key) return status("Алдымен Gemini API кілтін енгізіңіз.", "error");
  if (!text && !photo) return status("Есептің мәтінін жазыңыз немесе фотосын жүктеңіз.", "error");
  if (!viaServer && !viaWorker) setKey(key);
  setModel(model);

  const userParts = [{
    text: [
      text ? `Есептің мәтіні:\n${text}` : "Есеп фотода берілген.",
      `Құрал: ${engine === "desmos" ? "Desmos" : "GeoGebra"}. Деңгейлер саны: ${levels}.`,
    ].join("\n\n"),
  }];
  if (photo) userParts.push({ inlineData: { mimeType: photo.mimeType, data: photo.data } });
  const contents = [{ role: "user", parts: userParts }];
  const system = systemPrompt({ engine, levels, grade, glossary: glossary.terms });

  aborter = new AbortController();
  busy(true);
  $("#published").hidden = true;
  const started = Date.now();
  const logEntry = {
    date: new Date().toISOString(), model, engine, levels, source: photo ? (text ? "мәтін+фото" : "фото") : "мәтін",
    input: text.slice(0, 300), iterations: [], resolved: false, title: "",
  };

  try {
    let task = null;
    let problems = [];
    for (let attempt = 0; attempt <= MAX_REPAIRS; attempt++) {
      status(attempt === 0 ? "Gemini есепті талдап, тапсырма құрастырып жатыр…" : `Gemini қателерді түзетіп жатыр (${attempt}/${MAX_REPAIRS})…`, "busy");
      const res = await generateJson({ key, model, system, contents, schema: TASK_SCHEMA, signal: aborter.signal, viaServer, viaWorker });
      task = convertTask(res.data, { engine, model: res.servedModel, source: logEntry.source });
      if (res.servedModel !== model) logEntry.servedModel = res.servedModel;
      status("Тапсырма тексеріліп жатыр…", "busy");
      problems = await checkAll(task);
      const errors = problems.filter((p) => p.sev === "error");
      logEntry.iterations.push({
        attempt, tokens: res.usage?.totalTokenCount ?? null,
        problems: problems.map(({ sev, kind, where, msg }) => ({ sev, kind, where, msg })),
      });
      renderIterations(logEntry.iterations);
      if (!errors.length) break;
      if (attempt < MAX_REPAIRS) {
        contents.push(res.modelContent || { role: "model", parts: [{ text: res.raw }] });
        contents.push({ role: "user", parts: [{ text: repairMessage(errors.map((p) => `${p.where}: ${p.msg}`)) }] });
      }
    }
    current = task;
    logEntry.title = task.title;
    logEntry.resolved = !problems.some((p) => p.sev === "error");
    renderReport(task, problems);
    if (logEntry.resolved) {
      if (server.server || viaProxy()) {
        status("Тапсырма каталогқа қосылып жатыр…", "busy");
        logEntry.published = await publish(task, false);
      } else {
        status("Дайын. Тапсырманы алдын ала қарап, «Сақтау» батырмасын басыңыз.");
      }
    } else {
      status("Кейбір қателер түзетілмеді, сондықтан тапсырма каталогқа қосылмады. Есепті нақтылап, қайта құрастырыңыз.", "error");
    }
  } catch (e) {
    if (e.name === "AbortError") status("Тоқтатылды.");
    else status(e instanceof GeminiError ? e.message : `Күтпеген қате: ${e.message}`, "error");
    logEntry.failure = e.message;
  } finally {
    logEntry.durationMs = Date.now() - started;
    if (logEntry.iterations.length || logEntry.failure) {
      appendLog(logEntry);
      // дожидаемся записи, иначе переход на другую страницу обрывает запрос
      if (server.server) await sendGenerationLog(logEntry);
    }
    busy(false);
    aborter = null;
  }
}

// Проверка данных + построение предпросмотра и диагностика сызбы.
async function checkAll(task) {
  const problems = validateTask(task, glossary.stoplist);
  $("#empty-state").hidden = true;
  $("#result").hidden = false;
  view?.unmount();
  view = await mountTask(task, $("#preview"), { log: false });
  const renderErrs = await view.diagnose();
  renderErrs.forEach((msg) => problems.push({ sev: "error", kind: "render", where: "сызба", msg }));
  return problems;
}

function renderIterations(its) {
  $("#iterations").innerHTML = its.map((it) => {
    const e = it.problems.filter((p) => p.sev === "error").length;
    const w = it.problems.length - e;
    const label = it.attempt === 0 ? "Алғашқы нұсқа" : `${it.attempt}-түзету`;
    return `<li>${label}: ${e ? `${e} қате` : "қате жоқ"}${w ? `, ${w} ескерту` : ""}</li>`;
  }).join("");
}

function renderReport(task, problems) {
  setText($("#understood"), task.meta.understood ? `Gemini есепті былай түсінді: ${task.meta.understood}` : "");
  const list = $("#problems");
  list.replaceChildren();
  if (!problems.length) {
    list.innerHTML = `<li class="is-ok"><strong>Барлық тексерістен өтті.</strong> Сонда да шартты, ишараларды және шешімді өзіңіз оқып шығыңыз.</li>`;
  }
  for (const p of problems) {
    const li = document.createElement("li");
    li.className = p.sev === "error" ? "is-error" : "is-warn";
    li.innerHTML = `<strong></strong> `;
    li.querySelector("strong").textContent = `${p.sev === "error" ? "Қате" : "Ескерту"} · ${CATEGORY[p.kind] || p.kind}`;
    li.append(`${p.where}: ${p.msg}`);
    list.appendChild(li);
  }
  const hasErrors = problems.some((p) => p.sev === "error");
  // В режиме сервера задача публикуется сама; кнопка нужна только без сервера
  $("#save").hidden = Boolean(server.server || viaProxy());
  $("#save").disabled = hasErrors;
}

// ---------- публикация в каталог ----------

async function publish(task, openAfter) {
  if (!task) return null;
  if (viaProxy()) {
    try {
      const id = await shareTask(task);
      current = { ...task, id };
      saveCustomTask(current);
      renderSaved();
      const box = $("#published");
      box.hidden = false;
      box.querySelector("strong").textContent = "Тапсырма сақталды: QR-код телефонда ашылады";
      box.querySelector("a").href = `task.html?remote=${encodeURIComponent(id)}`;
      status("Дайын. Тапсырма ашылған бетте «QR-код» батырмасын басыңыз.");
      if (openAfter) window.open(`task.html?remote=${encodeURIComponent(id)}`, "_blank", "noopener");
      return id;
    } catch (e) {
      status(`Ортақ сақтау мүмкін болмады (${e.message}). Тапсырма тек осы браузерде сақталды.`, "error");
    }
  }
  if (!server.server) {
    saveCustomTask(task);
    renderSaved();
    if (openAfter) window.open(`task.html?custom=${encodeURIComponent(task.id)}`, "_blank", "noopener");
    return null;
  }
  try {
    const res = await addToWorkshop(task);
    current = { ...task, id: res.id };
    const box = $("#published");
    box.hidden = false;
    box.querySelector("strong").textContent = `Каталогқа қосылды: «ЖИ-шеберхана», Ш${res.n}`;
    box.querySelector("a").href = res.url;
    status("Дайын. Тапсырма каталогта, оқушылар оны QR-код арқылы аша алады.");
    renderSaved();
    return res.id;
  } catch (e) {
    status(`Каталогқа қосылмады: ${e.message}${e.problems?.length ? ` — ${e.problems.slice(0, 3).join("; ")}` : ""}`, "error");
    return null;
  }
}

async function renderSaved() {
  const list = $("#saved-list");
  const tasks = server.server
    ? (await listWorkshop()).map((t) => ({ ...t, href: `task.html?id=${encodeURIComponent(t.id)}`, label: `Ш${t.n}` }))
    : listCustomTasks().map((t) => ({ ...t, href: /^u[0-9a-f]{12}$/.test(t.id) ? `task.html?remote=${encodeURIComponent(t.id)}` : `task.html?custom=${encodeURIComponent(t.id)}`, local: true }));
  list.replaceChildren(); // очищаем только после загрузки, чтобы список не «мигал»
  if (!tasks.length) {
    list.innerHTML = `<li class="empty">Әзірге тапсырма жоқ.</li>`;
    return;
  }
  for (const t of tasks.slice().reverse()) {
    const li = document.createElement("li");
    li.innerHTML = `
      <span class="badge badge--workshop"></span>
      <span class="badge ${t.engine === "desmos" ? "badge--desmos" : "badge--ggb"}">${t.engine === "desmos" ? "Desmos" : "GeoGebra"}</span>
      <span class="saved-title"></span>
      <a class="btn btn--ghost btn--sm" href="${t.href}">Ашу</a>
      <button class="btn btn--ghost btn--sm" type="button" data-act="del">Жою</button>`;
    li.querySelector(".badge--workshop").textContent = t.label || "Браузерде";
    li.querySelector(".saved-title").textContent = t.title;
    const del = li.querySelector("[data-act=del]");
    if (server.server && !server.canWrite) del.hidden = true;
    del.addEventListener("click", async () => {
      if (!confirm(`«${t.title}» тапсырмасын каталогтан жою керек пе?`)) return;
      try {
        if (t.local) deleteCustomTask(t.id);
        else await deleteFromWorkshop(t.id);
      } catch (e) {
        status(`Жою мүмкін болмады: ${e.message}`, "error");
      }
      renderSaved();
    });
    list.appendChild(li);
  }
}

// ---------- журнал ----------

function readLog() {
  try { return JSON.parse(localStorage.getItem(LOG_KEY) || "[]"); } catch { return []; }
}
function appendLog(entry) {
  const log = readLog();
  log.push(entry);
  localStorage.setItem(LOG_KEY, JSON.stringify(log));
}

function download(name, text) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- старт ----------

initForm();
initMode();
fetch("data/glossary.json").then((r) => r.json()).then((g) => { glossary = g; }).catch(() => {});
