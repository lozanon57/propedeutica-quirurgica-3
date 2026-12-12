// Red social de la asignatura: cada tema es una cuenta que publica historias, posts (carruseles) y reels.
// Aquí están el feed, el perfil y las piezas compartidas (avatar, post, miniatura de reel).
import { esc, rich, toast } from "../util.js";
import * as store from "../store.js";
import { colorVars } from "../data.js";
import { openStories, storiesRow, accountStories } from "./stories.js";
import { pieceKey } from "../schedule.js";

const SEEN_AFTER_MS = 1500;
import { openReels } from "./reels.js";

const PAGE = 10;
const TIPO = { concepto: "Concepto", lista: "Lista", comparacion: "Comparativa", sabias: "¿Sabías que…?", error: "Error típico", numero: "En cifras" };

/* ---------- piezas ---------- */

export const avatar = (cls, feed, size = 40, ring = false) =>
  `<span class="av ${ring ? "ring" : ""}" style="${colorVars(cls.id)};--s:${size}px" aria-hidden="true"><span>${esc(feed?.emoji ?? "🩺")}</span></span>`;

const handle = (cls) => `@${cls.handle}`;
const hashtags = (s) => rich(s).replace(/(^|\s)#([\p{L}\d_]+)/gu, '$1<span class="tag">#$2</span>');

function slideHtml(s) {
  const parts = [];
  if (s.titulo) parts.push(`<h4>${rich(s.titulo)}</h4>`);
  if (s.texto) parts.push(`<p>${rich(s.texto)}</p>`);
  if (s.items) parts.push(`<ul>${s.items.map((it) => `<li>${rich(it)}</li>`).join("")}</ul>`);
  if (s.tabla)
    parts.push(`<table><thead><tr>${s.tabla.cols.map((c) => `<th>${rich(c)}</th>`).join("")}</tr></thead>
      <tbody>${s.tabla.filas.map((r) => `<tr>${r.map((c) => `<td>${rich(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`);
  return parts.join("");
}

/** Etiqueta de estado para el feed diario: «Nuevo», «Visto» o «Para recordar». */
export function badgeHtml(key, review = false) {
  const seen = !!store.getSeen()[key];
  const label = review ? "Para recordar" : seen ? "Visto ✓" : "Nuevo";
  return `<span class="badge ${review ? "review" : seen ? "seen" : "new"}" data-badge>${label}</span>`;
}

export function postCard(cls, feed, i, badge = "") {
  const p = feed.posts[i];
  const liked = !!store.get(cls.id, "likes")[i];
  const saved = !!store.get(cls.id, "saved")[i];
  const n = p.slides.length + 1;
  return `
  <article class="post" style="${colorVars(cls.id)}" data-post="${cls.id}:${i}" data-seen-key="${pieceKey({ type: "post", cid: cls.id, i })}">
    <header class="post-head">
      <a href="#/perfil/${cls.id}" class="row" style="gap:10px;color:inherit">${avatar(cls, feed, 36, true)}
        <span class="post-who"><b>${handle(cls)}</b><small>Tema ${cls.n} · ${esc(TIPO[p.tipo] ?? "Post")}</small></span></a>
      <span class="spacer"></span>${badge}<span class="chip mono" title="Página de la clase">p. ${p.fuente.pagina}</span>
    </header>
    <div class="carousel" data-carousel>
      <section class="slide cover"><span class="eyebrow">${esc(TIPO[p.tipo] ?? "")}</span><h3>${rich(p.titulo)}</h3><span class="swipe">${n > 1 ? "Desliza →" : ""}</span></section>
      ${p.slides.map((s) => `<section class="slide">${slideHtml(s)}</section>`).join("")}
    </div>
    <div class="post-actions">
      <button class="icon-btn ${liked ? "on" : ""}" data-like aria-label="Me gusta" aria-pressed="${liked}">${liked ? "♥" : "♡"}</button>
      <span class="dots">${Array.from({ length: n }, (_, k) => `<i class="${k ? "" : "on"}"></i>`).join("")}</span>
      <span class="spacer"></span>
      <button class="icon-btn save ${saved ? "on" : ""}" data-save aria-pressed="${saved}">${saved ? "Guardado en repaso" : "Guardar en repaso"}</button>
    </div>
    <p class="post-cap"><a href="#/perfil/${cls.id}"><b>${handle(cls)}</b></a> ${hashtags(p.pie)}</p>
  </article>`;
}

export function reelTile(cls, feed, i, big = false, badge = "") {
  const r = feed.reels[i];
  const done = store.get(cls.id, "reels")[i];
  return `
  <button class="reel-tile ${big ? "big" : ""}" style="${colorVars(cls.id)}" data-reel="${cls.id}:${i}">
    <span class="reel-badge">▶ Reel</span>${badge ? `<span class="reel-state">${badge}</span>` : ""}
    ${big ? `<span class="row reel-who">${avatar(cls, feed, 26)}<b>${handle(cls)}</b></span>` : ""}
    <span class="reel-hook">${rich(r.gancho)}</span>
    ${done != null ? `<span class="reel-done ${done === r.c ? "ok" : "bad"}">${done === r.c ? "Acertado" : "Fallado"}</span>` : ""}
  </button>`;
}

/** Eventos comunes de posts y reels dentro de un contenedor. */
export function bindSocial(root, data, reelList, rerender) {
  root.querySelectorAll("[data-carousel]").forEach((car) => {
    const dots = car.parentElement.querySelectorAll(".dots i");
    car.addEventListener("scroll", () => {
      const k = Math.round(car.scrollLeft / car.clientWidth);
      dots.forEach((d, j) => d.classList.toggle("on", j === k));
    }, { passive: true });
  });
  root.querySelectorAll("[data-post]").forEach((el) => {
    const [cid, i] = el.dataset.post.split(":");
    el.querySelector("[data-like]").addEventListener("click", (e) => {
      const on = !store.get(cid, "likes")[i];
      store.set(cid, "likes", i, on || undefined);
      e.currentTarget.classList.toggle("on", on);
      e.currentTarget.textContent = on ? "♥" : "♡";
    });
    el.querySelector("[data-save]").addEventListener("click", (e) => {
      const on = !store.get(cid, "saved")[i];
      store.set(cid, "saved", i, on || undefined);
      e.currentTarget.classList.toggle("on", on);
      e.currentTarget.textContent = on ? "Guardado en repaso" : "Guardar en repaso";
      if (on) toast("Entrará en tu repaso espaciado");
    });
  });
  root.querySelectorAll("[data-reel]").forEach((b) =>
    b.addEventListener("click", () => {
      const start = reelList.findIndex((r) => `${r.cid}:${r.i}` === b.dataset.reel);
      openReels(data, reelList, Math.max(0, start), rerender);
    })
  );
}

/** Marca como vistos los posts que pasan un rato en pantalla. Devuelve la función que lo detiene. */
export function observeSeen(root) {
  const timers = new Map();
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        clearTimeout(timers.get(e.target));
        if (!e.isIntersecting) return;
        timers.set(
          e.target,
          setTimeout(() => {
            if (!store.markSeen(e.target.dataset.seenKey)) return;
            const b = e.target.querySelector("[data-badge]");
            if (b && !b.classList.contains("review")) {
              b.className = "badge seen";
              b.textContent = "Visto ✓";
            }
            e.target.dispatchEvent(new CustomEvent("seen", { bubbles: true }));
          }, SEEN_AFTER_MS)
        );
      }),
    { threshold: 0.6 }
  );
  const watch = (scope) => scope.querySelectorAll("[data-seen-key]").forEach((el) => io.observe(el));
  watch(root);
  return {
    watch,
    stop: () => {
      io.disconnect();
      timers.forEach((t) => clearTimeout(t));
    },
  };
}

/* ---------- orden del feed ---------- */

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

const dayNumber = () => Math.floor(Date.now() / 86400000);

function shuffleSeeded(arr, rnd) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Mezcla posts y reels de todas las cuentas, una pieza de cada cuenta por vuelta; cambia cada día. */
export function feedItems(data, filter = "all") {
  const rnd = seeded(dayNumber());
  const accounts = shuffleSeeded(data.classes.filter((c) => data.feed[c.id] && (filter === "all" || c.bloque === filter)), rnd);
  const queues = accounts.map((c) => {
    const f = data.feed[c.id];
    const posts = f.posts.map((_, i) => ({ type: "post", cid: c.id, i }));
    const reels = f.reels.map((_, i) => ({ type: "reel", cid: c.id, i }));
    const mixed = [];
    while (posts.length || reels.length) {
      if (posts.length) mixed.push(posts.shift());
      if (posts.length) mixed.push(posts.shift());
      if (reels.length) mixed.push(reels.shift());
    }
    return mixed;
  });
  const out = [];
  for (let round = 0; queues.some((q) => q[round]); round++) queues.forEach((q) => q[round] && out.push(q[round]));
  return out;
}

export const allReels = (data, cids) =>
  cids.flatMap((cid) => (data.feed[cid]?.reels ?? []).map((_, i) => ({ cid, i })));

/* ---------- feed ---------- */

export const allStories = (data) => [...data.classes].sort((a, b) => a.n - b.n).flatMap((c) => accountStories(data, c.id));

export function renderExplore(data, filter = "all") {
  const items = feedItems(data, filter);
  const reelList = items.filter((it) => it.type === "reel");
  const chip = (k, label) => `<a class="chip ${k === filter ? "on" : ""}" href="#/explorar/${k}">${esc(label)}</a>`;
  const stories = allStories(data).filter((s) => filter === "all" || data.byId[s.cid].bloque === filter);
  const html = `
    <div class="feed-top">
      <a class="back" href="#/feed">← Feed de hoy</a>
      <h1 style="margin:4px 0 4px">Explorar el temario</h1>
      <p class="muted" style="margin:0">Todo lo publicado por las 37 cuentas, sin esperar a su día. Cada pieza cita la página de la clase.</p>
    </div>
    ${storiesRow(data, stories)}
    <nav class="chips-row" aria-label="Filtrar por bloque">${chip("all", "Todo")}${Object.entries(data.bloques).map(([k, v]) => chip(k, v)).join("")}</nav>
    <div class="feed" data-feed></div>
    <div data-more class="feed-more muted">Cargando…</div>`;

  const bind = (root) => {
    const list = root.querySelector("[data-feed]");
    const more = root.querySelector("[data-more]");
    let shown = 0;
    const rerender = () => {
      list.innerHTML = "";
      const n = shown;
      shown = 0;
      page(n);
    };
    function page(count = PAGE) {
      const slice = items.slice(shown, shown + count);
      const html = slice
        .map((it) => {
          const cls = data.byId[it.cid];
          const f = data.feed[it.cid];
          return it.type === "post" ? postCard(cls, f, it.i) : reelTile(cls, f, it.i, true);
        })
        .join("");
      const tmp = document.createElement("div");
      tmp.innerHTML = html;
      bindSocial(tmp, data, reelList, rerender);
      list.append(...tmp.children);
      shown += slice.length;
      more.textContent = shown >= items.length ? "Has llegado al final." : "Cargando…";
    }
    page();
    bindStories(root, data, stories);
    const seen = observeSeen(list);
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting) && shown < items.length) {
        page();
        seen.watch(list);
      }
    }, { rootMargin: "600px" });
    io.observe(more);
    return () => {
      io.disconnect();
      seen.stop();
    };
  };
  return { html, bind };
}

export function bindStories(root, data, refs, onClose) {
  root.querySelectorAll("[data-story]").forEach((b) =>
    b.addEventListener("click", () =>
      openStories(data, refs, b.dataset.story, () => {
        root.querySelectorAll(".story[data-story]").forEach((x) => {
          const mine = refs.filter((r) => r.cid === x.dataset.story);
          x.classList.toggle("seen", mine.every((r) => store.getSeen()[pieceKey({ type: "story", ...r })]));
        });
        onClose?.();
      })
    )
  );
}

/* ---------- perfil ---------- */

export function renderProfile(data, cid, tab = "posts") {
  const cls = data.byId[cid];
  const feed = data.feed[cid];
  if (!cls) return null;
  const nQ = cls.test.length + cls.cortas.length + cls.largas.length;
  const study = cls.lite ? `#/clase/${cid}/test` : `#/clase/${cid}/caso`;
  const reelList = allReels(data, [cid]);
  const grid = !feed
    ? `<p class="muted">Este tema aún no ha publicado nada.</p>`
    : tab === "reels"
      ? `<div class="reel-grid">${feed.reels.map((_, i) => reelTile(cls, feed, i)).join("")}</div>`
      : `<div class="post-list">${feed.posts.map((_, i) => postCard(cls, feed, i)).join("")}</div>`;
  const html = `
    <div style="${colorVars(cid)}">
      <a class="back" href="#/feed">← Feed</a>
      <header class="profile">
        <button class="profile-av" data-story="${cid}" aria-label="Ver historias">${avatar(cls, feed, 84, true)}</button>
        <div class="profile-stats">
          <div><b class="mono">${feed?.posts.length ?? 0}</b><span>posts</span></div>
          <div><b class="mono">${feed?.reels.length ?? 0}</b><span>reels</span></div>
          <div><b class="mono">${nQ}</b><span>preguntas</span></div>
        </div>
      </header>
      <h1 class="profile-name">${handle(cls)}</h1>
      <p class="profile-title"><b>Tema ${cls.n} · ${esc(cls.titulo)}</b><br><span class="muted">${esc(data.bloques[cls.bloque] ?? "")}</span></p>
      ${feed ? `<p class="profile-bio">${rich(feed.bio)}</p>` : ""}
      <div class="row" style="margin:12px 0 18px">
        <a class="btn primary" href="${study}">${cls.lite ? "Hacer el test" : "Estudiar la clase"}</a>
        ${feed ? `<button class="btn" data-story="${cid}">Historias</button>` : ""}
      </div>
      <nav class="seg" aria-label="Contenido del perfil"><div class="seg-inner">
        <a href="#/perfil/${cid}/posts" class="${tab !== "reels" ? "active" : ""}">Posts</a>
        <a href="#/perfil/${cid}/reels" class="${tab === "reels" ? "active" : ""}">Reels</a>
      </div></nav>
      <div data-grid>${grid}</div>
    </div>`;
  const bind = (root) => {
    const rerender = () => {
      root.querySelector("[data-grid]").innerHTML = feed.reels.map((_, i) => reelTile(cls, feed, i)).join("");
      bindSocial(root.querySelector("[data-grid]"), data, reelList, rerender);
    };
    bindSocial(root, data, reelList, tab === "reels" ? rerender : () => {});
    bindStories(root, data, accountStories(data, cid));
    const seen = observeSeen(root);
    return () => seen.stop();
  };
  return { html, bind };
}
