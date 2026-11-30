export const STORAGE_KEY = 'dividing-doctrines.curiosity.v1';
export function emptyState() {
  return { version: 1, responses: {}, asked: [], confirmations: {}, variants: {}, bookmark: null };
}
const record = x => x && typeof x === 'object' && !Array.isArray(x);
export function decodeState(raw) {
  if (!raw) return emptyState();
  const value = JSON.parse(raw);
  if (value?.version !== 1 || !record(value.responses) || !Array.isArray(value.asked) ||
      !record(value.confirmations) || !record(value.variants)) throw Error('Unreadable progress');
  for (const entry of Object.values(value.responses)) {
    if (!record(entry) || !Array.isArray(entry.choices) || !Array.isArray(entry.history)) throw Error('Unreadable response');
  }
  return value;
}
export function openProgress(storage, warn = () => {}) {
  let state = emptyState(), locked = false;
  function refresh() {
    try { state = decodeState(storage.getItem(STORAGE_KEY)); locked = false; }
    catch { locked = true; warn('Saved progress could not be read. This visit can continue in memory. Reset in Reflections to start a new saved record.'); }
    return state;
  }
  refresh();
  return {
    get state() { return state; },
    refresh,
    update(change) {
      if (!locked) refresh();
      change(state);
      if (!locked) try { storage.setItem(STORAGE_KEY, JSON.stringify(state)); }
      catch { locked = true; warn('This browser could not save progress. Your responses are available for this visit.'); }
      return state;
    },
    reset() {
      try { storage.removeItem(STORAGE_KEY); locked = false; }
      catch { warn('The browser could not clear saved progress.'); return false; }
      state = emptyState(); return true;
    }
  };
}
