import test from "node:test";
import assert from "node:assert/strict";
import { discover, forward, serve } from "../lib/relay.ts";
test("no connection without an approved window", async () => {
  assert.equal(await discover(30), null);
});
test("refresh discovers the same notebook, routes only allowed actions and fails closed on disconnect", async () => {
  const calls = [];
  const close = serve(
    async (op, data) => {
      calls.push(op);
      if (op === "task") throw Error("Stale");
      return data;
    },
    () => {},
  );
  let id;
  try {
    id = await discover();
    assert.ok(id);
    assert.equal(await discover(), id);
    assert.deepEqual(await forward(id, "analyze", { cv: "synthetic" }), {
      cv: "synthetic",
    });
    await assert.rejects(forward(id, "eval", {}), /Cancelled/);
    await assert.rejects(forward(id, "task", {}), /Stale/);
    assert.deepEqual(calls, ["analyze", "task"]);
  } finally {
    close();
  }
  await assert.rejects(
    forward(id, "session", undefined, undefined, 35),
    /connection lost/,
  );
});
test("a new pairing takes over and never receives requests for the old one", async () => {
  const first = serve(
    async () => 1,
    () => {},
  );
  const a = await discover();
  const second = serve(
    async () => 2,
    () => {},
  );
  try {
    const b = await discover();
    assert.notEqual(a, b);
    assert.equal(await forward(b, "session"), 2);
    await assert.rejects(
      forward(a, "session", undefined, undefined, 50),
      /connection lost/,
    );
  } finally {
    first();
    second();
  }
});
