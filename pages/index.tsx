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
async function api<T>(
  op: string,
  data?: object,
  signal?: AbortSignal,
): Promise<T> {
  if (inColab()) return notebook<T>(op, data, signal);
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
    onHash();
    window.addEventListener("hashchange", onHash);
    let timer: number;
    const reset = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (inColab())
          void notebook("clear", {})
            .catch(() => {})
            .finally(() => location.reload());
        else location.reload();
      }, 1800000);
    };
    reset();
    const events = ["keydown", "pointerdown", "input"];
    events.forEach((e) => window.addEventListener(e, reset));
    api<Session>("session", undefined, controller.signal)
      .then(({ state, ...info }) => {
        if (!controller.signal.aborted) {
          setMeta(info);
          set(state);
          wait("");
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          fail(
            inColab()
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
  async function run(label: string, work: () => Promise<void>) {
    if (busy) return;
    wait(label);
    fail("");
    try {
      await work();
    } catch (e) {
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
        set(
          meta?.hosted
            ? update(s, action, value)
            : await api<Report | null>(action, data),
        );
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
                {meta?.model
                  ? inColab()
                    ? "Colab · Qwen ready"
                    : "Qwen ready"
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
                    {meta.model
                      ? "Qwen is connected. Start a new analysis for AI feedback."
                      : "Practice uses catalog keywords and self-check rubrics."}
                  </p>
                  <p>
                    Skill match measures requirements mentioned in the CV.
                    Keywords can include optional or negated skills.
                  </p>
                  {inColab() ? (
                    <p>
                      CVs, PDFs and answers go to this notebook. Keep the
                      runtime and output open. Clear the session before sharing.
                      Exports include answers.
                    </p>
                  ) : (
                    <>
                      {meta.hosted && (
                        <>
                          <h4>Connect with Google Colab</h4>
                          <p>
                            Select a T4 GPU and run all cells. Use the Aurum
                            dashboard in the final cell or open its separate
                            tab. Check for “Colab · Qwen ready” before starting
                            a new analysis.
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
                        Analysis inputs go to the server. Hosted progress resets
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
