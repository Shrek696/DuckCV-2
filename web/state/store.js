// The CV being edited, with undo and redo. Content and design are changed through separate
// functions, so a design change can never touch the text.

const HISTORY_LIMIT = 100;
const TYPING_PAUSE_MS = 900;

// Copies objects and arrays. Strings are shared, so a photo is not duplicated for every undo step.
const copy = (value) => {
  if (Array.isArray(value)) return value.map(copy);
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, copy(v)]));
  return value;
};

export function createStore(initial) {
  let state = initial;
  let undoStack = [];
  let redoStack = [];
  let lastKey = null;
  let lastTime = 0;
  const listeners = new Set();
  const notify = (change) => listeners.forEach((listener) => listener(state, change));

  // `key` groups quick edits of one field, so undo removes a phrase and not one letter.
  function commit(next, { key = null, typing = false } = {}) {
    const now = Date.now();
    const continues = key !== null && key === lastKey && now - lastTime < TYPING_PAUSE_MS;
    if (!continues) {
      undoStack.push(state);
      if (undoStack.length > HISTORY_LIMIT) undoStack.shift();
    }
    redoStack = [];
    lastKey = key;
    lastTime = now;
    state = next;
    notify({ typing });
  }

  function step(from, to) {
    if (!from.length) return false;
    to.push(state);
    state = from.pop();
    lastKey = null;
    notify({ typing: false });
    return true;
  }

  return {
    get: () => state,
    subscribe: (listener) => listeners.add(listener),
    editContent(edit, options) {
      const content = copy(state.content);
      edit(content);
      commit({ ...state, content }, options);
    },
    setDesign(changes, options) {
      commit({ ...state, design: { ...state.design, ...changes } }, options);
    },
    replace(next, options) {
      commit(next, options);
    },
    reset(next) {
      state = next;
      undoStack = [];
      redoStack = [];
      lastKey = null;
      notify({ typing: false });
    },
    undo: () => step(undoStack, redoStack),
    redo: () => step(redoStack, undoStack),
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
  };
}
