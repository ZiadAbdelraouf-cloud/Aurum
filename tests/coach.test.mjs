import test from "node:test";
import assert from "node:assert/strict";
import { metadata as m, analyze, InvalidProfile } from "../lib/coach.ts";
import { update } from "../lib/practice.ts";
const input = { cv: m.sample, role: "Data Analyst" };
test("opening Aurum shows no score until a CV is submitted", () => {
  assert.equal(m.state, null);
  assert.equal(Object.hasOwn(m, "coverage"), false);
  assert.equal(analyze(input).coverage, 60);
  assert.equal(m.state, null);
});
test("all career paths have three complete rubrics", () => {
  assert.equal(Object.keys(m.roles).length, 131);
  assert.equal(m.skills.length, 83);
  for (const role of Object.keys(m.roles)) {
    const s = analyze({ ...input, role });
    assert.equal(s.cards.length, 3);
    assert.ok(!JSON.stringify(s).includes(m.sample));
    for (const c of s.cards) assert.equal(c.criteria.length, 3);
  }
});
test("sample analysis and gaps", () => {
  assert.equal(analyze(input).coverage, 60);
  const s = analyze({ ...input, cv: m.sample + " PowerBI" });
  assert.equal(s.coverage, 80);
  assert.equal(s.topic, "Statistics");
});
test("reject invalid roles and oversized fields", () => {
  for (const data of [
    { role: "constructor" },
    { role: "__proto__" },
    { cv: "too short" },
    { jd: "a".repeat(5001) },
    { other: true },
  ])
    assert.throws(() => analyze({ ...input, ...data }), InvalidProfile);
});
test("custom requirements and word boundaries", () => {
  const s = analyze({
    role: "Cloud lead",
    jd: "SQL and Python",
    cv: "Used NoSQL and Python in my project.",
  });
  assert.equal(s.coverage, 50);
});
test("practice, progress, restart and clear", () => {
  const original = analyze(input);
  let s = update(original, "task", original.roadmap[0]);
  assert.equal(s.done.length, 1);
  assert.equal(original.done.length, 0);
  assert.throws(() => update(s, "answer", " "));
  for (let i = 0; i < 3; i++) s = update(s, "answer", "I used an example");
  assert.equal(s.question, null);
  assert.equal(s.interview.length, 3);
  assert.throws(() => update(s, "answer", "extra"));
  assert.equal(update(s, "restart").question, original.question);
  assert.equal(update(s, "clear"), null);
});
