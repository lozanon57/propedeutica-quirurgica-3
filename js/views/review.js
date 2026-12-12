// Repaso de hoy: recuperar de memoria antes de ver la respuesta, decir cuánta seguridad se tiene
// y dejar que el sistema decida cuándo vuelve cada tarjeta.
import { esc, rich } from "../util.js";
import * as store from "../store.js";
import * as srs from "../srs.js";
import { colorVars } from "../data.js";

const REQUEUE_GAP = 3; // una tarjeta fallada vuelve a salir tres tarjetas después
const CONF = [
  ["sure", "La sé"],
  ["doubt", "Dudo"],
  ["blank", "No la sé"],
];

export function allCards(data) {
  return data.classes.flatMap((c) => [
    ...srs.cardsFor(c, store.get(c.id, "test"), store.get(c.id, "fallos")),
    ...srs.socialCards(c, data.feed?.[c.id], store.get(c.id, "reels"), store.get(c.id, "saved")),
  ]);
}

/** Lo que hay que repasar hoy, para la tarjeta de inicio y la cabecera del repaso. */
export function todayStatus(data) {
  return srs.dueCards(allCards(data), store.getSrs(), store.getSrsMeta());
}

export function renderReview(data, { onDone } = {}) {
  const plan = todayStatus(data);
  let queue = plan.cards;
  const requeued = new Set();
  let pos = 0;
  let ok = 0;
  let bad = 0;
  let step = "ask";
  let conf = null;
  let typed = "";

  const html = `<div data-review></div>`;
  const bind = (root) => {
    const box = root.querySelector("[data-review]");
    const draw = () => (queue.length === 0 ? drawEmpty() : pos >= queue.length ? drawEnd() : drawCard());

    function head(card) {
      const pct = Math.round((pos / queue.length) * 100);
      return `
        <div class="quiz-top"><span class="chip mono">${pos + 1} / ${queue.length}</span>
          <span class="bar rv-bar"><i style="width:${pct}%"></i></span></div>
        <div class="row" style="margin-bottom:10px"><span class="chip rv-tag" style="${colorVars(card.cid)}">${esc(card.tag)}</span><span class="chip">${esc(card.kind)}</span></div>`;
    }

    function drawCard() {
      const card = queue[pos];
      const answerBlock = `
        <div class="rv-answer">
          <span class="eyebrow">Respuesta</span>
          <p class="rv-back">${rich(card.back)}</p>
          ${card.extra ? `<p class="muted" style="margin:0">${rich(card.extra)}</p>` : ""}
          ${typed ? `<p class="rv-typed"><b>Tú escribiste:</b> ${esc(typed)}</p>` : ""}
        </div>`;
      box.innerHTML = `
        ${head(card)}
        <div class="card rv-card" style="${colorVars(card.cid)}">
          <p class="q-text">${rich(card.front)}</p>
          ${
            step === "ask"
              ? `<textarea class="rv-input" rows="2" placeholder="Escríbela o dila en voz alta antes de mirar (opcional)">${esc(typed)}</textarea>
                 <p class="eyebrow" style="margin:14px 0 8px">¿Qué seguridad tienes?</p>
                 <div class="rv-conf">${CONF.map(([k, l]) => `<button class="btn ${k === "sure" ? "primary" : ""}" data-conf="${k}">${l}</button>`).join("")}</div>`
              : answerBlock
          }
          ${
            step === "grade"
              ? `<p class="eyebrow" style="margin:16px 0 8px">¿Coincide con lo que habías pensado?</p>
                 <div class="rv-conf"><button class="btn rv-ok" data-grade="1">Acerté</button><button class="btn rv-bad" data-grade="0">Fallé</button></div>`
              : ""
          }
          ${step === "next" ? feedback() : ""}
        </div>
        ${step === "next" ? `<div class="row" style="margin-top:14px"><span class="spacer"></span><button class="btn primary" data-next>${pos === queue.length - 1 ? "Terminar" : "Siguiente →"}</button></div>` : ""}`;
      box.querySelector(".rv-input")?.addEventListener("input", (e) => (typed = e.target.value));
      box.querySelectorAll("[data-conf]").forEach((b) =>
        b.addEventListener("click", () => {
          conf = b.dataset.conf;
          if (conf === "blank") grade(card, false);
          else {
            step = "grade";
            draw();
            box.querySelector("[data-grade]")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        })
      );
      box.querySelectorAll("[data-grade]").forEach((b) => b.addEventListener("click", () => grade(card, b.dataset.grade === "1")));
      box.querySelector("[data-next]")?.addEventListener("click", () => {
        pos += 1;
        step = "ask";
        conf = null;
        typed = "";
        draw();
        window.scrollTo({ top: 0 });
      });
    }

    let lastResult = null;

    function feedback() {
      const { correct, next } = lastResult;
      const when = next.b === 0 ? "otra vez en esta sesión" : next.b === 1 ? "mañana" : `dentro de ${srs.INTERVALS[next.b]} días`;
      const hyper = !correct && conf === "sure"
        ? `<div class="verdict bad">Estabas seguro y has fallado. Es justo el error que mejor se corrige: léela despacio ahora.</div>`
        : "";
      const msg = correct
        ? `<div class="verdict ok">${conf === "sure" ? "Recuperada con seguridad." : "Bien, aunque con dudas."} Volverá ${when}.</div>`
        : `<div class="verdict bad">Vuelve ${when}. Recordarla a la segunda es lo que la fija.</div>`;
      return `${hyper}${msg}`;
    }

    function grade(card, correct) {
      const all = store.getSrs();
      let meta = srs.touchStreak(store.getSrsMeta());
      if (!all[card.id]) meta = srs.countNew(meta);
      const next = srs.schedule(all[card.id], { correct, confident: conf === "sure" });
      store.setSrs(card.id, next, meta);
      correct ? (ok += 1) : (bad += 1);
      if (!correct && !requeued.has(card.id)) {
        requeued.add(card.id);
        const at = Math.min(pos + 1 + REQUEUE_GAP, queue.length);
        queue = [...queue.slice(0, at), card, ...queue.slice(at)];
      }
      lastResult = { correct, next };
      step = "next";
      draw();
      box.querySelector("[data-next]")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    function drawEnd() {
      const meta = store.getSrsMeta();
      const st = srs.strength(allCards(data), store.getSrs());
      box.innerHTML = `
        <div class="card result" style="text-align:center">
          <span class="eyebrow">Repaso terminado</span>
          <h2 style="margin:8px 0">${ok} recuperadas · ${bad} por reforzar</h2>
          <p class="muted">Racha: <b class="mono">${meta.streak ?? 1}</b> ${meta.streak === 1 ? "día" : "días"} seguidos. Tienes <b class="mono">${st.solid}</b> de ${st.total} conceptos consolidados.</p>
          <p class="muted" style="font-size:.92rem">Lo que has fallado volverá mañana; lo que sabías con seguridad, dentro de unos días. Volver justo cuando empieza a olvidarse es lo que lo fija.</p>
          <div class="row" style="justify-content:center;margin-top:10px"><a class="btn primary" href="#/">Volver al inicio</a></div>
        </div>`;
      onDone?.();
    }

    function drawEmpty() {
      const st = srs.strength(allCards(data), store.getSrs());
      box.innerHTML = `
        <div class="card" style="text-align:center">
          <span class="eyebrow">Al día</span>
          <h2 style="margin:8px 0">Hoy no te toca nada más</h2>
          <p class="muted">Tienes <b class="mono">${st.solid}</b> de ${st.total} conceptos consolidados. Vuelve mañana: repasar antes de tiempo cunde menos que repasar cuando empiezas a olvidar.</p>
          <div class="row" style="justify-content:center"><a class="btn" href="#/simulacro">Hacer un simulacro</a></div>
        </div>`;
    }

    draw();
  };
  return { html, bind };
}
