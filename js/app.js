// Enrutado por hash y vistas generales (inicio, audioguías, simulacro, progreso).
import { loadAll, colorVars, colorOf } from "./data.js";
import { esc, ring, fmtTime, shuffle } from "./util.js";
import * as store from "./store.js";
import { renderCase, renderContent, renderAudio } from "./views/lesson.js";
import { renderTest, renderShort, renderLong } from "./views/quiz.js";
import { renderReview, todayStatus, allCards } from "./views/review.js";
import { strength } from "./srs.js";
import { renderExplore, renderProfile, bindStories } from "./views/social.js";
import { storiesRow } from "./views/stories.js";
import { renderDaily, dailyStatus, getPlan } from "./views/daily.js";

const view = document.getElementById("view");
const SIM_SIZE = 20;

const TABS = [
  ["caso", "Caso"],
  ["clase", "Clase"],
  ["audio", "Audioguía"],
  ["test", "Test"],
  ["cortas", "Cortas"],
  ["desarrollo", "Desarrollo"],
];

const TABS_LITE = [
  ["test", "Test"],
  ["cortas", "Cortas"],
  ["desarrollo", "Desarrollo"],
];

let cleanup = null;

function mount({ html, bind }, navKey) {
  cleanup?.();
  cleanup = null;
  view.innerHTML = html;
  view.classList.remove("view-enter");
  void view.offsetWidth;
  view.classList.add("view-enter");
  const dispose = bind?.(view);
  if (typeof dispose === "function") cleanup = dispose;
  document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === navKey));
}

/* ---------------- Inicio ---------------- */

function home(data) {
  const sums = data.full.map((c) => store.summary(c, data.audio[c.id]));
  const totalMin = Math.round(Object.values(data.audio).flat().reduce((a, t) => a + t.seg, 0) / 60);
  const nQ = data.classes.reduce((a, c) => a + c.test.length + c.cortas.length + c.largas.length, 0);
  const nPosts = Object.values(data.feed).reduce((a, f) => a + f.posts.length + f.reels.length, 0);
  const today = todayStatus(data);
  const pending = today.cards.length;
  const meta = store.getSrsMeta();
  const mem = strength(allCards(data), store.getSrs());
  const daily = dailyStatus(data);
  const todayStories = getPlan(data)[daily.today - 1].items.filter((x) => x.type === "story");
  const byBlock = Object.entries(data.bloques).map(([k, name]) => [name, data.classes.filter((c) => c.bloque === k)]);
  return {
    html: `
      <section class="hero">
        <span class="eyebrow">Fisiopatología y Propedéutica Quirúrgica · UCM</span>
        <h1>37 temas.<br><span>Un método.</span></h1>
        <p class="lead">Cada tema es una cuenta que publica historias, posts y reels a partir de su clase. Lo que ves en el feed lo practicas en el test y lo fijas en el repaso diario.</p>
        <div class="hero-stats">
          <div class="stat"><b>${nQ}</b><span>preguntas</span></div>
          <div class="stat"><b>${nPosts}</b><span>posts y reels</span></div>
          <div class="stat"><b>${totalMin}′</b><span>de audioguía</span></div>
        </div>
      </section>
      ${storiesRow(data, todayStories)}
      <a class="card today-card feed-day" href="#/feed">
        <div class="row">
          <div><span class="eyebrow">Feed · día ${daily.today} de 30</span>
            <h3 style="margin:4px 0 0">${!daily.started ? "Empieza tu plan de 30 días" : daily.complete ? "Entrega de hoy vista" : `${daily.total - daily.seen} piezas nuevas hoy`}</h3></div>
          <span class="spacer"></span>
          ${daily.pending.length ? `<span class="chip warn mono">${daily.pending.length} pendiente${daily.pending.length > 1 ? "s" : ""}</span>` : ""}
        </div>
        <p class="muted" style="margin:8px 0 10px">Cada día se abre una entrega con historias, posts y reels del siguiente tramo del temario, más lo que toca recordar.</p>
        <div class="meta"><span class="bar"><i style="width:${(daily.seen / daily.total) * 100}%"></i></span><span class="mono" style="font-size:.85rem">${daily.seen}/${daily.total} vistos</span></div>
      </a>
      <a class="card today-card" href="#/repaso">
        <div class="row">
          <div><span class="eyebrow">Repaso de hoy</span>
            <h3 style="margin:4px 0 0">${pending ? `${pending} tarjetas te esperan` : "Al día: vuelve mañana"}</h3></div>
          <span class="spacer"></span>
          <span class="chip lime mono">${meta.streak ?? 0} 🔥</span>
        </div>
        <p class="muted" style="margin:8px 0 10px">Recuperar de memoria, mezclando temas, justo cuando empiezas a olvidar. Cinco minutos al día.</p>
        <div class="meta"><span class="bar"><i style="width:${mem.pct}%"></i></span><span class="mono" style="font-size:.85rem">${mem.solid}/${mem.total} consolidados</span></div>
      </a>
      <h2 style="margin:26px 0 10px">Clases completas</h2>
      <p class="muted" style="margin-top:-4px">Con caso clínico, clase por bloques y audioguía.</p>
      <section class="bento">
        ${data.full
          .map(
            (c, i) => `
          <a class="class-card" href="#/clase/${c.id}/caso" style="${colorVars(c.id)}">
            <span class="num">${esc(c.tema)}</span>
            <h3>${esc(c.titulo)}</h3>
            <p>${esc(c.subtitulo)}</p>
            <div class="meta"><span class="bar"><i style="width:${sums[i].pct}%"></i></span><span class="mono" style="font-size:.85rem">${sums[i].pct}%</span></div>
          </a>`
          )
          .join("")}
      </section>
      <h2 style="margin:26px 0 10px">Todo el temario</h2>
      ${byBlock
        .map(
          ([name, list]) => `
        <section class="card temario-block">
          <span class="eyebrow">${esc(name)}</span>
          <ul class="temario">${list
            .map((c) => {
              const f = data.feed[c.id];
              const pct = store.summary(c, data.audio[c.id]).pct;
              return `<li><a href="#/perfil/${c.id}" style="${colorVars(c.id)}">
                <span class="av" style="--s:38px"><span>${esc(f?.emoji ?? "🩺")}</span></span>
                <span class="t-name"><b>${c.n}. ${esc(c.titulo)}</b><small>@${esc(c.handle)}${c.lite ? "" : " · clase completa"}</small></span>
                <span class="mono t-pct">${pct}%</span></a></li>`;
            })
            .join("")}</ul>
        </section>`
        )
        .join("")}
      <section class="card" style="margin-top:16px">
        <span class="eyebrow">Cómo estudiar</span>
        <ol class="discussion" style="margin-top:12px;--c:var(--accent)">
          <li><span><b>Feed de 30 días.</b> Una entrega diaria con historias, posts y reels; la app recuerda lo que ya has visto y lo que dejaste a medias.</span></li>
          <li><span><b>Clase.</b> En los cuatro temas completos, caso, bloques y audioguía.</span></li>
          <li><span><b>Test, cortas y desarrollo.</b> Con el formato y la penalización del examen.</span></li>
          <li><span><b>Repaso espaciado.</b> Lo que fallas en test y reels, y los posts que guardas, vuelven justo cuando empiezas a olvidarlos.</span></li>
        </ol>
      </section>
      <p class="footer-note">Pablo Lozano Lominchar · Cirugía General, Hospital General Universitario Gregorio Marañón<br>Tu progreso se guarda solo en este dispositivo.</p>`,
    bind: (root) => bindStories(root, data, todayStories, () => route()),
  };
}

/* ---------------- Clase ---------------- */

function classPage(data, cid, tab) {
  const cls = data.byId[cid];
  if (!cls) return notFound();
  const tracks = data.audio[cid] ?? [];
  const tabs = cls.lite ? TABS_LITE : TABS;
  if (cls.lite && !TABS_LITE.some(([k]) => k === tab)) tab = "test";
  const body =
    {
      caso: () => renderCase(cls),
      clase: () => renderContent(cls),
      audio: () => renderAudio(cls, tracks),
      test: () => renderTest(cls.test.map((q, i) => ({ cid, i, q })), { color: `var(--c-${cid})` }),
      cortas: () => renderShort(cls),
      desarrollo: () => renderLong(cls),
    }[tab] ?? (() => renderCase(cls));
  const inner = body();
  return {
    html: `
      <div style="${colorVars(cid)}">
        <div class="row" style="margin-bottom:10px"><a class="back" style="margin:0" href="#/">← Inicio</a><span class="spacer"></span><a class="chip" href="#/perfil/${cid}">Perfil @${esc(cls.handle)}</a></div>
        <header class="class-head ${tab === "caso" || (cls.lite && tab === "test") ? "" : "compact"}">
          <span class="eyebrow">${esc(cls.tema)}${cls.minutos ? ` · ${cls.minutos} min` : ""}</span>
          <h1>${esc(cls.titulo)}</h1>
          <p class="sub">${esc(cls.subtitulo)}</p>
          <div class="row">${cls.bloquesTemario.map((b) => `<span class="chip">${esc(b)}</span>`).join("")}</div>
        </header>
        <nav class="seg" aria-label="Secciones de la clase"><div class="seg-inner">
          ${tabs.map(([k, label]) => `<a href="#/clase/${cid}/${k}" class="${k === tab ? "active" : ""}">${label}</a>`).join("")}
        </div></nav>
        ${inner.html}
      </div>`,
    bind: inner.bind,
  };
}

/* ---------------- Audioguías (índice) ---------------- */

function audioIndex(data) {
  return {
    html: `
      <span class="eyebrow">Audioguías</span>
      <h1 style="margin-top:6px">Escucha las clases</h1>
      <p class="muted">Cada clase narrada diapositiva a diapositiva a partir de las notas del profesor. Sigue sonando con la pantalla bloqueada y al cambiar de sección.</p>
      <div class="bento" style="margin-top:16px">
        ${data.full
          .map((c) => {
            const t = data.audio[c.id] ?? [];
            const heard = Object.keys(store.get(c.id, "audio")).length;
            return `<a class="class-card" style="${colorVars(c.id)};min-height:180px" href="#/clase/${c.id}/audio">
              <span class="num">${esc(c.tema)}</span><h3>${esc(c.titulo)}</h3>
              <p class="mono">${t.length} pistas · ${fmtTime(t.reduce((a, x) => a + x.seg, 0))}</p>
              <div class="meta"><span class="bar"><i style="width:${(heard / Math.max(1, t.length)) * 100}%"></i></span><span class="mono" style="font-size:.85rem">${heard}/${t.length}</span></div>
            </a>`;
          })
          .join("")}
      </div>`,
  };
}

/* ---------------- Simulacro ---------------- */

function simulacro(data) {
  const pool = data.classes.flatMap((c) => c.test.map((q, i) => ({ cid: c.id, i, q, tag: `${c.tema} · ${c.titulo}` })));
  const items = shuffle(pool).slice(0, SIM_SIZE);
  const quiz = renderTest(items, { persist: false, onRestart: () => route() });
  return {
    html: `
      <span class="eyebrow">Simulacro de examen</span>
      <h1 style="margin-top:6px">${SIM_SIZE} preguntas al azar</h1>
      <p class="muted">Mezcla los 37 temas. Cada vez que entras sale una selección distinta; no cuenta para el progreso de cada clase.</p>
      ${quiz.html}`,
    bind: quiz.bind,
  };
}

/* ---------------- Repaso espaciado ---------------- */

function review(data) {
  const inner = renderReview(data);
  return {
    html: `
      <span class="eyebrow">Repaso espaciado</span>
      <h1 style="margin-top:6px">Lo que toca hoy</h1>
      <p class="muted">Intenta recordar antes de mirar y di qué seguridad tienes. Lo que fallas vuelve en esta misma sesión y mañana; lo que sabes con seguridad, cada vez más tarde.</p>
      ${inner.html}`,
    bind: inner.bind,
  };
}

/* ---------------- Progreso ---------------- */

function progress(data) {
  const line = (label, n, total) =>
    `<div class="prog-row"><span>${label}</span><span class="bar"><i style="width:${(n / Math.max(1, total)) * 100}%"></i></span><span class="mono">${n}/${total}</span></div>`;
  const rows = data.full.map((c) => {
    const s = store.summary(c, data.audio[c.id]);
    const m = strength(allCards({ classes: [c], feed: data.feed }), store.getSrs());
    return `
      <div class="card" style="${colorVars(c.id)}">
        <div class="row"><div><span class="eyebrow">${esc(c.tema)}</span><h3 style="margin:4px 0 0">${esc(c.titulo)}</h3></div><span class="spacer"></span><div style="width:84px">${ring(s.pct, colorOf(c.id))}</div></div>
        ${line("Test (aciertos)", s.testOk, c.test.length)}
        ${line("Cortas (aciertos)", s.cortasOk, c.cortas.length)}
        ${line("Desarrollo", s.largasDone, c.largas.length)}
        ${line("Audioguía", s.audioDone, (data.audio[c.id] ?? []).length)}
        ${line("Consolidados", m.solid, m.total)}
        <div class="row" style="margin-top:12px"><a class="btn" href="#/clase/${c.id}/test">Ir al test</a><span class="spacer"></span><button class="linkbtn" data-reset="${c.id}">Reiniciar</button></div>
      </div>`;
  });
  const lite = data.classes
    .filter((c) => c.lite)
    .map((c) => {
      const s = store.summary(c, []);
      return `<li style="${colorVars(c.id)}"><a href="#/clase/${c.id}/test"><b>${c.n}. ${esc(c.titulo)}</b>
        <span class="bar"><i style="width:${s.pct}%"></i></span><span class="mono">${s.testOk}/${c.test.length}</span></a></li>`;
    });
  return {
    html: `
      <span class="eyebrow">Tu progreso</span>
      <h1 style="margin-top:6px">Dónde estás</h1>
      <p class="muted">Se guarda solo en este navegador. Si cambias de móvil o borras los datos del navegador, empiezas de cero.</p>
      <div class="prog-grid" style="margin-top:16px">${rows.join("")}</div>
      <section class="card" style="margin-top:16px"><span class="eyebrow">Resto del temario · aciertos en el test</span>
        <ul class="prog-lite">${lite.join("")}</ul></section>
      <div class="row" style="margin-top:20px"><button class="btn" data-reset-all>Borrar todo mi progreso</button></div>`,
    bind: (root) => {
      root.querySelectorAll("[data-reset]").forEach((b) =>
        b.addEventListener("click", () => {
          if (!confirm("¿Reiniciar el progreso de esta clase?")) return;
          store.resetClass(b.dataset.reset);
          route();
        })
      );
      root.querySelector("[data-reset-all]").addEventListener("click", () => {
        if (!confirm("¿Borrar todo tu progreso? No se puede deshacer.")) return;
        store.resetAll();
        route();
      });
    },
  };
}

const notFound = () => ({ html: `<div class="card"><h2>No encontrado</h2><p><a href="#/">Volver al inicio</a></p></div>` });

/* ---------------- Router ---------------- */

let lastPath = null;

async function route() {
  let data;
  try {
    data = await loadAll();
  } catch (err) {
    view.innerHTML = `<div class="card"><h2>No se han podido cargar los temas</h2><p class="muted">${esc(err.message)}. Comprueba la conexión y recarga.</p></div>`;
    return;
  }
  const [, section, cid, tab] = (location.hash.replace(/^#/, "") || "/").split("/");
  const path = location.hash;
  if (section === "clase") mount(classPage(data, cid, tab || "caso"), "home");
  else if (section === "audio") mount(audioIndex(data), "audio");
  else if (section === "simulacro") mount(simulacro(data), "simulacro");
  else if (section === "repaso") mount(review(data), "repaso");
  else if (section === "progreso") mount(progress(data), "progreso");
  else if (section === "feed") mount(renderDaily(data, cid === "dia" ? tab : null, () => route()), "feed");
  else if (section === "explorar") mount(renderExplore(data, cid || "all"), "feed");
  else if (section === "perfil") mount(renderProfile(data, cid, tab) ?? notFound(), "feed");
  else mount(home(data), "home");
  // Al cambiar de pestaña dentro de la misma clase, mantener la cabecera a la vista.
  const sameClass = lastPath && section === "clase" && lastPath.split("/")[2] === cid;
  if (sameClass) {
    const header = view.querySelector(".class-head");
    const top = header ? header.offsetTop + header.offsetHeight - 50 : 0;
    window.scrollTo({ top: Math.min(window.scrollY, top) });
  } else if (path !== lastPath) window.scrollTo({ top: 0 });
  lastPath = path;
}

window.addEventListener("hashchange", route);
route();

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
