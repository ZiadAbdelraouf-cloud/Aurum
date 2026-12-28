import type { Report } from "./practice";

export const modelName = "Qwen/Qwen3-4B-Instruct-2507";
const endpoint = "https://acidburnn-aurum-qwen-coach.hf.space/gradio_api/call/coach";
const windows = new Map<string, number[]>();
let active = 0;

// Per-instance demo limits. Requests for metadata and PDFs never allocate a GPU.
export function admit(key: string, now = Date.now()) {
  for (const [id, times] of windows) {
    if (times[0] <= now - 60000) windows.delete(id);
  }
  const row = windows.get(key) ?? [now, 0];
  if (row[1] >= 8 || windows.size >= 2048) return false;
  row[1]++;
  windows.set(key, row);
  return true;
}

function valid(value: unknown, max: number): value is string {
  return typeof value === "string" && !!value.trim() && value.length <= max;
}

export function parseEvent(stream: string) {
  for (const event of stream.split(/\r?\n\r?\n/)) {
    if (!/^event:\s*complete\s*$/m.test(event)) continue;
    const data = event.match(/^data: *(.*)$/m)?.[1];
    const output = JSON.parse(data || "null")?.[0];
    if (!valid(output, 8000)) break;
    return JSON.parse(output.replace(/^\s*```(?:json)?\s*|\s*```\s*$/gi, ""));
  }
  throw Error("No completion");
}

async function infer(payload: object) {
  const token = process.env.AURUM_HF_TOKEN?.trim();
  if (!token || active >= 3) throw Error("Unavailable");
  active++;
  try {
    const options = {
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(75000),
      redirect: "error" as const,
      cache: "no-store" as const,
    };
    const start = await fetch(endpoint, {
      ...options, method: "POST", body: JSON.stringify({ data: [JSON.stringify(payload)] }),
    });
    if (!start.ok) throw Error("Endpoint unavailable");
    const { event_id: id } = await start.json();
    if (typeof id !== "string" || !/^[a-z0-9_-]{8,80}$/i.test(id)) throw Error("Invalid event");
    const result = await fetch(endpoint + "/" + id, options);
    if (!result.ok) throw Error("No response");
    return parseEvent(await result.text());
  } finally {
    active--;
  }
}

export async function personalize(report: Report, cv: string) {
  try {
    const output = await infer({
      role: report.role, evidence: cv.slice(0, 6000),
      skills: report.current, gaps: report.missing_evidence,
      topics: report.cards.map(({skill, question}) => ({skill, question})),
    });
    if (!valid(output.tip, 1200) || !Array.isArray(output.questions) ||
        output.questions.length !== report.cards.length ||
        !output.questions.every((q: unknown) => valid(q, 500))) throw Error("Invalid coaching");
    const cards = report.cards.map((card, i) => ({...card, question: output.questions[i]}));
    return {...report, cards, question: cards[0].question, cv_tip: output.tip, mode: modelName};
  } catch {
    return {...report, warnings: ["Qwen is unavailable or returned an incomplete report. Using practice mode. Try a new analysis later."]};
  }
}

export async function grade(question: string, answer: string, criteria: string[]) {
  const result = await infer({question, answer, criteria});
  if (!valid(result.feedback, 1200) || !Array.isArray(result.met) ||
      result.met.length !== 3 || !result.met.every((m: unknown) => typeof m === "boolean"))
    throw Error("Invalid grading");
  const review = criteria.filter((_, i) => !result.met[i]);
  return {score: Math.round(100 * (3 - review.length) / 3), feedback: result.feedback, review};
}
