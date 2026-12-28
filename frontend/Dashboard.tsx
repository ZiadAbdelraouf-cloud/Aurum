import { Icon, Wave } from "./Art";
import type { Report, Action } from "../lib/practice";
function Ring({ n }: { n: number }) {
  return (
    <div className="ring">
      <svg viewBox="0 0 220 220" aria-hidden="true">
        <defs>
          <linearGradient
            id="gold"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2="180"
            y2="200"
          >
            <stop stopColor="#fff1bf" />
            <stop offset=".6" stopColor="#f4ca79" />
            <stop offset="1" stopColor="#c78b3c" />
          </linearGradient>
        </defs>
        {Array.from({ length: 100 }, (_, i) => (
          <line
            key={i}
            transform={"rotate(" + i * 3.6 + " 110 110)"}
            x1="110"
            y1="21"
            x2="110"
            y2="8"
            stroke={i < n ? "url(#gold)" : "#393a3b"}
          />
        ))}
        <circle cx="110" cy="110" r="80" stroke="#36332d" strokeWidth="1" />
      </svg>
      <div>
        <strong>
          {n}
          <small>%</small>
        </strong>
        <span>Skill match</span>
      </div>
    </div>
  );
}
function Chips({ list, gaps = false }: { list: string[]; gaps?: boolean }) {
  return (
    <div className="chips">
      {list.length ? (
        list.map((x) => (
          <span key={x} className={gaps ? "chip gap" : "chip met"}>
            {gaps ? <i /> : <Icon name="check" />}
            {x}
          </span>
        ))
      ) : (
        <span className="muted">
          {gaps ? "All requirements matched" : "No matches yet"}
        </span>
      )}
    </div>
  );
}
type Props = {
  s: Report;
  act: (a: Action, value?: string) => void;
  busy: boolean;
};
function Interview({ s, act, busy }: Props) {
  return (
    <>
      <section className="card session">
        <div className="eyebrow">
          <Icon name="mic" />
          {s.role}
        </div>
        {s.question ? (
          <>
            <h4>
              Question {s.interview.length + 1} of {s.count} · {s.topic}
            </h4>
            <h2>{s.question}</h2>
            <form
              key={s.interview.length}
              onSubmit={(e) => {
                e.preventDefault();
                act(
                  "answer",
                  String(new FormData(e.currentTarget).get("answer")).trim(),
                );
              }}
            >
              <textarea
                name="answer"
                required
                disabled={busy}
                aria-label="Your answer"
                rows={7}
                maxLength={2500}
                placeholder="Explain your approach and give an example."
              />
              <div className="row">
                <small>
                  {s.mode === "Practice only"
                    ? "Self-check against the rubric"
                    : "Qwen feedback"}
                </small>
                <button className="gold" disabled={busy}>
                  Submit answer <Icon name="arrow" />
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <h2>Interview complete</h2>
            <p>
              {s.average === null
                ? "Review your answers against the criteria."
                : "Average of graded answers · " + s.average + "/100"}
            </p>
            <button className="gold" onClick={() => act("restart")}>
              Practice again <Icon name="arrow" />
            </button>
          </>
        )}
      </section>
      <section className="card review">
        <h3>
          <Icon name="check" />
          Answer review
        </h3>
        {!s.interview.length && (
          <p>
            After each answer, check the feedback here. Topics that need more
            work move up your roadmap.
          </p>
        )}
        {[...s.interview].reverse().map((a) => (
          <article key={a.skill}>
            <h4>
              {a.skill} · {a.score === null ? "Self-check" : a.score + "/100"}
            </h4>
            <p>{a.feedback}</p>
            {a.review.length > 0 && (
              <>
                <b>Review</b>
                <ul>
                  {a.review.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </>
            )}
            <details>
              <summary>Your answer</summary>
              <p>{a.question}</p>
              <p>{a.answer}</p>
            </details>
          </article>
        ))}
      </section>
    </>
  );
}
export const titles = {
  overview: "Career overview",
  roadmap: "Learning roadmap",
  interview: "Mock interview",
};
export function Dashboard({
  s,
  act,
  busy,
  route,
  edit,
}: { route: keyof typeof titles; edit: (role: string) => void } & Props) {
  const ok = s.requirements.filter((x) => !s.missing_evidence.includes(x)),
    full = route === "roadmap";
  const done = s.roadmap.filter((t) => s.done.includes(t)).length;
  if (route === "interview") return <Interview s={s} act={act} busy={busy} />;
  return (
    <>
      {!full && (
        <>
          <section className="card match">
            <div className="row">
              <div className="eyebrow">
                <Icon name="target" />
                Target role
              </div>
              <button className="quiet" onClick={() => edit(s.role)}>
                Change <Icon name="edit" />
              </button>
            </div>
            <h2>{s.role}</h2>
            <div className="score">
              <Ring n={s.coverage} />
              <div className="breakdown">
                <h4>
                  Matched skills <span>{ok.length}</span>
                </h4>
                <Chips list={ok} />
                <h4>
                  Skills to develop <span>{s.missing_evidence.length}</span>
                </h4>
                <Chips list={s.missing_evidence} gaps />
              </div>
            </div>
          </section>
          <section className="card mock">
            <Wave />
            <div className="eyebrow">
              <Icon name="mic" />
              Interview prep
            </div>
            <h2>Mock interview</h2>
            <p>
              Practice questions tailored to your
              <br />
              target role and skill gaps.
            </p>
            <div className="meta">
              <Icon name="clock" />
              {s.count} {s.count === 1 ? "question" : "questions"}
              <b>·</b>Text responses
            </div>
            <button
              className="gold"
              onClick={() => (location.hash = "interview")}
            >
              {!s.question
                ? "Review"
                : s.interview.length
                  ? "Continue"
                  : "Start"}{" "}
              interview <Icon name="arrow" />
            </button>
          </section>
        </>
      )}
      <section className="card plan">
        <div className="row">
          <h3>
            <Icon name="map" />
            Learning roadmap
          </h3>
          <small>
            {done} / {s.roadmap.length} complete
          </small>
        </div>
        <progress max={s.roadmap.length} value={done} />
        {s.roadmap.slice(0, full ? 5 : 3).map((t) => {
          const [skill, ...task] = t.split(" - "),
            completed = s.done.includes(t);
          return (
            <button
              key={t}
              disabled={busy}
              className={"task " + (completed ? "finished" : "")}
              aria-pressed={completed}
              onClick={() => act("task", t)}
            >
              <span className="box">{completed && <Icon name="check" />}</span>
              <span>
                <strong>{skill}</strong>
                <span>{task.join(" - ")}</span>
              </span>
            </button>
          );
        })}
        {!full && (
          <button className="link" onClick={() => (location.hash = "roadmap")}>
            View roadmap <Icon name="arrow" />
          </button>
        )}
      </section>
      {full ? (
        <section className="card tip">
          <h3>
            <Icon name="spark" />
            CV feedback
          </h3>
          <p>{s.cv_tip}</p>
          <h4>Skills found in your CV</h4>
          <Chips list={s.current} />
        </section>
      ) : (
        <section className="card related">
          <h3>
            <Icon name="brief" />
            Related roles
          </h3>
          {s.related.map((r) => (
            <button className="job" key={r.role} onClick={() => edit(r.role)}>
              <span>{r.role}</span>
              <b>{r.match}%</b>
              <Icon name="up" />
            </button>
          ))}
          {s.related.length ? (
            <small>Based on skills found in your CV</small>
          ) : (
            <p>Add more skills to see related roles.</p>
          )}
        </section>
      )}
    </>
  );
}
