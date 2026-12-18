// Главная: демо-парабола, пример ишары, сравнение «есеп → тапсырма», QR, появление блоков.
import { observeAll } from "./motion.js";
import { qrSvg, taskUrl } from "./qr.js";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s) => document.querySelector(s);
const comma = (v, d = 1) => v.toFixed(d).replace(".", ",").replace("-", "−");

// 1. Демо в hero: y = a·x², жүгірткі a параметрін өзгертеді (рука ведёт график 1:1)
(() => {
  const range = $("#demo-a"), curve = $("#demo-curve"), dot = $("#demo-dot"), out = $("#demo-out");
  if (!range) return;
  let a = Number(range.value), tween = 0;
  const X0 = 120, Y0 = 76, KX = 40, KY = 8.5;
  const draw = () => {
    let d = "";
    for (let x = -2.9; x <= 2.901; x += 0.1) d += `${d ? "L" : "M"}${(X0 + x * KX).toFixed(1)} ${(Y0 - a * x * x * KY).toFixed(1)} `;
    curve.setAttribute("d", d);
    dot.setAttribute("cy", (Y0 - a * 2.25 * KY).toFixed(1));
    out.textContent = comma(a);
  };
  range.addEventListener("input", () => { cancelAnimationFrame(tween); a = Number(range.value); draw(); });
  range.addEventListener("pointerdown", () => cancelAnimationFrame(tween));
  draw();
  if (reduce) return;
  const goal = a, t0 = performance.now() + 900;
  a = 0; draw();
  const step = (now) => {
    const p = Math.min(1, Math.max(0, (now - t0) / 1000));
    a = goal * (1 - Math.pow(1 - p, 4)); draw();
    if (p < 1) tween = requestAnimationFrame(step);
  };
  tween = requestAnimationFrame(step);
})();

// 2. Мысал ишары: қате → ишара 1 → ишара 2 → дұрыс (көрінгенде ғана жүреді)
(() => {
  const mock = $("#mock");
  if (!mock) return;
  const fb = $("#mk-fb"), k = $("#mk-k"), b = $("#mk-b");
  const imgs = [...mock.querySelectorAll(".mock-guide img")];
  const S = [
    { k: 0, b: 0, kind: "hint", t: "Ишара 1/3", x: "Түзу A нүктесінен өтуі керек. b мәнін тексер.", g: "hint" },
    { k: 0, b: 1, kind: "hint", t: "Ишара 2/3", x: "Енді B(2; 5) нүктесіне қара: k мәнін арттыр.", g: "hint" },
    { k: 2, b: 1, kind: "ok", t: "Жауабыңыз дұрыс!", x: "y = 2x + 1 графигі екі нүктеден де өтеді.", g: "ok" },
  ];
  let i = -1, timer = 0;
  const show = (n) => {
    const s = S[n];
    k.textContent = s.k; b.textContent = s.b;
    fb.dataset.k = s.kind;
    fb.innerHTML = `<strong></strong><span></span>`;
    fb.firstChild.textContent = s.t; fb.lastChild.textContent = s.x;
    imgs.forEach((im) => im.classList.toggle("on", im.dataset.s === s.g));
  };
  const next = () => { i = (i + 1) % S.length; show(i); };
  if (reduce) { show(S.length - 1); return; }
  const go = () => { if (!timer) { next(); timer = setInterval(next, 3400); } };
  const stop = () => { clearInterval(timer); timer = 0; };
  new IntersectionObserver((e) => (e[0].isIntersecting ? go() : stop()), { threshold: 0.4 }).observe(mock);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : null));
  mock.addEventListener("pointerenter", stop);
  mock.addEventListener("pointerleave", () => { if (mock.getBoundingClientRect().top < innerHeight) go(); });
})();

// 3. Бөлгіш: есептің суреті ↔ тірі тапсырма
(() => {
  const box = $("#compare"), range = $("#cmp-range");
  if (!box) return;
  const set = (v) => box.style.setProperty("--pos", `${v}%`);
  range.addEventListener("input", () => { box.dataset.touched = "1"; set(range.value); });
  if (reduce) return;
  // первый показ: бөлгіш оңнан ортаға жылжиды, содан кейін қолға беріледі
  set(92); range.value = 92;
  new IntersectionObserver((e, io) => {
    if (!e[0].isIntersecting) return;
    io.disconnect();
    const t0 = performance.now() + 300;
    const step = (now) => {
      if (box.dataset.touched) return;
      const p = Math.min(1, Math.max(0, (now - t0) / 900));
      const v = 92 - 42 * (1 - Math.pow(1 - p, 4));
      set(v); range.value = v;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, { threshold: 0.5 }).observe(box);
})();

// 4. Нақты QR: бірінші тапсырмаға апарады
const qr = $("#qr-demo");
if (qr) qr.innerHTML = qrSvg(taskUrl("t01-linear"), "«Сызықтық функция» тапсырмасының QR-коды");

// 5. Сенсорлы экранда команда карточкасы қимылды ауыстырады
if (matchMedia("(hover: none)").matches) {
  document.querySelectorAll(".member").forEach((c) => c.addEventListener("click", () => c.classList.toggle("is-alt")));
}

observeAll();
