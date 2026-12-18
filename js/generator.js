// Конструктор задач: схема ответа Gemini, промпт (на казахском) и перевод ответа в формат задачи сайта.
import { toPython } from "./expr.js";

const NUM = { type: "number" };
const STR = { type: "string" };

const CONDITION = {
  type: "object",
  properties: {
    v: { type: "string", description: "Айнымалы: жүгірткі аты немесе сандық жауап үшін «x»" },
    op: { type: "string", enum: ["near", "far", "lt", "gt", "oppositeSign"], description: "near — мәнге жақын, far — дұрыс жауаптан алыс, lt/gt — дұрыс жауаптан кіші/үлкен, oppositeSign — таңбасы қарама-қарсы" },
    to: { type: "number", description: "near үшін: оқушының типтік қате мәні" },
    useAnswer: { type: "boolean", description: "true болса, «to» орнына дұрыс жауап алынады (far, lt, gt, oppositeSign үшін)" },
  },
  required: ["v", "op", "useAnswer"],
};

const LEVEL = {
  type: "object",
  properties: {
    level: { type: "string", enum: ["Жеңіл", "Орта", "Күрделі"] },
    statement: { type: "string", description: "Оқушыға арналған шарт, қазақша, формулалар $...$ ішінде" },
    checkType: { type: "string", enum: ["sliders", "number"], description: "sliders — оқушы жүгірткілерді дұрыс мәнге қояды; number — санды жауап енгізеді" },
    sliders: {
      type: "array",
      description: "Коэффициенттер жүгірткілері. Оқушы оларды жылжытып, графиктің өзгерісін нақты уақытта көреді",
      items: {
        type: "object",
        properties: {
          name: { type: "string", description: "Латын әрпі немесе әріп+цифр: a, b, k, m, x0. Грек әрпі үшін: omega, phi" },
          min: NUM, max: NUM, step: NUM,
          start: { type: "number", description: "Бастапқы мән, дұрыс жауапқа тең болмауы керек" },
          answer: { type: "number", description: "Дұрыс мән. min + n·step түрінде дәл алынуы керек" },
          unit: { type: "string", description: "Өлшем бірлігі қазақша (см, Н, с) немесе бос жол" },
        },
        required: ["name", "min", "max", "step", "start", "answer", "unit"],
      },
    },
    numberAnswer: { type: "number", description: "checkType = number болғанда дұрыс сандық жауап" },
    numberUnit: STR,
    numberTol: { type: "number", description: "Сандық жауаптың рұқсат етілген қателігі, мысалы 0.01" },
    answerExpr: { type: "string", description: "checkType = number: жауапты шарттағы деректерден тәуелсіз есептейтін арифметикалық өрнек, мысалы sqrt(13^2-5^2)" },
    graphCheck: {
      type: "object",
      description: "checkType = sliders: дұрыс графикті тексеру үшін",
      properties: {
        expr: { type: "string", description: "y-тің x және жүгірткі аттары арқылы өрнегі, * және ^ белгілерімен: a*(x-m)^2+n" },
        points: { type: "array", description: "Дұрыс график міндетті түрде өтетін кемінде 2 нүкте [x, y]", items: { type: "array", items: NUM, minItems: 2, maxItems: 2 } },
      },
      required: ["expr", "points"],
    },
    desmos: {
      type: "object",
      properties: {
        expressions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              latex: { type: "string", description: "Desmos LaTeX: y=a(x-m)^2+n. Жүгірткі айнымалыларын қайта анықтама" },
              color: { type: "string", enum: ["primary", "accent", "muted", "err"] },
              dashed: { type: "boolean" },
              label: STR,
            },
            required: ["latex", "color", "dashed", "label"],
          },
        },
        points: { type: "array", items: { type: "object", properties: { x: NUM, y: NUM, label: STR }, required: ["x", "y", "label"] } },
        bounds: { type: "object", properties: { left: NUM, right: NUM, bottom: NUM, top: NUM }, required: ["left", "right", "bottom", "top"] },
        xAxis: STR,
        yAxis: STR,
      },
      required: ["expressions", "points", "bounds"],
    },
    geogebra: {
      type: "object",
      properties: {
        commands: { type: "array", items: STR, description: "Ағылшынша GeoGebra командалары. Алдымен жүгірткі сандары: a=1. Содан кейін f(x)=a*x^2+b, A=(1,2), Segment(A,B)" },
        fixed: { type: "array", items: STR },
        labels: { type: "array", items: STR },
        view: { type: "array", items: NUM, minItems: 4, maxItems: 4, description: "[xmin, xmax, ymin, ymax]" },
        grid: { type: "boolean" },
        axes: { type: "boolean" },
      },
      required: ["commands", "view", "axes"],
    },
    rules: {
      type: "array",
      description: "Типтік қателер және оларға сатылы ишаралар",
      items: {
        type: "object",
        properties: {
          when: { type: "array", items: CONDITION, minItems: 1 },
          hints: { type: "array", items: STR, minItems: 1, maxItems: 3 },
        },
        required: ["when", "hints"],
      },
    },
    fallbackHints: { type: "array", items: STR, minItems: 1, maxItems: 3 },
    solution: { type: "string", description: "Толық шешім қазақша, формулалар $...$ ішінде" },
    wrongExample: {
      type: "object",
      description: "Ережелердің бірі ұстайтын типтік қате жауап",
      properties: {
        sliders: { type: "array", items: { type: "object", properties: { name: STR, value: NUM }, required: ["name", "value"] } },
        answer: STR,
      },
    },
  },
  required: ["level", "statement", "checkType", "sliders", "rules", "fallbackHints", "solution", "wrongExample"],
};

export const TASK_SCHEMA = {
  type: "object",
  properties: {
    understood: { type: "string", description: "Тапсырманы қалай түсінгеніңді 1–2 сөйлеммен қазақша жаз. Фото оқылмаса, соны жаз" },
    title: { type: "string", description: "Қысқа тақырып қазақша" },
    grade: { type: "string", description: "Мысалы: 9-сынып" },
    goal: { type: "string", description: "Тапсырманың мақсаты бір сөйлеммен" },
    levels: { type: "array", items: LEVEL, minItems: 1, maxItems: 3 },
  },
  required: ["understood", "title", "grade", "goal", "levels"],
};

export function systemPrompt({ engine, levels, grade, glossary }) {
  const terms = glossary.slice(0, 120).map((t) => t.kk).join("; ");
  const engineRules = engine === "desmos"
    ? `Құрал: Desmos. Тек «desmos» өрісін толтыр, «geogebra» өрісін жазба.
- Өрнектер Desmos LaTeX пішімінде: y=a(x-m)^2+n, y=k x+b, y=A\\sin(\\omega x+\\varphi).
- Жүгірткі айнымалылары автоматты түрде анықталады — оларды өрнектерде «a=1» түрінде қайта анықтама.
- Әріп+цифр атауы LaTeX-те астыңғы индекспен жазылады: x0 → x_0. Грек атаулары: omega → \\omega, phi → \\varphi.
- Мақсат график немесе берілген нүктелер болса, оны color: "accent", dashed: true етіп көрсет.`
    : `Құрал: GeoGebra. Тек «geogebra» өрісін толтыр, «desmos» өрісін жазба.
- Командалар тек ағылшынша, GeoGebra-да шын бар командалар: Point, Segment, Line, Polygon, Circle, Midpoint, Intersect, Vector, Angle, Function, Integral, LeftSum, RectangleSum.
- TriangleCenter, RightSum сияқты күдікті командаларды қолданба.
- Әр жүгірткі атын командалардың басында бос сан ретінде анықта: a=1. Функцияларды солар арқылы жаз: f(x)=a*x^2+b*x+c.
- Көбейтуді әрқашан * белгісімен жаз.`;

  return `Сен — қазақ мектебіндегі математика және физика мұғалімінің ЖИ-көмекшісісің.
Мұғалім мәтін немесе фото түрінде есеп береді. Сенің міндетің — осы есепті интерактивті тапсырмаға айналдыру:
оқушы коэффициенттер жүгірткілерін жылжытып, графиктің немесе сызбаның нақты уақытта қалай өзгеретінін көреді,
содан кейін дұрыс жауапты табады. Жауабың тек берілген JSON-схемаға сай болуы керек.

Тіл:
- Оқушыға арналған барлық мәтін (тақырып, шарт, ишара, шешім, белгілер) — әдеби қазақ тілінде.
- Орыс сөздерін және калькаларды қолданба. Мына терминдерді қолдан: ${terms}.
- Формулалар $...$ ішінде LaTeX-пен жазылады. Ондық бөлшекті үтірмен жаз: $2{,}5$.

Математика:
- Деңгейлер саны: ${levels}. ${levels > 1 ? "Жеңілден күрделіге қарай: бірінші деңгей есептің өзі, келесілері оны тереңдетеді." : "Тек бір деңгей: есептің өзі."}
- Сынып: ${grade || "есептің мазмұнына қарай өзің анықта"}.
- Әр жауапты екі рет, әртүрлі тәсілмен тексер. Дұрыс жауап жүгірткіде min + n·step түрінде дәл алынуы тиіс.
- Жүгірткінің бастапқы мәні (start) дұрыс жауапқа тең болмасын.
- checkType = sliders болса, graphCheck толтыр: дұрыс графиктің өрнегі және ол өтетін кемінде 2 нүкте.
- checkType = number болса, numberAnswer, numberTol және answerExpr толтыр. answerExpr — жауапты шарттағы сандардан қайта есептейтін өрнек.
- rules: оқушылардың 2–3 типтік қатесі және әрқайсысына 1–3 сатылы ишара. Ереже дұрыс жауапқа ешқашан іске қоспасын.
- wrongExample: ережелердің бірі ұстайтын нақты қате жауап.
- Сызбада жауапты ашып көрсетпе: ізделетін төбені, түбірлерді, қиылысу нүктесін, ең кіші/ең үлкен мәнді
  белгіленген нүкте немесе «y = жауап» сызығы түрінде қойма. Сызбада тек шартта берілген деректер болсын.

${engineRules}

Егер есеп интерактивті сызбаға келмесе немесе фото оқылмаса, «understood» өрісінде соны айт және ең жақын интерактивті нұсқасын құрастыр.`;
}

export function repairMessage(problems) {
  const list = problems.map((p, i) => `${i + 1}. ${p}`).join("\n");
  return `Тексеру кезінде мына қателер табылды:\n${list}\n\nБарлық қателерді түзетіп, толық JSON-ды схема бойынша қайта жібер. Түзетілмеген бөліктерді өзгертпе.`;
}

// ---------- ответ Gemini → формат задачи сайта ----------

const GREEK = { alpha: "\\alpha", beta: "\\beta", omega: "\\omega", phi: "\\varphi", varphi: "\\varphi", theta: "\\theta", lambda: "\\lambda" };
const GREEK_LABEL = { alpha: "α", beta: "β", omega: "ω", phi: "φ", varphi: "φ", theta: "θ", lambda: "λ" };
const SUB = "₀₁₂₃₄₅₆₇₈₉";

function sliderTex(name) {
  if (GREEK[name]) return GREEK[name];
  const m = name.match(/^([A-Za-z])(\d+)$/);
  return m ? `${m[1]}_${m[2]}` : name;
}
function sliderLabel(name) {
  if (GREEK_LABEL[name]) return GREEK_LABEL[name];
  const m = name.match(/^([A-Za-z])(\d+)$/);
  return m ? m[1] + [...m[2]].map((d) => SUB[d]).join("") : name;
}
function cleanName(name) {
  return String(name).replace(/[^A-Za-z0-9]/g, "") || "a";
}

export function convertTask(gen, { engine, model, source }) {
  const id = `custom-${Date.now().toString(36)}`;
  const levels = (gen.levels || []).map((g) => {
    const lv = {
      level: g.level,
      statement: g.statement,
      check: { type: g.checkType },
      rules: (g.rules || []).map((r) => ({
        when: (r.when || []).map((c) => {
          const cond = { v: c.v === "x" || g.checkType === "number" ? (c.v || "x") : cleanName(c.v), op: c.op };
          if (!c.useAnswer && typeof c.to === "number") cond.to = c.to;
          return cond;
        }),
        hints: r.hints || [],
      })),
      fallbackHints: g.fallbackHints || [],
      solution: g.solution,
    };

    const sliders = {};
    for (const s of g.sliders || []) {
      const n = cleanName(s.name);
      sliders[n] = { tex: sliderTex(n), label: sliderLabel(n), min: s.min, max: s.max, step: s.step, start: s.start };
      if (s.unit) sliders[n].unit = s.unit;
    }
    if (Object.keys(sliders).length) lv.sliders = sliders;

    if (g.checkType === "number") {
      lv.answer = { x: g.numberAnswer };
      lv.tol = typeof g.numberTol === "number" && g.numberTol > 0 ? g.numberTol : 0.01;
      if (g.numberUnit) lv.check.unit = g.numberUnit;
      if (g.answerExpr) lv.verify = [{ type: "zero", exprs: [`(${toPython(g.answerExpr)})-x`] }];
    } else {
      lv.answer = {};
      lv.tol = {};
      for (const s of g.sliders || []) {
        const n = cleanName(s.name);
        lv.answer[n] = s.answer;
        lv.tol[n] = Math.max(s.step * 0.4, 1e-9);
      }
      if (g.graphCheck?.expr) {
        lv.verify = [{ type: "points", expr: toPython(g.graphCheck.expr), points: g.graphCheck.points || [] }];
      }
    }

    if (engine === "desmos") {
      const d = g.desmos || {};
      lv.expressions = (d.expressions || []).map((e) => ({
        latex: e.latex, color: e.color || "primary", ...(e.dashed ? { style: "dashed" } : {}), ...(e.label ? { label: e.label } : {}),
      }));
      lv.points = (d.points || []).map((p) => (p.label ? [p.x, p.y, p.label] : [p.x, p.y]));
      if (d.bounds) lv.bounds = d.bounds;
      if (d.xAxis || d.yAxis) lv.axes = { x: d.xAxis || "", y: d.yAxis || "" };
    } else {
      const gg = g.geogebra || {};
      const commands = [...(gg.commands || [])];
      // жүгірткі сандары GeoGebra-да анықталмаса, басына қосамыз
      for (const [n, s] of Object.entries(sliders)) {
        if (!commands.some((c) => new RegExp(`^\\s*${n}\\s*=`).test(c))) commands.unshift(`${n}=${s.start}`);
      }
      lv.ggb = { commands, fixed: gg.fixed || [], labels: gg.labels || [], view: gg.view, grid: Boolean(gg.grid), axes: gg.axes !== false };
    }

    const right = g.checkType === "number"
      ? { answer: String(g.numberAnswer) }
      : { sliders: { ...lv.answer } };
    const w = g.wrongExample || {};
    const wrong = g.checkType === "number"
      ? { answer: w.answer ?? "" }
      : { sliders: Object.fromEntries((w.sliders || []).map((s) => [cleanName(s.name), s.value])) };
    lv.test = { wrong, right };
    return lv;
  });

  return {
    id,
    engine,
    title: gen.title,
    grade: gen.grade,
    goal: gen.goal,
    levels,
    meta: {
      generatedBy: `Gemini (${model}) — мұғалімнің ЖИ-конструкторы`,
      verifiedBy: "",
      source,
      understood: gen.understood,
      createdAt: new Date().toISOString(),
    },
  };
}
