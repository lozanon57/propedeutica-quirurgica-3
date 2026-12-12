// Historias: fila de avatares y visor a pantalla completa con avance automático.
// Tocar a la derecha avanza, a la izquierda retrocede, mantener pulsado pausa.
// Trabaja sobre una lista de historias ({cid, i}); cada historia mostrada queda marcada como vista.
import { esc, rich } from "../util.js";
import * as store from "../store.js";
import { colorVars } from "../data.js";
import { pieceKey } from "../schedule.js";

const STORY_MS = 7000;

const keyOf = (s) => pieceKey({ type: "story", ...s });

/** Todas las historias de una cuenta, en orden. */
export const accountStories = (data, cid) => (data.feed[cid]?.historias ?? []).map((_, i) => ({ cid, i }));

/** Agrupa una lista de historias por cuenta, conservando el orden de aparición. */
function groups(refs) {
  return refs.reduce((out, r) => {
    const g = out.at(-1);
    return g && g.cid === r.cid ? [...out.slice(0, -1), { ...g, items: [...g.items, r] }] : [...out, { cid: r.cid, items: [r] }];
  }, []);
}

const allSeen = (items) => items.every((s) => store.getSeen()[keyOf(s)]);

export function storiesRow(data, refs) {
  const gs = groups(refs);
  if (!gs.length) return "";
  return `
    <div class="stories" role="list" aria-label="Historias">
      ${gs
        .map((g) => {
          const c = data.byId[g.cid];
          return `<button role="listitem" class="story ${allSeen(g.items) ? "seen" : ""}" data-story="${g.cid}" style="${colorVars(g.cid)}">
            <span class="av ring" style="--s:62px"><span>${esc(data.feed[g.cid].emoji)}</span></span>
            <small>${esc(c.handle)}</small></button>`;
        })
        .join("")}
    </div>`;
}

/** Abre el visor en la primera historia no vista de la cuenta indicada (o en su primera historia). */
export function openStories(data, refs, startCid, onClose) {
  const first = refs.findIndex((r) => r.cid === startCid);
  const unseen = refs.findIndex((r) => r.cid === startCid && !store.getSeen()[keyOf(r)]);
  let pos = Math.max(0, unseen >= 0 ? unseen : first);
  let barAt = 0;
  let elapsed = 0;
  let last = performance.now();
  let paused = false;
  let raf = 0;

  const el = document.createElement("div");
  el.className = "story-view";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "Historias");
  document.body.append(el);
  document.body.classList.add("noscroll");

  function draw() {
    const { cid, i } = refs[pos];
    const cls = data.byId[cid];
    const f = data.feed[cid];
    const h = f.historias[i];
    const mine = refs.filter((r) => r.cid === cid);
    barAt = mine.findIndex((r) => r.i === i);
    store.markSeen(keyOf(refs[pos]));
    el.style.cssText = colorVars(cid);
    el.innerHTML = `
      <div class="sv-bars">${mine.map((_, k) => `<span><i style="width:${k < barAt ? 100 : 0}%"></i></span>`).join("")}</div>
      <header class="sv-head">
        <a href="#/perfil/${cid}" class="row" style="gap:8px;color:#fff" data-close-link>
          <span class="av" style="--s:32px"><span>${esc(f.emoji)}</span></span><b>@${esc(cls.handle)}</b></a>
        <span class="spacer"></span><button class="sv-x" data-close aria-label="Cerrar">×</button>
      </header>
      <div class="sv-body" aria-live="polite">
        ${h.dato ? `<div class="sv-dato">${esc(h.dato)}</div>` : ""}
        <h2>${rich(h.titulo)}</h2>
        <p>${rich(h.texto)}</p>
        <span class="sv-src">Tema ${cls.n} · ${esc(cls.titulo)} · p. ${h.fuente.pagina}</span>
      </div>
      <div class="sv-tap prev" data-prev></div><div class="sv-tap next" data-next></div>`;
    el.querySelector("[data-close]").addEventListener("click", close);
    el.querySelector("[data-close-link]").addEventListener("click", () => close());
    el.querySelector("[data-prev]").addEventListener("click", prev);
    el.querySelector("[data-next]").addEventListener("click", next);
    elapsed = 0;
  }

  function next() {
    if (pos >= refs.length - 1) return close();
    pos += 1;
    draw();
  }

  function prev() {
    if (pos > 0) pos -= 1;
    draw();
  }

  function tick(now) {
    if (!paused) elapsed += now - last;
    last = now;
    const bar = el.querySelectorAll(".sv-bars i")[barAt];
    if (bar) bar.style.width = `${Math.min(100, (elapsed / STORY_MS) * 100)}%`;
    if (elapsed >= STORY_MS) next();
    raf = requestAnimationFrame(tick);
  }

  const onKey = (e) => {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowRight") next();
    else if (e.key === "ArrowLeft") prev();
  };
  const hold = (v) => () => (paused = v);
  el.addEventListener("pointerdown", hold(true));
  el.addEventListener("pointerup", hold(false));
  el.addEventListener("pointercancel", hold(false));
  document.addEventListener("keydown", onKey);
  window.addEventListener("hashchange", close);

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("hashchange", close);
    document.body.classList.remove("noscroll");
    el.remove();
    onClose?.();
  }

  draw();
  raf = requestAnimationFrame(tick);
}
