// Общее движение сайта: появление блоков при прокрутке. Без библиотек, только transform/opacity (в CSS).
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

const io = "IntersectionObserver" in window
  ? new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("is-in");
        io.unobserve(e.target);
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 })
  : null;

// Элементы, которые уже на экране при загрузке, показываем сразу, остальные — при подходе.
export function observe(el) {
  if (!io || reduce && false) { el.classList.add("is-in"); return; }
  io.observe(el);
}

export function observeAll(root = document) {
  root.querySelectorAll(".reveal:not(.is-in)").forEach(observe);
}
