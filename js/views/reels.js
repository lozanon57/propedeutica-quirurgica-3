// Reels: minicasos verticales que se deslizan hacia arriba. Cada uno se cuenta en escenas animadas
// y termina en una pregunta; la respuesta se guarda y, si se falla, entra en el repaso espaciado.
import { esc, rich, LETTERS } from "../util.js";
import * as store from "../store.js";
import { colorVars } from "../data.js";

const SEEN_AFTER_MS = 2500;
const seenKey = (sec) => `reel:${sec.dataset.cid}:${sec.dataset.i}`;

const KIND = { caso: "Caso", trampa: "Trampa de examen", mito: "Mito o verdad" };

function reelHtml(data, { cid, i }) {
  const cls = data.byId[cid];
  const f = data.feed[cid];
  const r = f.reels[i];
  const ans = store.get(cid, "reels")[i];
  const answered = ans != null;
  return `
  <section class="reel ${answered ? "answered" : ""}" style="${colorVars(cid)}" data-cid="${cid}" data-i="${i}">
    <div class="reel-bg"></div>
    <header class="reel-top"><span class="av" style="--s:34px"><span>${esc(f.emoji)}</span></span>
      <span><b>@${esc(cls.handle)}</b><small>${esc(KIND[r.tipo] ?? "Reel")} · Tema ${cls.n}</small></span></header>
    <div class="reel-stage">
      <h2 class="reel-gancho">${rich(r.gancho)}</h2>
      ${r.escenas.map((e, k) => `<p class="reel-esc" style="--d:${0.9 + k * 1.1}s">${rich(e)}</p>`).join("")}
      <div class="reel-q" style="--d:${0.9 + r.escenas.length * 1.1}s">
        <p class="reel-preg">${rich(r.pregunta)}</p>
        <div class="reel-opts">${r.opciones
          .map((o, k) => {
            const cls2 = answered ? (k === r.c ? "ok" : k === ans ? "bad" : "dim") : "";
            return `<button class="reel-opt ${cls2}" data-k="${k}" ${answered ? "disabled" : ""}><span class="mono">${LETTERS[k]}</span>${rich(o)}</button>`;
          })
          .join("")}</div>
        <div class="reel-why" ${answered ? "" : "hidden"}>
          <b>${answered && ans === r.c ? "Correcto." : "La respuesta es la " + LETTERS[r.c] + "."}</b> ${rich(r.explicacion)}
          <span class="reel-src">Clase: ${esc(cls.titulo)} · p. ${r.fuente.pagina}</span>
        </div>
      </div>
    </div>
    <a class="reel-profile" href="#/perfil/${cid}" data-close-link>Ver perfil</a>
  </section>`;
}

export function openReels(data, list, start = 0, onClose) {
  const el = document.createElement("div");
  el.className = "reel-view";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "Reels");
  el.innerHTML = `<button class="sv-x reel-x" data-close aria-label="Cerrar">×</button>
    <div class="reel-scroll">${list.map((it) => reelHtml(data, it)).join("")}</div>
    <p class="reel-hint">Desliza hacia arriba para el siguiente</p>`;
  document.body.append(el);
  document.body.classList.add("noscroll");
  const scroller = el.querySelector(".reel-scroll");

  const timers = new Map();
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        e.target.classList.toggle("play", e.isIntersecting);
        clearTimeout(timers.get(e.target));
        if (e.isIntersecting) timers.set(e.target, setTimeout(() => store.markSeen(seenKey(e.target)), SEEN_AFTER_MS));
      }),
    { root: scroller, threshold: 0.6 }
  );
  scroller.querySelectorAll(".reel").forEach((r) => io.observe(r));
  requestAnimationFrame(() => scroller.children[start]?.scrollIntoView({ block: "start" }));

  scroller.querySelectorAll(".reel").forEach((sec) => {
    const { cid } = sec.dataset;
    const i = Number(sec.dataset.i);
    const r = data.feed[cid].reels[i];
    sec.querySelectorAll(".reel-opt").forEach((b) =>
      b.addEventListener("click", () => {
        const k = Number(b.dataset.k);
        store.set(cid, "reels", i, k);
        store.markSeen(seenKey(sec));
        sec.classList.add("answered");
        sec.querySelectorAll(".reel-opt").forEach((o, j) => {
          o.disabled = true;
          o.classList.add(j === r.c ? "ok" : j === k ? "bad" : "dim");
        });
        const why = sec.querySelector(".reel-why");
        why.querySelector("b").textContent = k === r.c ? "Correcto." : `La respuesta es la ${LETTERS[r.c]}.`;
        why.hidden = false;
      })
    );
  });

  const onKey = (e) => e.key === "Escape" && close();
  document.addEventListener("keydown", onKey);
  window.addEventListener("hashchange", close);
  el.querySelector("[data-close]").addEventListener("click", close);
  el.querySelectorAll("[data-close-link]").forEach((a) => a.addEventListener("click", () => close()));

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    io.disconnect();
    timers.forEach((t) => clearTimeout(t));
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("hashchange", close);
    document.body.classList.remove("noscroll");
    el.remove();
    onClose?.();
  }
}
