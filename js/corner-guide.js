// Проводник в нижнем углу экрана: выглядывает из-за края, по событию выезжает и говорит в облачке.
// Используется на странице задачи (ишара, дұрыс жауап) и в конструкторе учителя (фразы при ожидании).
// Только transform/opacity; при prefers-reduced-motion положение не анимируется.
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * @param {{poses: Record<string,string>, label?: string, side?: "right"|"left"}} opts
 * poses — { имя: путь_к_webp }; поза «idle» обязательна.
 */
export function createCornerGuide({ poses, label = "Жолбасшы", side = "right", ask = "Көмектесейін бе?" }) {
  const root = document.createElement("aside");
  root.className = `corner corner--${side} is-peek`;
  root.innerHTML = `
    <div class="corner-bubble" role="status" aria-live="polite" hidden>
      <button type="button" class="corner-x" aria-label="Облақшаны жабу">×</button>
      <p class="corner-title"></p>
      <div class="corner-text"></div>
    </div>
    <button type="button" class="corner-ask" tabindex="-1" aria-hidden="true">${ask}</button>
    <button type="button" class="corner-body" aria-label="${label}: соңғы сөзін қайталау">
      ${Object.entries(poses).map(([k, src]) => `<img data-s="${k}" src="${src}" alt="" width="560" height="617" decoding="async">`).join("")}
    </button>`;
  document.body.append(root);

  const bubble = root.querySelector(".corner-bubble");
  const titleEl = root.querySelector(".corner-title");
  const textEl = root.querySelector(".corner-text");
  const imgs = [...root.querySelectorAll("img")];
  let hideTimer = 0, downTimer = 0, swapTimer = 0, last = null, tapHandler = null;

  function pose(name) {
    if (!poses[name]) name = "idle";
    imgs.forEach((i) => i.classList.toggle("on", i.dataset.s === name));
    root.dataset.state = name;
  }
  pose("idle");

  function fill(m) {
    bubble.dataset.kind = m.kind || "";
    titleEl.textContent = m.title || "";
    titleEl.hidden = !m.title;
    if (m.html != null) textEl.innerHTML = m.html; else textEl.textContent = m.text || "";
  }

  /** Показать реплику. m: {title?, text?|html?, pose?, stay?: мс — вернуться в «выглядывание» через это время (0 = не возвращаться)} */
  function say(m) {
    last = m;
    clearTimeout(hideTimer); clearTimeout(downTimer);
    root.classList.remove("is-peek");
    if (m.pose) pose(m.pose);
    const open = !bubble.hidden && bubble.classList.contains("on");
    if (open && !reduce) {
      // уже говорит: плавно меняем текст, не закрывая облачко
      textEl.classList.add("is-swap"); titleEl.classList.add("is-swap");
      clearTimeout(swapTimer);
      swapTimer = setTimeout(() => { fill(m); textEl.classList.remove("is-swap"); titleEl.classList.remove("is-swap"); }, 140);
    } else {
      fill(m);
      bubble.hidden = false;
      void bubble.offsetWidth; // запуск перехода из исходного состояния
      bubble.classList.add("on");
    }
    if (m.stay) downTimer = setTimeout(hide, m.stay);
  }

  function closeBubble() {
    bubble.classList.remove("on");
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { bubble.hidden = true; }, reduce ? 0 : 180);
  }

  /** Убрать облачко и спрятать проводника за край. */
  function hide({ keepUp = false } = {}) {
    clearTimeout(downTimer);
    closeBubble();
    if (!keepUp) root.classList.add("is-peek");
  }

  root.querySelector(".corner-x").addEventListener("click", () => hide());
  const tap = () => {
    if (!bubble.hidden && bubble.classList.contains("on")) return hide();
    if (tapHandler) return tapHandler();
    if (last) say({ ...last, stay: 0 });
  };
  root.querySelector(".corner-body").addEventListener("click", tap);
  root.querySelector(".corner-ask").addEventListener("click", tap);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !bubble.hidden) hide(); });

  return {
    root, say, hide, pose,
    get isOpen() { return !bubble.hidden && bubble.classList.contains("on"); },
    get last() { return last; },
    onTap(fn) { tapHandler = fn; },
  };
}
