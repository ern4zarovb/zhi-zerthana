// QR-коды для открытия задач на телефоне ученика.
// Библиотека: product/vendor/qrcode.js (qrcode-generator, MIT, Kazuhiko Arase) — работает без интернета.
import qrcode from "../vendor/qrcode.js";

const BASE_KEY = "zhi-zerthana-base-url";

function siteDir() {
  return location.href.replace(/[?#].*$/, "").replace(/[^/]*$/, "");
}

export function isLocalHost(url) {
  try {
    const h = new URL(url).hostname;
    return h === "localhost" || h === "127.0.0.1" || h === "[::1]" || h.endsWith(".localhost");
  } catch {
    return true;
  }
}

// Адрес сайта, который будет зашит в QR: сохранённый учителем или текущий.
export function getBaseUrl() {
  const saved = localStorage.getItem(BASE_KEY);
  return saved || siteDir();
}

export function setBaseUrl(url) {
  let u = url.trim();
  if (!u) {
    localStorage.removeItem(BASE_KEY);
    return getBaseUrl();
  }
  if (!/^https?:\/\//i.test(u)) u = `http://${u}`;
  if (!u.endsWith("/")) u += "/";
  new URL(u); // бросит ошибку на некорректный адрес
  localStorage.setItem(BASE_KEY, u);
  return u;
}

export function taskUrl(id, base = getBaseUrl()) {
  return `${base}task.html?id=${encodeURIComponent(id)}`;
}

export function qrSvg(text, title = "QR-код") {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: title, title });
}

export const LOCAL_WARNING =
  "Бұл мекенжай тек осы компьютерде ашылады. Телефон үшін компьютердің жергілікті желідегі IP мекенжайын " +
  "(мысалы, http://192.168.1.10:8000/) немесе сайттың интернеттегі мекенжайын енгізіңіз.";
