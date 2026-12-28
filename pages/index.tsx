import { discover, forward, serve, pairing } from "../lib/relay";
import { inColab, notebook } from "../lib/colab";
import Head from "next/head";
import { useEffect, useRef, useState } from "react";
import { Dashboard, titles } from "../frontend/Dashboard";
import { Profile } from "../frontend/Profile";
import { Icon } from "../frontend/Art";
import {
  update,
  type Report,
  type Session,
  type Action,
} from "../lib/practice";
let owner: string | null = null;
async function api<T>(
  op: string,
  data?: object,
  signal?: AbortSignal,
): Promise<T> {
  if (inColab()) return notebook<T>(op, data, signal);
  if (op === "session") {
    const peer = await discover();
    if (signal?.aborted) throw Error("Cancelled");
    owner = peer;
  }
  if (owner) return forward<T>(owner, op, data, signal);
  const pdf = data instanceof File;
  const res = await fetch("/api/" + op, {
    signal,
    ...(data
      ? {
          method: "POST",
          headers: {
            "X-Studio": "1",
            "Content-Type": pdf ? "application/pdf" : "application/json",
          },
          body: pdf ? data : JSON.stringify(data),
        }
      : {}),
  });
  if (res.status === 401) location.reload();
  const json = await res.json();
  if (!res.ok) throw Error(json.detail || "Request failed.");
  return json;
}
function download({ version, cards, basePlan, ...report }: Report) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "Aurum-report.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const nav = { overview: "grid", roadmap: "map", interview: "mic" } as const;
export default function Home() {
  const [sharing, share] = useState(false);
  const [linked, link] = useState(false);
  const [lost, disconnect] = useState(false);
  const [route, setRoute] = useState<keyof typeof titles>("overview");
  const [meta, setMeta] = useState<Omit<Session, "state">>();
  const [s, set] = useState<Report | null>(null);
  const [panel, open] = useState<"profile" | "settings" | "clear" | null>(null);
  const [busy, wait] = useState("Opening workspace…"),
    [error, fail] = useState("");
  const draft = useRef({ cv: "", jd: "", role: "Data Analyst" });
  const [initial, fill] = useState(draft.current);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    const onHash = () => {
      const hash = location.hash.slice(1);
      setRoute(hash === "roadmap" || hash === "interview" ? hash : "overview");
      window.scrollTo(0, 0);
    };
    // A newly opened tab starts on Overview, even after reloading an interview.
    if (location.hash === "#interview" || location.hash === "#roadmap")
      history.replaceState(history.state, "", location.pathname + location.search + "#overview");
    onHash();
    window.addEventListener("hashchange", onHash);
    let timer: number;
    const reset = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        // Other tabs may still be using the shared coach. Colab enforces expiry on access.
        location.reload();
      }, 1800000);
    };
    reset();
    const events = ["keydown", "pointerdown", "input"];
    events.forEach((e) => window.addEventListener(e, reset));
    api<Session>("session", undefined, controller.signal)
      .then(({ state, ...info }) => {
        if (!controller.signal.aborted) {
          link(!!owner);
          if (inColab() && window.parent === window && info.model && pairing())
            share(true);
          setMeta(info);
          // Never display another tab's notebook report on entry.
          set(null);
          wait("");
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          fail(
            inColab() || owner
              ? err.message
              : "Could not open the workspace. Reload to retry.",
          );
          wait("");
        }
      });
    return () => {
      controller.abort();
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
      window.removeEventListener("hashchange", onHash);
    };
  }, []);
  useEffect(() => {
    fail("");
    if (panel) dialog.current?.showModal();
    else dialog.current?.close();
  }, [panel]);
  useEffect(() => {
    if (!sharing || !inColab() || window.parent !== window || !meta?.model)
      return;
    const stop = serve(notebook, () =>
      window.dispatchEvent(new Event("input")),
    );
    window.addEventListener("pagehide", stop);
    return () => {
      stop();
      window.removeEventListener("pagehide", stop);
    };
  }, [sharing, meta]);
  useEffect(() => {
    if (!linked) return;
    let mounted = true;
    const check = async () => {
      if (document.hidden || busy) return;
      const peer = await discover(1800);
      if (mounted && peer !== owner) disconnect(true);
    };
    const timer = setInterval(check, 20000);
    window.addEventListener("focus", check);
    return () => {
      mounted = false;
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [linked, busy]);
  async function run(label: string, work: () => Promise<void>) {
    if (busy) return;
    wait(label);
    fail("");
    try {
      await work();
    } catch (e) {
      if (
        e instanceof Error &&
        /disconnect|connection lost|reconnect/i.test(e.message)
      )
        disconnect(true);
      fail(e instanceof Error ? e.message : "Try again.");
    } finally {
      wait("");
    }
  }
  function edit(role?: string) {
    fill({
      role: role || s?.role || "Data Analyst",
      cv: role ? draft.current.cv || (s?.demo ? meta!.sample : "") : "",
      jd: role === draft.current.role ? draft.current.jd : "",
    });
    open("profile");
  }
  function act(action: Action, value = "") {
    run(
      action === "answer" ? "Reviewing your answer…" : "Updating…",
      async () => {
        const data =
          action === "clear"
            ? {}
            : {
                version: s?.version,
                ...(action === "answer"
                  ? { answer: value }
                  : action === "task"
                    ? { name: value }
                    : {}),
              };
        if (meta?.hosted) {
          const next = update(s, action, value);
          if (action === "answer" && next && meta.model && next.mode !== "Practice only") {
            const last = next.interview.at(-1)!;
            try {
              const grade = await api<Pick<typeof last, "score" | "review" | "feedback">>(
                "answer", { skill: last.skill, question: last.question, answer: last.answer },
              );
              Object.assign(last, grade);
              const scores = next.interview.flatMap(a => a.score === null ? [] : [a.score]);
              next.average = Math.round(scores.reduce((a,b) => a+b, 0) / scores.length);
            } catch {
              throw Error("Qwen could not grade this answer. Your draft is still here. Try again later.");
            }
          }
          set(next);
        } else {
          set(await api<Report | null>(action, data));
        }
        if (action === "clear") {
          draft.current = { role: "Data Analyst", cv: "", jd: "" };
          fill(draft.current);
          open(null);
          location.hash = "overview";
        }
      },
    );
  }
  const message = (busy || error) && (
    <div role="status" id="message" onClick={() => fail("")}>
      {busy || error}
    </div>
  );
  return (
    <>
      <Head>
        <title>Aurum — Career Studio</title>
        <link rel="icon" href="/mark.svg" />
      </Head>
      <header>
        <div className="bar wrap">
          <a className="brand" href="#overview">
            <img src="/mark.svg" alt="" />
            Aurum
          </a>
          <nav>
            {(Object.keys(nav) as Array<keyof typeof nav>).map((k) => (
              <a
                key={k}
                href={"#" + k}
                className={route === k ? "active" : ""}
                aria-current={route === k ? "page" : undefined}
              >
                <Icon name={nav[k]} />
                {k[0].toUpperCase() + k.slice(1)}
              </a>
            ))}
          </nav>
          <div className="tools">
            <button id="mode" disabled={!meta} onClick={() => open("settings")}>
              <span className="dot" />
              <span id="engine">
                {lost
                  ? "Reconnect Colab"
                  : meta?.model
                    ? inColab() || linked
                      ? "Colab · Qwen ready"
                      : meta.hosted ? "Qwen online service" : "Qwen ready"
                    : meta
                      ? inColab()
                        ? "Colab · Practice"
                        : "Practice mode"
                      : "Connecting"}
              </span>
            </button>
            <button
              className="round"
              aria-label="Session settings"
              disabled={!meta}
              onClick={() => open("settings")}
            >
              <Icon name="gear" />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap" aria-busy={!!busy}>
        {lost && (
          <p className="warning" role="alert">
            Colab disconnected. Reopen the connected tab, then{" "}
            <button className="link" onClick={() => location.reload()}>
              Reload Aurum
            </button>
          </p>
        )}
        {meta ? (
          <>
            <div className="heading row">
              <div>
                <h1>{titles[route]}</h1>
                <p>
                  {s
                    ? (s.demo ? "Sample profile" : s.role) +
                      " · " +
                      (s.mode === "Practice only"
                        ? "Practice mode"
                        : "Qwen analysis")
                    : "Start by adding a CV and target role."}
                </p>
              </div>
              <div className="actions">
                {s && (
                  <button className="outline" onClick={() => download(s)}>
                    Export <Icon name="download" />
                  </button>
                )}
                <button
                  className="gold"
                  disabled={!!busy}
                  onClick={() => edit()}
                >
                  New analysis <Icon name="plus" />
                </button>
              </div>
            </div>
            {!!s?.warnings.length && (
              <p className="warning">{s.warnings.join(" · ")}</p>
            )}
            {s ? (
              <div className="grid">
                <Dashboard
                  s={s}
                  act={act}
                  route={route}
                  edit={edit}
                  busy={!!busy}
                />
              </div>
            ) : (
              <section className="card empty">
                <h2>
                  Choose from {Object.keys(meta.roles).length} career paths
                </h2>
                <p>
                  Upload your CV to see your skill match, build a roadmap and
                  practice interview questions.
                </p>
                <button className="gold" onClick={() => edit()}>
                  Add your CV <Icon name="upload" />
                </button>
              </section>
            )}
          </>
        ) : error ? (
          <button onClick={() => location.reload()}>Retry</button>
        ) : (
          "Loading your workspace…"
        )}
      </main>
      <footer className="wrap">
        <span>
          <Icon name="lock" />
          Private session · 30 min idle timeout
        </span>
        <button disabled={!meta || !!busy} onClick={() => open("clear")}>
          Clear session
        </button>
      </footer>
      <dialog
        ref={dialog}
        id={panel === "profile" ? "profile" : "panel"}
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) open(null);
        }}
      >
        {meta &&
          panel &&
          (panel === "profile" ? (
            <Profile
              meta={meta}
              initial={initial}
              close={() => open(null)}
              busy={!!busy}
              upload={(file, done) =>
                run("Reading PDF…", async () => {
                  if (file.size > 4000000)
                    throw Error("Choose a PDF under 4 MB.");
                  done((await api<{ text: string }>("pdf", file)).text);
                })
              }
              submit={(input) =>
                run("Analyzing CV…", async () => {
                  set(await api<Report>("analyze", input));
                  draft.current = input;
                  open(null);
                  location.hash = "overview";
                })
              }
            />
          ) : (
            <div>
              <div className="row">
                <h2>
                  {panel === "clear"
                    ? "Clear this session?"
                    : "Session settings"}
                </h2>
                <button className="quiet" onClick={() => open(null)}>
                  Close
                </button>
              </div>
              {panel === "clear" ? (
                <>
                  <p>
                    This removes your analysis, answers and progress from this
                    session.
                  </p>
                  <button className="gold" onClick={() => act("clear")}>
                    Clear session
                  </button>
                </>
              ) : (
                <>
                  <h4>{meta.model || "Practice mode"}</h4>
                  <p>
                    {lost
                      ? "Reconnect to resume AI coaching."
                      : meta.model
                        ? meta.hosted
                          ? "New analyses use a private Hugging Face Space. If GPU time runs out, practice mode is available."
                          : "Qwen is connected. Start a new analysis for AI feedback."
                        : "Practice uses catalog keywords and self-check rubrics."}
                  </p>
                  <p>
                    Skill match measures requirements mentioned in the CV.
                    Keywords can include optional or negated skills.
                  </p>
                  {inColab() &&
                    window.parent === window &&
                    meta.model &&
                    typeof BroadcastChannel !== "undefined" && (
                      <>
                        <h4>Connect the homepage</h4>
                        <p>
                          Let Aurum tabs in this browser profile use your
                          notebook and share the same analysis. Keep this tab
                          and Colab open. Reload the homepage after connecting.
                        </p>
                        <button
                          className="gold"
                          onClick={() => {
                            pairing(!sharing);
                            share(!sharing);
                          }}
                        >
                          {sharing ? "Disconnect homepage" : "Connect homepage"}
                        </button>
                        {sharing && (
                          <p>
                            <a
                              className="link"
                              href="/"
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Open connected homepage ↗
                            </a>
                          </p>
                        )}
                      </>
                    )}
                  {inColab() || linked ? (
                    <p>
                      CVs, PDFs and answers go to this notebook. Keep the
                      runtime and output open. Clear the session before sharing.
                      Exports include answers.
                    </p>
                  ) : (
                    <>
                      {meta.hosted && (
                        <>
                          <h4>Optional Google Colab connection</h4>
                          <p>
                            Run all cells on a T4 GPU. In the final cell, choose
                            Open Aurum in a separate tab. Open Session settings
                            in that tab, select Connect homepage, then reload
                            this page.
                          </p>
                          <a
                            className="link"
                            href="https://colab.research.google.com/github/ZiadAbdelraouf-cloud/Aurum/blob/main/notebooks/Aurum_Colab.ipynb"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Open notebook in Colab ↗
                          </a>
                          <p>
                            Requires repository access. If you already have the
                            Drive notebook, run its final connection cell.
                          </p>
                        </>
                      )}
                      <p>
                        Analysis inputs go to the server. {meta.hosted && meta.model &&
                          "CV excerpts, role, skills and interview answers go to Qwen on Hugging Face. "}
                        Hosted progress resets
                        on reload or after 30 minutes of inactivity. Exports
                        include answers.
                      </p>
                    </>
                  )}
                  <button className="outline" onClick={() => open("clear")}>
                    Clear session
                  </button>
                </>
              )}
            </div>
          ))}
        {panel && message}
      </dialog>
      {!panel && message}
    </>
  );
}
