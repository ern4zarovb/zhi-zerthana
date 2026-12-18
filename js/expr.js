// Безопасный вычислитель математических выражений (без eval).
// Поддерживает: числа, переменные, + - * / ^ ** , скобки, унарный минус,
// функции sin cos tan sqrt exp ln log abs, константы pi, e.
// Используется для независимой проверки задач, которые сгенерировал ИИ.

const FUNCS = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, sqrt: Math.sqrt, exp: Math.exp,
  ln: Math.log, log: Math.log, abs: Math.abs,
};
const CONSTS = { pi: Math.PI, e: Math.E };

function tokenize(src) {
  const s = src.replace(/\*\*/g, "^").replace(/π/g, "pi").replace(/−/g, "-").replace(/·|×/g, "*");
  const out = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const num = s.slice(i).match(/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i);
    if (num) { out.push({ t: "num", v: Number(num[0]) }); i += num[0].length; continue; }
    const id = s.slice(i).match(/^[A-Za-z_][A-Za-z_0-9]*/);
    if (id) { out.push({ t: "id", v: id[0] }); i += id[0].length; continue; }
    if ("+-*/^(),".includes(c)) { out.push({ t: c }); i++; continue; }
    throw new Error(`Таныс емес таңба: «${c}»`);
  }
  return out;
}

// Грамматика: expr = term (('+'|'-') term)* ; term = unary (('*'|'/'|неявное умножение) unary)* ;
// unary = '-' unary | power ; power = atom ('^' unary)? ; atom = num | id | id '(' expr ')' | '(' expr ')'
export function compile(src) {
  const tk = tokenize(src);
  let p = 0;
  const peek = () => tk[p];
  const eat = (t) => {
    if (tk[p]?.t !== t) throw new Error(`«${t}» күтілді`);
    return tk[p++];
  };

  function expr() {
    let node = term();
    while (peek() && (peek().t === "+" || peek().t === "-")) {
      const op = tk[p++].t;
      const l = node, r = term();
      node = op === "+" ? (env) => l(env) + r(env) : (env) => l(env) - r(env);
    }
    return node;
  }
  function startsAtom(t) { return t && (t.t === "num" || t.t === "id" || t.t === "("); }
  function term() {
    let node = unary();
    for (;;) {
      const t = peek();
      if (t && (t.t === "*" || t.t === "/")) {
        p++;
        const l = node, r = unary();
        node = t.t === "*" ? (env) => l(env) * r(env) : (env) => l(env) / r(env);
      } else if (startsAtom(t)) { // неявное умножение: 2x, 3(x+1)
        const l = node, r = unary();
        node = (env) => l(env) * r(env);
      } else break;
    }
    return node;
  }
  function unary() {
    if (peek()?.t === "-") { p++; const a = unary(); return (env) => -a(env); }
    if (peek()?.t === "+") { p++; return unary(); }
    return power();
  }
  function power() {
    const base = atom();
    if (peek()?.t === "^") { p++; const ex = unary(); return (env) => base(env) ** ex(env); }
    return base;
  }
  function atom() {
    const t = tk[p++];
    if (!t) throw new Error("Өрнек аяқталмаған");
    if (t.t === "num") return () => t.v;
    if (t.t === "(") { const e = expr(); eat(")"); return e; }
    if (t.t === "id") {
      if (peek()?.t === "(" && FUNCS[t.v]) {
        p++;
        const arg = expr();
        eat(")");
        const f = FUNCS[t.v];
        return (env) => f(arg(env));
      }
      const name = t.v;
      return (env) => {
        if (name in env) return env[name];
        if (name in CONSTS) return CONSTS[name];
        throw new Error(`Белгісіз айнымалы: ${name}`);
      };
    }
    throw new Error(`Күтпеген таңба: «${t.t}»`);
  }

  const fn = expr();
  if (p !== tk.length) throw new Error(`Артық таңбалар: «${tk.slice(p).map((x) => x.v ?? x.t).join("")}»`);
  return fn;
}

// Нормализует выражение для Python-валидатора: явное «*», «^» → «**».
export function toPython(src) {
  const tk = tokenize(src);
  let out = "";
  tk.forEach((t, i) => {
    const prev = tk[i - 1];
    const prevEnds = prev && (prev.t === "num" || prev.t === ")" || (prev.t === "id" && !(FUNCS[prev.v] && t.t === "(")));
    const curStarts = t.t === "num" || t.t === "id" || t.t === "(";
    if (prevEnds && curStarts) out += "*";
    out += t.t === "num" || t.t === "id" ? String(t.v) : t.t === "^" ? "**" : t.t;
  });
  return out;
}

export function evaluate(src, env = {}) {
  return compile(src)(env);
}
