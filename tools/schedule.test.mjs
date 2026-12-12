// node --test tools/schedule.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { allPieces, buildPlan, currentDay, dayStatus, pendingDays, pieceKey, localDay, PLAN_DAYS } from "../js/schedule.js";

const feedOf = (h, p, r) => ({ historias: Array(h).fill({}), posts: Array(p).fill({}), reels: Array(r).fill({}) });
const classes = Array.from({ length: 37 }, (_, k) => ({ id: `q${k + 1}`, n: k + 1 }));
const feed = Object.fromEntries(classes.map((c) => [c.id, feedOf(6, 8, 4)]));

test("every piece is scheduled exactly once across 30 days", () => {
  const pieces = allPieces(classes, feed);
  const plan = buildPlan(pieces);
  assert.equal(plan.length, PLAN_DAYS);
  const keys = plan.flatMap((d) => d.items.map(pieceKey));
  assert.equal(keys.length, pieces.length);
  assert.equal(new Set(keys).size, pieces.length);
});

test("days are balanced and follow syllabus order", () => {
  const plan = buildPlan(allPieces(classes, feed));
  const sizes = plan.map((d) => d.items.length);
  assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
  assert.equal(plan[0].items[0].cid, "q1");
  assert.equal(plan[0].items[0].type, "story");
  assert.equal(plan.at(-1).items.at(-1).cid, "q37");
});

test("review pulls posts or reels from 1, 3 and 7 days before", () => {
  const plan = buildPlan(allPieces(classes, feed));
  assert.equal(plan[0].review.length, 0);
  assert.equal(plan[1].review.length, 1);
  assert.equal(plan[9].review.length, 3);
  const earlier = new Set(plan.slice(0, 9).flatMap((d) => d.items.map(pieceKey)));
  plan[9].review.forEach((p) => {
    assert.notEqual(p.type, "story");
    assert.ok(earlier.has(pieceKey(p)));
  });
});

test("current day counts from the start day and is capped", () => {
  const now = Date.UTC(2026, 11, 12, 12);
  const start = localDay(now);
  assert.equal(currentDay(null, now), 1);
  assert.equal(currentDay(start, now), 1);
  assert.equal(currentDay(start - 4, now), 5);
  assert.equal(currentDay(start - 90, now), PLAN_DAYS);
});

test("day status and pending days track what was seen", () => {
  const plan = buildPlan(allPieces(classes, feed));
  const seen = Object.fromEntries(plan[0].items.map((p) => [pieceKey(p), 1]));
  assert.deepEqual(dayStatus(plan[0], seen), { seen: plan[0].items.length, total: plan[0].items.length, complete: true });
  assert.equal(dayStatus(plan[1], seen).complete, false);
  assert.deepEqual(pendingDays(plan, 4, seen), [2, 3]);
});
