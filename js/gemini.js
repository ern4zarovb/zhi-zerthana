// Вызов Gemini API (generateContent).
// Основной режим — через server.py: ключ хранится на компьютере учителя вне проекта, браузер его не видит.
// Запасной режим (сайт без сервера) — ключ в localStorage, запрос прямо на generativelanguage.googleapis.com.
import { WORKER_URL, ACCESS_CODE } from "./config.js";
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const KEY_STORAGE = "zhi-zerthana-gemini-key";
const MODEL_STORAGE = "zhi-zerthana-gemini-model";
const CODE_STORAGE = "zhi-zerthana-access-code";

// Стабильные модели из документации Gemini API (проверено 17.12.2026).
export const MODELS = [
  { id: "gemini-3.5-flash-lite", label: "gemini-3.5-flash-lite — жылдам, тұрақты (ұсынылады)" },
  { id: "gemini-3.8-flash", label: "gemini-3.8-flash — сапасы жоғары, бірақ жиі жүктелген" },
];

export const getKey = () => localStorage.getItem(KEY_STORAGE) || "";
export const setKey = (k) => (k ? localStorage.setItem(KEY_STORAGE, k.trim()) : localStorage.removeItem(KEY_STORAGE));
export const getModel = () => localStorage.getItem(MODEL_STORAGE) || MODELS[0].id;
export const setModel = (m) => localStorage.setItem(MODEL_STORAGE, m.trim());

export const getCode = () => localStorage.getItem(CODE_STORAGE) || ACCESS_CODE;
export const setCode = (c) => (c ? localStorage.setItem(CODE_STORAGE, c.trim()) : localStorage.removeItem(CODE_STORAGE));

export class GeminiError extends Error {}

// Режим «сервер»: ключ хранится на server.py, браузер его не видит. Иначе — прямой вызов с ключом.
let serverInfo = null;
export async function detectServer() {
  if (serverInfo) return serverInfo;
  try {
    const r = await fetch("api/status", { cache: "no-store" });
    serverInfo = r.ok ? await r.json() : { server: false };
  } catch {
    serverInfo = { server: false };
  }
  // Сайт на GitHub Pages: server.py нет, но может быть Cloudflare Worker с ключом Gemini
  if (!serverInfo.server && WORKER_URL) {
    try {
      const r = await fetch(`${WORKER_URL}/api/status`, { cache: "no-store" });
      if (r.ok) serverInfo = { server: false, ...(await r.json()) };
    } catch { /* Worker недоступен — запасной режим с ключом в браузере */ }
  }
  return serverInfo;
}

// contents — массив сообщений [{role: "user"|"model", parts: [...]}]
export async function generateJson({ key, model, system, contents, schema, signal, viaServer = false, viaWorker = false }) {
  const proxied = viaServer || viaWorker;
  if (!proxied && !key) throw new GeminiError("Gemini API кілті енгізілмеген.");
  const payload = {
    systemInstruction: { parts: [{ text: system }] },
    contents,
    generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema, temperature: 0.4 },
  };
  const url = viaWorker ? `${WORKER_URL}/api/generate` : viaServer ? "api/generate" : `${ENDPOINT}/${encodeURIComponent(model)}:generateContent`;
  const headers = { "Content-Type": "application/json" };
  if (viaWorker && getCode()) headers["X-Access-Code"] = getCode();
  if (!proxied) headers["x-goog-api-key"] = key;
  const body = JSON.stringify(proxied ? { model, ...payload } : payload);

  let res;
  for (let attempt = 0; ; attempt++) {
    try {
      res = await fetch(url, { method: "POST", signal, headers, body });
    } catch (e) {
      if (e.name === "AbortError") throw e;
      throw new GeminiError("Gemini серверіне қосылу мүмкін болмады. Интернет байланысын тексеріңіз.");
    }
    // Сервер сам повторяет запрос; при прямом вызове повторяем временные отказы здесь
    if (proxied || ![429, 500, 503].includes(res.status) || attempt >= 2) break;
    await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = typeof data?.error === "string" ? data.error : data?.error?.message || res.statusText;
    if (res.status === 400 && /API key/i.test(msg)) throw new GeminiError("API кілті жарамсыз. Кілтті тексеріңіз.");
    if (res.status === 403) throw new GeminiError(proxied ? msg : "Бұл кілтке Gemini API қолжетімсіз (403).");
    if (res.status === 404) throw new GeminiError(`«${model}» моделі табылмады. Басқа модельді таңдаңыз.`);
    if (res.status === 429) throw new GeminiError("Сұраныстар лимиті бітті (429). Біраз күтіп, қайталаңыз.");
    if (res.status === 503) throw new GeminiError(/кілт/i.test(msg) ? msg : "Gemini қазір шамадан тыс жүктелген (503). Бір минуттан кейін қайталаңыз.");
    throw new GeminiError(`Gemini қатесі (${res.status}): ${msg}`);
  }
  const cand = data.candidates?.[0];
  const text = cand?.content?.parts?.filter((p) => !p.thought).map((p) => p.text || "").join("") || "";
  if (!text) throw new GeminiError(`Gemini бос жауап қайтарды (${cand?.finishReason || "себебі белгісіз"}).`);
  try {
    return { data: JSON.parse(text), raw: text, usage: data.usageMetadata || null, modelContent: cand.content, servedModel: data.servedModel || model };
  } catch {
    throw new GeminiError("Gemini жауабы JSON пішімінде емес.");
  }
}

// Фото → base64 JPEG (длинная сторона не больше maxSide), чтобы не гонять мегабайты.
export async function imageToInlineData(file, maxSide = 1600) {
  const bitmap = await createImageBitmap(file);
  const k = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * k);
  canvas.height = Math.round(bitmap.height * k);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
  return { mimeType: "image/jpeg", data: dataUrl.split(",")[1], preview: dataUrl };
}
