import { useState } from "react";
import { Icon } from "./Art";
import type { Session } from "../lib/practice";
export function Profile({
  meta,
  initial,
  close,
  submit,
  upload,
  busy,
}: {
  meta: Omit<Session, "state">;
  initial: { role: string; cv: string; jd: string };
  close: () => void;
  submit: (data: typeof initial) => void;
  upload: (file: File, done: (text: string) => void) => void;
  busy: boolean;
}) {
  const custom = !Object.hasOwn(meta.roles, initial.role);
  const [field, setField] = useState(custom ? "Custom title" : "All roles");
  const [role, setRole] = useState(custom ? "Data Analyst" : initial.role);
  const [title, setTitle] = useState(custom ? initial.role : "");
  const [cv, setCV] = useState(initial.cv),
    [jd, setJD] = useState(initial.jd),
    [file, setFile] = useState("");
  const manual = field === "Custom title";
  const options = (group: string) =>
    [...(meta.groups[group] ?? Object.keys(meta.roles))].sort();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit({
          role: manual ? title.trim() : role,
          cv: cv.trim(),
          jd: jd.trim(),
        });
      }}
    >
      <div className="row">
        <h2>New analysis</h2>
        <button
          type="button"
          onClick={close}
          disabled={busy}
          className="round"
          aria-label="Close"
        >
          <Icon name="close" />
        </button>
      </div>
      <p>
        Use redacted or sample data. In Colab mode, your CV and answers go to
        your notebook. {meta.hosted && meta.model
          ? "Online mode sends CV excerpts, role, skills and interview answers to a private Hugging Face Space."
          : "Otherwise the server processes your CV."}
      </p>
      <label htmlFor="field">Career field</label>
      <select
        id="field"
        value={field}
        onChange={(e) => {
          const group = e.target.value;
          setField(group);
          const list = options(group);
          if (!list.includes(role)) setRole(list[0]);
        }}
      >
        {["All roles", ...Object.keys(meta.groups).sort(), "Custom title"].map(
          (g) => (
            <option key={g}>{g}</option>
          ),
        )}
      </select>
      <label htmlFor="role">Target role</label>
      {manual ? (
        <input
          id="role"
          required
          maxLength={100}
          value={title}
          placeholder="Enter your job title"
          onChange={(e) => setTitle(e.target.value)}
        />
      ) : (
        <select
          id="role"
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          {options(field).map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      )}
      <div id="preset">
        {manual
          ? "Include supported skills in your description."
          : meta.roles[role].join(" · ")}
      </div>
      <label htmlFor="cv">CV or experience</label>
      <label className="upload">
        <Icon name="upload" />
        {file || "Upload a searchable PDF · 4 MB max"}
        <input
          type="file"
          id="file"
          disabled={busy}
          accept=".pdf,application/pdf"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f)
              upload(f, (text) => {
                setCV(text);
                setFile(f.name);
              });
          }}
        />
      </label>
      <textarea
        id="cv"
        required
        minLength={20}
        maxLength={30000}
        rows={5}
        disabled={busy}
        value={cv}
        onChange={(e) => setCV(e.target.value)}
        placeholder="Or paste your CV, skills and experience here."
      />
      <label htmlFor="jd">
        Job description ({manual ? "required" : "optional"})
      </label>
      <textarea
        id="jd"
        required={manual}
        rows={3}
        maxLength={5000}
        placeholder="Recognized skills here replace the preset requirements."
        value={jd}
        onChange={(e) => setJD(e.target.value)}
      />
      <details>
        <summary>View supported skills</summary>
        <p>{[...meta.skills].sort().join(" · ")}</p>
      </details>
      <div className="row">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setCV(meta.sample);
            setFile("");
          }}
        >
          Use sample CV
        </button>
        <button className="gold" disabled={busy}>
          Analyze CV <Icon name="arrow" />
        </button>
      </div>
    </form>
  );
}
