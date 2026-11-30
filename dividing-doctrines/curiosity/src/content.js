export function makeBook(sets, manifest, sources, assetBase, palette) {
  const categories = new Map(), questions = new Map(), terms = new Map();
  for (const set of sets) {
    if (categories.has(set.id) || !Object.hasOwn(manifest.categories, set.id)) throw Error('Invalid category ' + set.id);
    categories.set(set.id, set);
    for (const term of set.vocabulary) terms.set(term.id, term);
    for (const section of set.sections) for (const q of section.questions) {
      if (questions.has(q.id)) throw Error('Repeated question ' + q.id);
      questions.set(q.id, { q, section, set });
    }
  }
  return { sets, categories, questions, terms, manifest, sources, assetBase, palette };
}

export async function loadBook(base = new URL('./', document.baseURI)) {
  const snapshot = document.getElementById('local-edition');
  if (snapshot) {
    const {sets, manifest, sources, palette} = JSON.parse(snapshot.textContent);
    return makeBook(sets,manifest,sources,new URL('assets/',base),palette);
  }
  async function json(url) {
    const result = await fetch(url, { credentials: 'same-origin' });
    if (!result.ok) throw Error('Could not load ' + url.pathname);
    return result.json();
  }
  const bank = new URL('question-bank/', base), assets = new URL('assets/', base);
  const [index, manifest, sources] = await Promise.all([json(new URL('index.json', bank)), json(new URL('manifest.json', assets)), json(new URL('vocabulary-sources.json', bank))]);
  const [sets, palette] = await Promise.all([Promise.all(index.sets.map(async entry => {
    const set = await json(new URL(entry.file, bank));
    if (entry.id !== set.id) throw Error('Mismatched question set ' + entry.id);
    return set;
  })), manifest.brand.palette ? json(new URL(manifest.brand.palette, assets)) : null]);
  return makeBook(sets, manifest, sources, assets, palette);
}

export function artwork(book, id) {
  const asset = book.manifest.categories[id];
  const path = asset?.status === 'approved' && (asset.card || asset.emblem);
  return path ? { url: new URL(path, book.assetBase).href, concept: asset.concept || '', card: Boolean(asset.card) } : null;
}

export function inlineSegments(question) {
  const marks = (question.vocabularyLinks || []).filter(link => link.placement === 'inline');
  if (question.draftHover && !marks.some(link => link.anchor === question.draftHover.anchor)) marks.push(question.draftHover);
  const spans = marks.map(link => ({ link, start: question.prompt.indexOf(link.anchor) })).filter(s => s.start >= 0).sort((a,b) => a.start-b.start);
  let cursor = 0;
  const parts = [];
  for (const { link, start } of spans) {
    if (start < cursor) continue;
    parts.push(question.prompt.slice(cursor,start), link);
    cursor = start + link.anchor.length;
  }
  parts.push(question.prompt.slice(cursor));
  return parts;
}
export function citation(book, ref) {
  const source = book.sources.find(s => ref === s.id || ref.startsWith(s.id + ' '));
  return source ? { label: source.title + ref.slice(source.id.length), url: source.url } : { label: ref };
}
export const label = q => q.displayId || q.id;
export const sectionKey = section => String(section.dimensionId ?? 'supplement');
