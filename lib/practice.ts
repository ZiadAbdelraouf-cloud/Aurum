import type { analyze } from "./coach";
type Answer = {
  skill: string;
  question: string;
  answer: string;
  score: number | null;
  feedback: string;
  review: string[];
};
export type Report = Omit<
  ReturnType<typeof analyze>,
  "question" | "topic" | "done" | "warnings" | "interview" | "average"
> & {
  question: string | null;
  topic: string | null;
  done: string[];
  warnings: string[];
  interview: Answer[];
  average: number | null;
  version?: string;
};
export type Session = {
  roles: Record<string, string[]>;
  groups: Record<string, string[]>;
  skills: string[];
  sample: string;
  model: string | null;
  hosted?: boolean;
  state: Report | null;
};
export type Action = "answer" | "restart" | "task" | "clear";
export function update(
  s: Report | null,
  action: Action,
  value = "",
): Report | null {
  if (action === "clear") return null;
  if (!s) throw Error("Start a new analysis.");
  if (action === "task") {
    if (!s.roadmap.includes(value)) throw Error("Unknown task.");
    return {
      ...s,
      done: s.done.includes(value)
        ? s.done.filter((t) => t !== value)
        : [...s.done, value],
    };
  }
  if (action === "restart") return {
    ...s, interview: [], average: null, roadmap: s.basePlan,
    question: s.cards[0].question, topic: s.cards[0].skill,
  };
  const interview = [...s.interview];
  if (action === "answer") {
    const card = s.cards[interview.length];
    if (!card || !value.trim() || value.length > 2500)
      throw Error("Enter a response of 1–2,500 characters.");
    interview.push({
      skill: card.skill,
      question: card.question,
      answer: value.trim(),
      score: null,
      review: card.criteria,
      feedback: "Compare your answer with these three criteria.",
    });
  }
  const next = s.cards[interview.length];
  const reviewed = s.cards
    .slice(0, interview.length)
    .map((c) => c.skill + " - " + c.task);
  return {
    ...s,
    interview,
    question: next?.question ?? null,
    topic: next?.skill ?? null,
    roadmap: [...new Set([...reviewed, ...s.basePlan])].slice(0, 5),
  };
}
