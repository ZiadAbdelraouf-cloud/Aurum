'use strict';
// Hosted mode keeps interview text and task progress in this tab only.
function updatePractice(state, action, data) {
  if (action === 'clear') return null;
  const next = structuredClone(state);
  if (action === 'task') {
    if (!next.roadmap.includes(data.name)) throw Error('Unknown task.');
    const tasks = new Set(next.done);
    if (!tasks.delete(data.name)) tasks.add(data.name);
    next.done = [...tasks];
    return next;
  }
  if (action === 'restart') {
    next.interview = [];
    next.roadmap = [...next.basePlan];
  } else if (action === 'answer') {
    const card = next.cards[next.interview.length];
    if (!card || !data.answer.trim() || data.answer.length > 2500) throw Error('Check answer length.');
    next.interview.push({
      skill:card.skill, question:card.question, answer:data.answer, score:null,
      review:card.criteria, feedback:'Compare your answer with these three criteria.'
    });
    const reviewed = next.cards.slice(0,next.interview.length).map(c=>c.skill+' - '+c.task);
    next.roadmap = [...new Set([...reviewed,...next.basePlan])].slice(0,5);
  }
  const current = next.cards[next.interview.length];
  next.question = current?.question ?? null;
  next.topic = current?.skill ?? null;
  return next;
}
if (typeof module !== 'undefined') module.exports = updatePractice;

