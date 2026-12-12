// Repaso espaciado: tarjetas de recuperación activa con intervalos crecientes (sistema de Leitner).
// Funciones puras: reciben el estado y devuelven uno nuevo; el guardado lo hace store.js.

export const INTERVALS = [0, 1, 3, 7, 16, 35]; // días hasta el siguiente repaso según la caja
export const SOLID_BOX = 3; // a partir de esta caja la tarjeta cuenta como consolidada
export const SESSION_MAX = 20;
export const NEW_PER_DAY = 10;
const DAY = 86400000;

export const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);

/** Todas las tarjetas posibles de una clase. Las preguntas de test entran solo si el alumno las falló. */
export function cardsFor(cls, testAnswers = {}, pastFails = {}) {
  const tag = `${cls.tema} · ${cls.titulo}`;
  const base = { cid: cls.id, tag };
  const glos = cls.glosario.map((g, i) => ({ ...base, id: `${cls.id}:g:${i}`, kind: "Concepto", front: `¿Qué es «${g.t}»?`, back: g.d }));
  const cortas = cls.cortas.map((q, i) => ({ ...base, id: `${cls.id}:c:${i}`, kind: "Pregunta corta", front: q.q, back: q.r, extra: q.e }));
  const failed = new Set([
    ...Object.entries(testAnswers).filter(([i, a]) => cls.test[i] && a !== cls.test[i].c).map(([i]) => i),
    ...Object.keys(pastFails).filter((i) => cls.test[i]),
  ]);
  const fails = [...failed]
    .map((i) => {
      const q = cls.test[i];
      return { ...base, id: `${cls.id}:t:${i}`, kind: "Fallo del test", front: q.q, back: q.o[q.c], extra: q.e[q.c].replace(/^(correcta|falsa|incorrecta)\s*[:.]\s*/i, "") };
    });
  return [...fails, ...glos, ...cortas];
}

/** Texto plano de un post del feed (para el dorso de su tarjeta). */
export function postSummary(p) {
  return p.slides
    .map((s) => [s.texto, ...(s.items ?? []), ...(s.tabla ? s.tabla.filas.map((r) => r.join(": ")) : [])].filter(Boolean).join(" · "))
    .join(" · ")
    .replace(/\*\*/g, "");
}

/** Tarjetas que salen del feed: reels fallados y posts que el alumno guardó. */
export function socialCards(cls, feed, reelAnswers = {}, saved = {}) {
  if (!feed) return [];
  const base = { cid: cls.id, tag: `${cls.tema} · ${cls.titulo}` };
  const reels = Object.entries(reelAnswers)
    .filter(([i, a]) => feed.reels[i] && a !== feed.reels[i].c)
    .map(([i]) => {
      const r = feed.reels[i];
      return { ...base, id: `${cls.id}:r:${i}`, kind: "Reel fallado", front: `${r.gancho} ${r.pregunta}`, back: r.opciones[r.c], extra: r.explicacion };
    });
  const posts = Object.keys(saved)
    .filter((i) => feed.posts[i])
    .map((i) => {
      const p = feed.posts[i];
      return { ...base, id: `${cls.id}:p:${i}`, kind: "Post guardado", front: `Recuerda: ${p.titulo}`, back: postSummary(p) };
    });
  return [...reels, ...posts];
}

const shuffled = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** Intercala tarjetas para que no salgan dos seguidas de la misma clase cuando se pueda. */
export function interleave(cards) {
  const byClass = new Map();
  shuffled(cards).forEach((c) => byClass.set(c.cid, [...(byClass.get(c.cid) ?? []), c]));
  const out = [];
  let queues = [...byClass.values()];
  while (queues.length) {
    queues = shuffled(queues).sort((a, b) => b.length - a.length);
    const next = queues.find((q) => q[0].cid !== out.at(-1)?.cid) ?? queues[0];
    out.push(next[0]);
    queues = queues.map((q) => (q === next ? q.slice(1) : q)).filter((q) => q.length);
  }
  return out;
}

/** Reparte por turnos: una de cada clase, manteniendo el orden dentro de cada una. */
function roundRobin(cards) {
  const groups = [...new Set(cards.map((c) => c.cid))].map((cid) => cards.filter((c) => c.cid === cid));
  const longest = Math.max(0, ...groups.map((g) => g.length));
  return Array.from({ length: longest }, (_, i) => groups.map((g) => g[i]).filter(Boolean)).flat();
}

/** Tarjetas que tocan hoy: primero las vencidas, luego nuevas hasta el cupo diario. */
export function dueCards(all, srs, meta, now = Date.now()) {
  const due = all.filter((c) => srs[c.id] && srs[c.id].due <= now);
  const newUsed = meta.newDay === today(now) ? meta.newCount : 0;
  const unseen = all.filter((c) => !srs[c.id]);
  const isFail = (c) => c.kind === "Fallo del test";
  // Primero los fallos del test; después, nuevas por turnos entre clases para mezclar desde el primer día.
  const fresh = [...unseen.filter(isFail), ...roundRobin(unseen.filter((c) => !isFail(c)))].slice(0, Math.max(0, NEW_PER_DAY - newUsed));
  const pick = [...shuffled(due), ...fresh].slice(0, SESSION_MAX);
  return { cards: interleave(pick), due: due.length, fresh: fresh.length };
}

/**
 * Programa la tarjeta según lo que pasó: si se acertó y con qué seguridad.
 * Acierto seguro sube de caja; acierto dudoso la mantiene; fallo la devuelve al principio.
 */
export function schedule(prev, { correct, confident }, now = Date.now()) {
  const box = prev?.b ?? 0;
  const b = !correct ? 0 : confident ? Math.min(box + 1, INTERVALS.length - 1) : Math.max(box, 1);
  return { b, due: now + INTERVALS[b] * DAY, n: (prev?.n ?? 0) + 1, last: now };
}

/** Racha de días seguidos con al menos un repaso. */
export function touchStreak(meta, now = Date.now()) {
  const d = today(now);
  if (meta.lastDay === d) return meta;
  const yesterday = today(now - DAY);
  return { ...meta, lastDay: d, streak: meta.lastDay === yesterday ? (meta.streak ?? 0) + 1 : 1 };
}

export function countNew(meta, now = Date.now()) {
  const d = today(now);
  return { ...meta, newDay: d, newCount: (meta.newDay === d ? meta.newCount : 0) + 1 };
}

/** Cuántas tarjetas de cada clase están consolidadas (caja ≥ SOLID_BOX). */
export function strength(all, srs) {
  const solid = all.filter((c) => (srs[c.id]?.b ?? 0) >= SOLID_BOX).length;
  const seen = all.filter((c) => srs[c.id]).length;
  return { total: all.length, seen, solid, pct: Math.round((solid / Math.max(1, all.length)) * 100) };
}
