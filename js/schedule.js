// Plan de 30 días del feed: cada día se abre una entrega con las siguientes piezas del temario
// (historias, posts y reels, en orden de temas) y unas pocas piezas de días anteriores para recordar
// (1, 3 y 7 días antes). Funciones puras: el estado (inicio y piezas vistas) lo guarda store.js.

export const PLAN_DAYS = 30;
export const REVIEW_GAPS = [1, 3, 7];
const DAY = 86400000;

/** Número de día local (cambia a medianoche en la hora del alumno). */
export const localDay = (now = Date.now()) => Math.floor((now - new Date(now).getTimezoneOffset() * 60000) / DAY);

export const pieceKey = (p) => `${p.type}:${p.cid}:${p.i}`;

/** Todas las piezas del feed en orden de temario: historias del tema, luego posts y reels intercalados. */
export function allPieces(classes, feed) {
  return [...classes]
    .sort((a, b) => a.n - b.n)
    .flatMap((c) => {
      const f = feed[c.id];
      if (!f) return [];
      const stories = f.historias.map((_, i) => ({ type: "story", cid: c.id, i }));
      const posts = f.posts.map((_, i) => ({ type: "post", cid: c.id, i }));
      const reels = f.reels.map((_, i) => ({ type: "reel", cid: c.id, i }));
      const mixed = [];
      while (posts.length || reels.length) {
        if (posts.length) mixed.push(posts.shift());
        if (posts.length) mixed.push(posts.shift());
        if (reels.length) mixed.push(reels.shift());
      }
      return [...stories, ...mixed];
    });
}

/** Reparte las piezas en PLAN_DAYS entregas de tamaño parecido y añade el repaso de cada día. */
export function buildPlan(pieces, days = PLAN_DAYS) {
  const plan = Array.from({ length: days }, (_, d) => ({ day: d + 1, items: [], review: [] }));
  pieces.forEach((p, k) => plan[Math.floor((k * days) / pieces.length)].items.push(p));
  return plan.map((entry) => ({
    ...entry,
    topics: [...new Set(entry.items.map((p) => p.cid))],
    review: REVIEW_GAPS.map((gap) => plan[entry.day - 1 - gap])
      .filter(Boolean)
      .map((past) => {
        const candidates = past.items.filter((p) => p.type !== "story");
        return candidates.length ? candidates[(entry.day * 7) % candidates.length] : null;
      })
      .filter(Boolean),
  }));
}

/** Día del plan que toca hoy (1…PLAN_DAYS) según el día en que el alumno empezó. */
export function currentDay(startDay, now = Date.now(), days = PLAN_DAYS) {
  if (startDay == null) return 1;
  return Math.min(days, Math.max(1, localDay(now) - startDay + 1));
}

/** Estado de una entrega: piezas vistas, total y si está completa. */
export function dayStatus(entry, seen) {
  const total = entry.items.length;
  const done = entry.items.filter((p) => seen[pieceKey(p)]).length;
  return { seen: done, total, complete: total > 0 && done === total };
}

/** Días ya abiertos que el alumno dejó sin terminar. */
export function pendingDays(plan, today, seen) {
  return plan.filter((e) => e.day < today && !dayStatus(e, seen).complete).map((e) => e.day);
}
