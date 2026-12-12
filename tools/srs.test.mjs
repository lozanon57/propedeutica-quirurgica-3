// Pruebas del repaso espaciado: node --test tools/srs.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as srs from "../js/srs.js";

const DAY = 86400000;
const NOW = Date.UTC(2026, 11, 12, 12);
const classes = ["t25", "t27", "t32", "t39"].map((id) => JSON.parse(fs.readFileSync(new URL(`../data/${id}.json`, import.meta.url))));
const wrongFirst = (c) => ({ 0: (c.test[0].c + 1) % 4 });

test("un fallo del test se convierte en tarjeta con la opción correcta como respuesta", () => {
  const c = classes[0];
  const fails = srs.cardsFor(c, wrongFirst(c)).filter((k) => k.kind === "Fallo del test");
  assert.equal(fails.length, 1);
  assert.equal(fails[0].back, c.test[0].o[c.test[0].c]);
});

test("los fallos ya corregidos siguen entrando si quedaron en el historial", () => {
  const c = classes[0];
  const fails = srs.cardsFor(c, { 0: c.test[0].c }, { 0: true }).filter((k) => k.kind === "Fallo del test");
  assert.equal(fails.length, 1);
});

test("el primer día mezcla clases y pone primero los fallos", () => {
  const all = classes.flatMap((c) => srs.cardsFor(c, wrongFirst(c)));
  const { cards } = srs.dueCards(all, {}, {}, NOW);
  assert.equal(cards.length, srs.NEW_PER_DAY);
  assert.equal(cards.filter((k) => k.kind === "Fallo del test").length, 4);
  assert.equal(new Set(cards.map((k) => k.cid)).size, 4);
});

test("respeta el cupo de nuevas ya usado hoy", () => {
  const all = classes.flatMap((c) => srs.cardsFor(c));
  const { cards } = srs.dueCards(all, {}, { newDay: srs.today(NOW), newCount: srs.NEW_PER_DAY - 2 }, NOW);
  assert.equal(cards.length, 2);
});

test("acierto seguro sube de caja; dudoso se queda; fallo vuelve a cero hoy", () => {
  let s = srs.schedule(undefined, { correct: true, confident: true }, NOW);
  assert.deepEqual([s.b, (s.due - NOW) / DAY], [1, 1]);
  s = srs.schedule(s, { correct: true, confident: true }, NOW);
  assert.deepEqual([s.b, (s.due - NOW) / DAY], [2, 3]);
  s = srs.schedule(s, { correct: true, confident: false }, NOW);
  assert.equal(s.b, 2);
  s = srs.schedule(s, { correct: false }, NOW);
  assert.deepEqual([s.b, s.due], [0, NOW]);
});

test("solo vencen las tarjetas cuya fecha ha llegado", () => {
  const all = srs.cardsFor(classes[0]).slice(0, 2);
  const state = { [all[0].id]: { b: 1, due: NOW - 1 }, [all[1].id]: { b: 2, due: NOW + DAY } };
  const r = srs.dueCards(all, state, { newDay: srs.today(NOW), newCount: srs.NEW_PER_DAY }, NOW);
  assert.deepEqual(r.cards.map((k) => k.id), [all[0].id]);
});

test("la racha suma días seguidos y se reinicia tras un hueco", () => {
  assert.equal(srs.touchStreak({ lastDay: srs.today(NOW - DAY), streak: 4 }, NOW).streak, 5);
  assert.equal(srs.touchStreak({ lastDay: srs.today(NOW - 3 * DAY), streak: 4 }, NOW).streak, 1);
  assert.equal(srs.touchStreak({ lastDay: srs.today(NOW), streak: 4 }, NOW).streak, 4);
});

test("el intercalado no repite clase seguida cuando puede evitarlo", () => {
  const all = classes.flatMap((c) => srs.cardsFor(c).slice(0, 3));
  const out = srs.interleave(all);
  assert.equal(out.length, all.length);
  assert.ok(out.every((c, i) => i === 0 || c.cid !== out[i - 1].cid));
});
