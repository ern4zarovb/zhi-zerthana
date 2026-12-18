// Страница списка: ашылған кезде анимациялар мен сілтемедегі сүзгі (tasks.html#physics т.б.)
import { observeAll } from "./motion.js";
observeAll();
const map = { desmos: "desmos", geogebra: "geogebra", physics: "physics", "ai-error": "aiError", workshop: "workshop" };
const f = map[location.hash.slice(1)];
if (f) document.querySelector(`.chip[data-filter="${f}"]`)?.click();
