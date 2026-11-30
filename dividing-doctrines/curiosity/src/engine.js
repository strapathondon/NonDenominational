import { sectionKey } from './content.js';

// These keys name clarifications already documented in the bank. The third has
// no authored decision criterion and is deliberately unavailable in the UI.
export const clarifications = {
  futureTribulationAffirmed: { source: 'E7', choices: ['E7/D'], text: 'I affirm a future tribulation.' },
  rationalJustificationNeedsClarification: { source: 'P3.1', choices: ['P3.1/B','P3.1/C'], text: 'I would like to clarify my view of rational justification.' },
  meaningfulCreedSelection: { source: 'P5.4' }
};

export function matches(rule, context) {
  if (rule == null) return false;
  if (typeof rule === 'boolean') return rule;
  const [op, value] = Object.entries(rule)[0];
  switch (op) {
    case 'selectedAny': return value.some(id => context.active[id.split('/')[0]]?.includes(id));
    case 'answered': return Boolean(context.active[value]?.length);
    case 'unasked': return !context.asked.has(value) && !context.active[value]?.length;
    case 'confirmed': return context.confirmed.has(value);
    case 'variant': return context.variants[value.groupId] === value.questionId;
    case 'any': return value.some(child => matches(child, context));
    case 'all': return value.every(child => matches(child, context));
    default: throw Error('Unknown display operator: ' + op);
  }
}

export function toggleChoice(q, previous, id) {
  const choice = q.choices.find(c => c.id === id);
  if (!choice) throw Error('Unknown choice');
  if (q.selection === 'single') return [id];
  if (previous.includes(id)) return previous.filter(value => value !== id);
  if (choice.exclusive) return [id];
  return q.choices.filter(c => !c.exclusive && (c.id === id || previous.includes(c.id))).map(c => c.id);
}
function valid(q, ids) {
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length) return false;
  const choices = q.choices.filter(c => ids.includes(c.id));
  return choices.length === ids.length && (ids.length === 1 || (q.selection === 'multiple' && !choices.some(c => c.exclusive)));
}
const equal = (a,b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((id,i) => id === b[i]);
export function evaluate(book, state) {
  const context = { active: {}, asked: new Set(state.asked), confirmed: new Set(), variants: {} };
  const rows = new Map(), bySet = new Map();
  for (const set of book.sets) {
    for (const group of set.variantGroups || []) {
      const pick = Object.hasOwn(state.variants,group.id) ? state.variants[group.id] : group.selected;
      if (group.members.includes(pick)) context.variants[group.id] = pick;
    }
    const list = [];
    for (const section of set.sections) for (const q of section.questions) {
      const guided = matches(q.display.guided, context);
      const kind = guided ? 'guided' : matches(q.display.optional,context) ? 'optional' : 'inactive';
      const entry = state.responses[q.id];
      const choices = kind !== 'inactive' && valid(q,entry?.choices) ? entry.choices : [];
      const recommended = kind !== 'inactive' && matches(q.recommendWhen,context);
      const row = { q, set, section, kind, choices, recommended, skipped: kind !== 'inactive' && entry?.skipped === true };
      rows.set(q.id,row); list.push(row);
      if (choices.length) {
        context.active[q.id] = choices;
        for (const [key,spec] of Object.entries(clarifications)) {
          if (spec.source === q.id && equal(state.confirmations[key], choices)) context.confirmed.add(key);
        }
      }
    }
    bySet.set(set.id,list);
  }
  return { rows, bySet, ...context };
}
export function available(view, setId, dimension = '') {
  return (view.bySet.get(setId) || []).filter(row => row.kind !== 'inactive' && (!dimension || sectionKey(row.section) === dimension));
}
export function adjacent(view, id, offset, dimension = '') {
  const row = view.rows.get(id);
  if (!row) return null;
  const list = available(view,row.set.id,dimension);
  const index = list.findIndex(r => r.q.id === id);
  return index < 0 ? null : list[index + offset] || null;
}

function clearStaleConfirmations(book,state) {
  const { confirmed } = evaluate(book,state);
  for (const key of Object.keys(state.confirmations)) if (!confirmed.has(key)) delete state.confirmations[key];
}
export function answer(book, state, id, ids, skipped = false) {
  const row = evaluate(book,state).rows.get(id);
  if (!row || row.kind === 'inactive') throw Error('Question is no longer available');
  if (skipped ? ids.length !== 0 : !valid(row.q,ids)) throw Error('Invalid response');
  const choices = row.q.choices.filter(c => ids.includes(c.id)).map(c => c.id);
  const previous = state.responses[id];
  if (!state.asked.includes(id)) state.asked.push(id);
  if (previous && previous.skipped === skipped && equal(previous.choices,choices)) return;
  const history = previous ? [...previous.history,{ choices: previous.choices, skipped: previous.skipped }] : [];
  state.responses[id] = { choices, skipped, history };
  for (const [key,spec] of Object.entries(clarifications)) if (spec.source === id) delete state.confirmations[key];
  clearStaleConfirmations(book,state);
}
export function confirm(book,state,key,enabled) {
  const spec = clarifications[key];
  const choices = evaluate(book,state).active[spec?.source];
  if (!spec?.text || !spec.choices.some(id => choices?.includes(id))) throw Error('Clarification unavailable');
  if (enabled) state.confirmations[key] = [...choices]; else delete state.confirmations[key];
}
export function chooseVariant(book,state,setId,groupId,id) {
  const group = book.categories.get(setId)?.variantGroups?.find(g => g.id === groupId);
  if (!group || (id !== null && !group.members.includes(id))) throw Error('Unknown formulation');
  state.variants[groupId] = id;
  clearStaleConfirmations(book,state);
}

// Only surface uncertainty explicitly voiced in the selected wording. A mixed
// affirmation stays visible in full; this annotation has no routing effect.
export function expressesUncertainty(text) {
  return /\b(unsure|undecided|uncertain|not sure|not settled|no settled view|without a settled view|do not have a settled position|haven[’']t reached a conclusion|do not know|don[’']t know|not studied these closely enough to answer|have not formed (a|an) (view|position))\b/i.test(text);
}

export function summary(rows) {
  const current = rows.filter(r => r.kind !== 'inactive');
  const answered = current.filter(r => r.choices.length);
  return {
    answered, skipped: current.filter(r => r.skipped), open: current.filter(r => !r.skipped && !r.choices.length),
    uncertain: answered.filter(r => r.q.choices.some(c => r.choices.includes(c.id) && expressesUncertainty(c.text))),
    eligible: current.length
  };
}
