import test from "node:test";
import assert from "node:assert/strict";
import { analyze, metadata, criteriaFor } from "../lib/coach.ts";
import { grade, personalize, parseEvent, admit, modelName } from "../lib/hosted.ts";
import { update } from "../lib/practice.ts";

const report = analyze({ role:"Data Analyst", cv:metadata.sample });
const event = data => "event: heartbeat\ndata: null\n\nevent: complete\ndata: " +
  JSON.stringify([JSON.stringify(data)]) + "\n\n";

test("validates SSE and rejects error events and inherited keys", () => {
  assert.throws(() => parseEvent("event: error\ndata: null\n\n"));
  assert.deepEqual(parseEvent(event({ok:true})), {ok:true});
  assert.equal(criteriaFor("__proto__"), null);
});
test("caps each client independently and reopens after one minute", () => {
  for(let i=0; i<8; i++) assert.equal(admit("a",0), true);
  assert.equal(admit("a",10),false);
  assert.equal(admit("b",10),true);
  assert.equal(admit("a",60000),true);
});
test("authenticates both Gradio calls, grades by rubric and rejects invalid model data", async t => {
  const before = process.env.AURUM_HF_TOKEN;
  process.env.AURUM_HF_TOKEN = "test-only";
  t.after(() => {
    if (before === undefined) delete process.env.AURUM_HF_TOKEN;
    else process.env.AURUM_HF_TOKEN = before;
  });
  let data = {tip:"Explain the database query.", questions:["Query?","Index?","Test?"]};
  t.mock.method(globalThis, "fetch", async (url,init) => {
    assert.equal(init.headers.Authorization, "Bearer test-only");
    assert.equal(init.redirect,"error");
    assert.equal(new URL(url).hostname, "acidburnn-aurum-qwen-coach.hf.space");
    return init.method === "POST" ? Response.json({event_id:"1234abcd"}) : new Response(event(data));
  });
  const result = await personalize(report, metadata.sample);
  assert.equal(result.mode,modelName);
  assert.equal(result.question,"Query?");
  assert.equal(update(result,"answer","SQL").question,"Index?");
  assert.equal(update({...result, average:67},"restart").average,null);
  data = {met:[true,false,true], feedback:"Explain the index."};
  const marks = await grade("Query?","SQL",["a","b","c"]);
  assert.equal(marks.score,67);
  assert.deepEqual(marks.review,["b"]);
  data = {met:[true,"false",true], feedback:"bad"};
  await assert.rejects(grade("Query?","SQL",["a","b","c"]));
  const fallback = await personalize(report,metadata.sample);
  assert.equal(fallback.mode,"Practice only");
  assert.equal(fallback.warnings.length,1);
});
