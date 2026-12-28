import { admit, grade, modelName, personalize } from "../../lib/hosted";
import { criteriaFor } from "../../lib/coach";
import { extract } from "../../lib/pdf";
import type { NextApiRequest, NextApiResponse } from "next";
import { metadata, analyze, InvalidProfile } from "../../lib/coach";

export const config = { api: { bodyParser: false } };
const local = process.env.CAREER_AI === "1" && !process.env.VERCEL;
const hosted = !local && !!process.env.AURUM_HF_TOKEN?.trim();
export const maxDuration = 90;
const worker = "http://127.0.0.1:8765";

function client(req: NextApiRequest) {
  return String(req.headers["x-vercel-forwarded-for"] || req.headers["x-forwarded-for"] ||
    req.socket.remoteAddress || "unknown").split(",")[0].trim().slice(0, 64);
}

async function inference(
  req: NextApiRequest,
  res: NextApiResponse,
  op: string,
  body: Buffer,
) {
  const token = req.cookies.studio;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Studio": "1",
    Origin: worker,
  };
  if (token && /^[\w-]{43}$/.test(token)) headers.Cookie = "studio=" + token;
  const upstream = await fetch(worker + "/api/" + op, {
    method: req.method,
    headers,
    body: op === "session" ? undefined : body.toString(),
    redirect: "error",
    signal: AbortSignal.timeout(180000),
  });
  const session = upstream.headers.get("set-cookie");
  if (session) res.setHeader("Set-Cookie", session);
  res.status(upstream.status).json(await upstream.json());
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  const fail = (code: number, detail: string) =>
    res.status(code).json({ detail });
  const { op } = req.query;
  if (
    typeof op !== "string" ||
    ![
      "session",
      "pdf",
      "analyze",
      ...(hosted ? ["answer"] : []),
      ...(local ? ["answer", "task", "restart", "clear"] : []),
    ].includes(op)
  )
    return fail(404, "Unknown operation.");
  if (req.method !== (op === "session" ? "GET" : "POST"))
    return fail(405, "Invalid method.");
  const site = req.headers["sec-fetch-site"];
  if (site && site !== "same-origin" && site !== "none")
    return fail(403, "Open Aurum directly.");
  if (
    local &&
    !["127.0.0.1", "localhost"].includes(req.headers.host?.split(":")[0] ?? "")
  )
    return fail(403, "Use localhost.");
  try {
    let body: Buffer = Buffer.alloc(0);
    if (op !== "session") {
      const origin = req.headers.origin;
      if (
        req.headers["x-studio"] !== "1" ||
        (origin &&
          origin !== "https://" + req.headers.host &&
          origin !== "http://" + req.headers.host)
      )
        return fail(403, "Open Aurum directly.");
      if (
        req.headers["content-type"]?.split(";")[0] !==
        (op === "pdf" ? "application/pdf" : "application/json")
      )
        return fail(415, "Unsupported format.");
      const max = op === "pdf" ? 4000000 : 200000;
      const chunks: Buffer[] = [];
      let size = 0;
      if (Number(req.headers["content-length"]) > max)
        return fail(413, "File or text too large.");
      for await (const chunk of req) {
        size += chunk.length;
        if (size > max) return fail(413, "File or text too large.");
        chunks.push(chunk);
      }
      body = Buffer.concat(chunks);
    }
    if (op === "pdf") {
      try {
        return res.json({ text: await extract(body) });
      } catch {
        return fail(
          422,
          "Use an unlocked searchable PDF up to 10 pages and 4 MB, or paste text.",
        );
      }
    }
    if (local) return await inference(req, res, op, body);
    if (op === "session")
      return res.json({
        ...metadata,
        model: hosted ? modelName : null,
        state: analyze({ role: "Data Analyst", cv: metadata.sample }, true),
      });
    let input: unknown;
    try {
      input = JSON.parse(body.toString());
    } catch {
      return fail(400, "Invalid JSON.");
    }
    if (op === "answer") {
      const { question, answer, skill } = (input ?? {}) as Record<string, unknown>;
      const criteria = criteriaFor(skill);
      if (!criteria || typeof question !== "string" || !question.trim() ||
          question.length > 500 || typeof answer !== "string" ||
          !answer.trim() || answer.length > 2500)
        return fail(422, "Invalid question or answer.");
      if (!admit(client(req))) return fail(429, "Wait a minute before submitting again.");
      return res.json(await grade(question, answer, criteria));
    }
    const report = analyze(input);
    if (!hosted) return res.json(report);
    if (!admit(client(req))) return fail(429, "Wait a minute before submitting again.");
    return res.json(await personalize(report, (input as { cv: string }).cv));
  } catch (error) {
    if (error instanceof InvalidProfile) return fail(422, error.message);
    return fail(
      503,
      local
        ? "Check the local Qwen worker."
        : "Analysis unavailable. Try again.",
    );
  }
}
