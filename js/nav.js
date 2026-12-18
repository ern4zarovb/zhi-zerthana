// Бургер-мәзір телефонда: барлық бөлімдерге (Дәрістер, Тапсырмалар, ЖИ-конструктор…) сілтемелер.
// Үлкен экранда әдеттегі мәзір сақталады, бұл батырма тек ≤560px кезінде көрінеді (css/dala.css).
const LINKS = [
  ["index.html", "Басты бет"],
  ["lectures.html", "Дәрістер"],
  ["tasks.html", "Тапсырмалар"],
  ["constructor.html", "ЖИ-конструктор"],
  ["qr.html", "QR-кодтар"],
  ["index.html#teacher", "Мұғалімге"],
  ["index.html#team", "Команда"],
];

function init() {
  const header = document.querySelector(".site-header");
  const wrap = header?.querySelector(".wrap");
  if (!wrap || header.querySelector(".nav-toggle")) return;

  const page = location.pathname.split("/").pop() || "index.html";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "nav-toggle";
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-controls", "nav-panel");
  btn.setAttribute("aria-label", "Мәзірді ашу");
  btn.innerHTML = '<span class="nav-toggle-bars" aria-hidden="true"><i></i><i></i><i></i></span>';
  wrap.appendChild(btn);

  const panel = document.createElement("nav");
  panel.id = "nav-panel";
  panel.className = "nav-panel";
  panel.setAttribute("aria-label", "Толық мәзір");
  panel.hidden = true;
  panel.innerHTML = LINKS.map(([href, text]) => {
    const here = href.split("#")[0] === page && !href.includes("#");
    return `<a class="nav-link" href="${href}"${here ? ' aria-current="page"' : ""}>${text}</a>`;
  }).join("");
  header.appendChild(panel);

  let hideTimer;
  const setOpen = (open) => {
    clearTimeout(hideTimer);
    btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", open ? "Мәзірді жабу" : "Мәзірді ашу");
    document.documentElement.classList.toggle("nav-open", open);
    if (open) {
      panel.hidden = false;
      void panel.offsetWidth; // принудительный reflow: переход запускается и в фоновой вкладке
      panel.classList.add("is-open");
    } else {
      panel.classList.remove("is-open");
      hideTimer = setTimeout(() => { panel.hidden = true; }, 200);
    }
  };
  btn.addEventListener("click", () => setOpen(btn.getAttribute("aria-expanded") !== "true"));
  panel.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
  document.addEventListener("click", (e) => {
    if (btn.getAttribute("aria-expanded") === "true" && !header.contains(e.target)) setOpen(false);
  });
  matchMedia("(min-width: 561px)").addEventListener("change", (e) => { if (e.matches) setOpen(false); });
}

init();
