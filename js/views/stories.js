// Historias: fila de avatares y visor a pantalla completa con avance automático.
// Tocar a la derecha avanza, a la izquierda retrocede, mantener pulsado pausa.
import { esc, rich } from "../util.js";
import * as store from "../store.js";
import { colorVars } from "../data.js";

const STORY_MS = 7000;

const seen = (cid) => !!store.get(cid, "seen").all;

/** Cuentas con historias: primero las no vistas, en orden de temario. */
function storyOrder(data) {
  const withStories = data.classes.filter((c) => data.feed[c.id]?.historias?.length);
  return [...withStories.filter((c) => !seen(c.id)), ...withStories.filter((c) => seen(c.id))];
}

export function storiesRow(data) {
  const list = storyOrder(data);
  if (!list.length) return "";
  return `
    <div class="stories" role="list" aria-label="Historias">
      ${list
        .map(
          (c) => `<button role="listitem" class="story ${seen(c.id) ? "seen" : ""}" data-story="${c.id}" style="${colorVars(c.id)}">
            <span class="av ring" style="--s:62px"><span>${esc(data.feed[c.id].emoji)}</span></span>
            <small>${esc(c.handle)}</small></button>`
        )
        .join("")}
    </div>`;
}

export function openStories(data, startCid, onClose) {
  const order = storyOrder(data).map((c) => c.id);
  let ai = Math.max(0, order.indexOf(startCid));
  let si = 0;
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
    const cid = order[ai];
    const cls = data.byId[cid];
    const f = data.feed[cid];
    const h = f.historias[si];
    el.style.cssText = colorVars(cid);
    el.innerHTML = `
      <div class="sv-bars">${f.historias.map((_, k) => `<span><i style="width:${k < si ? 100 : 0}%"></i></span>`).join("")}</div>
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
    const f = data.feed[order[ai]];
    if (si < f.historias.length - 1) si += 1;
    else {
      store.set(order[ai], "seen", "all", true);
      if (ai >= order.length - 1) return close();
      ai += 1;
      si = 0;
    }
    draw();
  }

  function prev() {
    if (si > 0) si -= 1;
    else if (ai > 0) {
      ai -= 1;
      si = 0;
    }
    draw();
  }

  function tick(now) {
    if (!paused) elapsed += now - last;
    last = now;
    const bar = el.querySelectorAll(".sv-bars i")[si];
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
