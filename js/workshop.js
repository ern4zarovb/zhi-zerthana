// «ЖИ-шеберхана» — категория каталога с задачами, которые учитель создал в ЖИ-конструкторе.
import { WORKER_URL } from "./config.js";
import { getCode } from "./gemini.js";

// Файлы: product/tasks/wNN.json и список product/tasks/workshop.json (пишет их только server.py).

export async function listWorkshop() {
  try {
    const r = await fetch("tasks/workshop.json", { cache: "no-store" });
    if (!r.ok) return [];
    return ((await r.json()).tasks || []).sort((a, b) => a.n - b.n);
  } catch {
    return [];
  }
}

async function call(method, url, body, keepalive = false) {
  const r = await fetch(url, {
    method,
    keepalive, // запрос журнала не обрывается, даже если учитель сразу уходит со страницы
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error(data.error || `Сервер қатесі (${r.status})`);
    err.problems = data.problems || [];
    throw err;
  }
  return data;
}

export const addToWorkshop = (task) => call("POST", "api/tasks", task);
export const deleteFromWorkshop = (id) => call("DELETE", `api/tasks/${encodeURIComponent(id)}`);
export const sendGenerationLog = (entry) => call("POST", "api/log", entry, true).catch(() => {});

// Сайт на GitHub Pages: задача сохраняется в общем хранилище прокси, чтобы QR-код открывался на любом телефоне.
export async function shareTask(task) {
  const r = await fetch(`${WORKER_URL}/api/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Access-Code": getCode() },
    body: JSON.stringify(task),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `Сервер қатесі (${r.status})`);
  return data.id;
}

export async function loadSharedTask(id) {
  const r = await fetch(`${WORKER_URL}/api/tasks?id=${encodeURIComponent(id)}`);
  if (!r.ok) throw new Error("not found");
  return r.json();
}
