import catalog from "./catalog.json" with { type: "json" };
type Card = {
  skill: string;
  task: string;
  question: string;
  criteria: string[];
};
type Lookup = Record<string, string[]>;
const roles: Lookup = catalog.roles,
  cards: Record<string, Card> = catalog.cards,
  aliases: Lookup = catalog.aliases;
export function criteriaFor(skill: unknown) {
  return typeof skill === "string" && Object.hasOwn(cards, skill) ? cards[skill].criteria : null;
}
const skills = Object.keys(cards);
const terms = skills.map((skill) => {
  const names = [skill, ...(aliases[skill] ?? [])].map((x) =>
    x.replace(/[.*+?^{}$()|[\]\\]/g, "\\$&"),
  );
  return {
    skill,
    pattern: new RegExp(
      "(?<![\\p{L}\\p{N}_])(?:" + names.join("|") + ")(?![\\p{L}\\p{N}_])",
      "iu",
    ),
  };
});
function mentions(text: string) {
  return terms.filter((t) => t.pattern.test(text)).map((t) => t.skill);
}
export const metadata = {
  roles,
  groups: catalog.groups,
  skills,
  sample: catalog.sample,
  hosted: true,
  model: null,
  state: null,
};
function words(text: string) {
  return new Set(text.toLowerCase().match(/[\p{L}\p{N}_]+/gu));
}
export class InvalidProfile extends Error {}
export function analyze(input: unknown, demo = false) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.keys(input).some((k) => !["role", "cv", "jd"].includes(k))
  )
    throw new InvalidProfile("Invalid profile.");
  function field(value: unknown, min: number, max: number) {
    if (
      typeof value !== "string" ||
      value.trim().length < min ||
      value.length > max
    )
      throw new InvalidProfile("Check the CV, title and description lengths.");
    return value.trim();
  }
  const data = input as Record<string, unknown>;
  const role = field(data.role, 1, 100),
    cv = field(data.cv, 20, 30000),
    jd = field(data.jd === undefined ? "" : data.jd, 0, 5000);
  const requirements = jd
    ? mentions(jd)
    : Object.hasOwn(roles, role)
      ? roles[role]
      : [];
  if (!requirements.length)
    throw new InvalidProfile(
      "Choose a preset role or include supported skills in the description.",
    );
  const current = mentions(cv),
    gaps = requirements.filter((s) => !current.includes(s));
  const related = Object.entries(roles)
    .filter(([name]) => name !== role)
    .map(([role, list]) => ({
      role,
      match:
        (100 * list.filter((s) => current.includes(s)).length) / list.length,
    }))
    .filter((r) => r.match > 0)
    .sort((a, b) => b.match - a.match)
    .slice(0, 3)
    .map((r) => ({ ...r, match: Math.round(r.match) }));
  const query = words([role, jd, ...gaps].join(" "));
  const ranked = requirements
    .map((skill) => {
      const card = cards[skill];
      const relevance = [
        ...words([skill, card.task, card.question].join(" ")),
      ].filter((w) => query.has(w)).length;
      return { card, relevance, gap: Number(gaps.includes(skill)) };
    })
    .sort((a, b) => b.gap - a.gap || b.relevance - a.relevance)
    .map((x) => x.card);
  const queue = ranked.slice(0, 3);
  const roadmap = (gaps.length ? gaps : ranked.map((c) => c.skill))
    .slice(0, 5)
    .map((s) => s + " - " + cards[s].task);
  return {
    role,
    current,
    requirements,
    missing_evidence: gaps,
    related,
    coverage: Math.round(100 * (1 - gaps.length / requirements.length)),
    demo,
    mode: "Practice only",
    suggested_roles: related.map((r) => r.role),
    cv_tip:
      "Add one measurable result and explain your contribution to a project.",
    cards: queue,
    question: queue[0].question,
    topic: queue[0].skill,
    count: queue.length,
    done: [],
    roadmap,
    basePlan: roadmap,
    interview: [],
    warnings: [],
    average: null,
  };
}
