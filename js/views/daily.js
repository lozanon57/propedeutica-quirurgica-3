// Feed diario: el temario repartido en 30 entregas. Cada día se abre una; las siguientes están cerradas
// hasta su fecha. Se recuerda qué historias, posts y reels ha visto el alumno y qué días dejó a medias.
import { esc } from "../util.js";
import * as store from "../store.js";
import { colorVars } from "../data.js";
import * as plan from "../schedule.js";
import { avatar, postCard, reelTile, bindSocial, bindStories, observeSeen, badgeHtml } from "./social.js";
import { storiesRow } from "./stories.js";

let memo = null;

/** Plan de 30 días (se calcula una vez por carga de datos). */
export function getPlan(data) {
  if (memo?.data !== data) memo = { data, plan: plan.buildPlan(plan.allPieces(data.classes, data.feed)) };
  return memo.plan;
}

/** Resumen para la tarjeta de inicio. */
export function dailyStatus(data) {
  const p = getPlan(data);
  const today = plan.currentDay(store.getPlanStart());
  const seen = store.getSeen();
  return { today, started: store.getPlanStart() != null, ...plan.dayStatus(p[today - 1], seen), pending: plan.pendingDays(p, today, seen) };
}

function calendar(p, today, current, seen) {
  return `<nav class="cal" aria-label="Los 30 días del feed">${p
    .map((e) => {
      const st = plan.dayStatus(e, seen);
      const locked = e.day > today;
      const cls = [
        locked ? "locked" : st.complete ? "done" : e.day < today ? "pending" : st.seen ? "partial" : "",
        e.day === today ? "today" : "",
        e.day === current ? "current" : "",
      ].join(" ");
      const label = `Día ${e.day}${locked ? ", se abre más adelante" : st.complete ? ", visto" : `, ${st.seen} de ${st.total} vistos`}`;
      return locked
        ? `<span class="cal-day ${cls}" aria-label="${label}"><b>${e.day}</b><i>🔒</i></span>`
        : `<a class="cal-day ${cls}" href="#/feed/dia/${e.day}" aria-label="${label}"><b>${e.day}</b><i>${st.complete ? "✓" : `${st.seen}/${st.total}`}</i></a>`;
    })
    .join("")}</nav>`;
}

function itemHtml(data, it, review) {
  const cls = data.byId[it.cid];
  const f = data.feed[it.cid];
  const badge = badgeHtml(plan.pieceKey(it), review);
  return it.type === "post" ? postCard(cls, f, it.i, badge) : reelTile(cls, f, it.i, true, badge);
}

export function renderDaily(data, dayParam, refresh) {
  const p = getPlan(data);
  const start = store.ensurePlanStart(plan.localDay());
  const today = plan.currentDay(start);
  const day = Math.min(plan.PLAN_DAYS, Math.max(1, Number(dayParam) || today));
  const seen = store.getSeen();
  const entry = p[day - 1];

  if (day > today) {
    return {
      html: `${calendar(p, today, day, seen)}
        <div class="card" style="text-align:center;margin-top:16px"><span class="eyebrow">Día ${day}</span>
          <h2 style="margin:8px 0">Se abre dentro de ${day - today} ${day - today === 1 ? "día" : "días"}</h2>
          <p class="muted">Un día cada vez: así cada tema tiene tiempo de asentarse antes del siguiente.</p>
          <a class="btn primary" href="#/feed">Ir al día ${today}</a></div>`,
    };
  }

  const st = plan.dayStatus(entry, seen);
  const pending = plan.pendingDays(p, today, seen);
  const stories = entry.items.filter((x) => x.type === "story");
  const main = entry.items.filter((x) => x.type !== "story");
  const reelList = [...main, ...entry.review].filter((x) => x.type === "reel");
  const topics = entry.topics.map((cid) => data.byId[cid]);
  const html = `
    <div class="feed-top">
      <span class="eyebrow">Feed · día ${day} de ${plan.PLAN_DAYS}${day === today ? " · hoy" : ""}</span>
      <h1 style="margin:4px 0 8px">${day === today ? "Tu entrega de hoy" : `Entrega del día ${day}`}</h1>
      <div class="day-topics">${topics
        .map((c) => `<a href="#/perfil/${c.id}" class="day-topic" style="${colorVars(c.id)}">${avatar(c, data.feed[c.id], 26)}<span>Tema ${c.n} · ${esc(c.titulo)}</span></a>`)
        .join("")}</div>
      <div class="meta day-progress"><span class="bar"><i data-day-bar style="width:${(st.seen / st.total) * 100}%"></i></span>
        <span class="mono" data-day-count>${st.seen}/${st.total} vistos</span></div>
    </div>
    ${calendar(p, today, day, seen)}
    ${
      day === today && pending.length
        ? `<div class="card pending-note"><b>${pending.length === 1 ? "Tienes un día a medias" : `Tienes ${pending.length} días a medias`}:</b>
            ${pending.map((d) => `<a href="#/feed/dia/${d}">día ${d}</a>`).join(", ")}. Lo que no hayas visto sigue ahí.</div>`
        : ""
    }
    ${storiesRow(data, stories)}
    <div class="feed" data-feed>${main.map((it) => itemHtml(data, it, false)).join("")}</div>
    ${
      entry.review.length
        ? `<h2 class="review-head">Para recordar</h2><p class="muted" style="margin-top:-6px">Piezas de hace ${plan.REVIEW_GAPS.filter((g) => day - g >= 1).join(", ")} días: volver a verlas justo ahora es lo que las fija.</p>
           <div class="feed">${entry.review.map((it) => itemHtml(data, it, true)).join("")}</div>`
        : ""
    }
    <div class="card day-end" data-day-end>${endMessage(st, day, today)}</div>
    <p class="feed-more"><a href="#/explorar/all">Explorar todo el temario sin esperar →</a></p>`;

  const bind = (root) => {
    bindSocial(root, data, reelList, refresh);
    bindStories(root, data, stories, refresh);
    const update = () => {
      const now = plan.dayStatus(entry, store.getSeen());
      root.querySelector("[data-day-bar]").style.width = `${(now.seen / now.total) * 100}%`;
      root.querySelector("[data-day-count]").textContent = `${now.seen}/${now.total} vistos`;
      root.querySelector("[data-day-end]").innerHTML = endMessage(now, day, today);
    };
    root.addEventListener("seen", update);
    const seenObs = observeSeen(root);
    const cal = root.querySelector(".cal");
    const cur = cal?.querySelector(".cal-day.current");
    if (cur) cal.scrollLeft = cur.offsetLeft - cal.clientWidth / 2 + cur.clientWidth / 2;
    return () => seenObs.stop();
  };
  return { html, bind };
}

function endMessage(st, day, today) {
  if (!st.complete) return `<span class="eyebrow">Te quedan ${st.total - st.seen}</span><p style="margin:6px 0 0">Las historias cuentan al verlas, los posts al pasar un momento por ellos y los reels al verlos o responderlos.</p>`;
  if (day === plan.PLAN_DAYS) return `<span class="eyebrow">Día ${day} completado</span><h3 style="margin:6px 0 0">Has recorrido el temario entero.</h3><p class="muted" style="margin:6px 0 0">Ahora toca el simulacro y el repaso diario.</p>`;
  return `<span class="eyebrow">Día ${day} completado</span><h3 style="margin:6px 0 0">${day === today ? `Mañana se abre el día ${day + 1}.` : "Entrega al día."}</h3><p class="muted" style="margin:6px 0 0">Mientras tanto, tu repaso espaciado: <a href="#/repaso">ir al repaso</a>.</p>`;
}
