// A small store: one state object, replaced (never changed in place) by
// set(), and a hook that re-renders a component when the part it reads
// changes. Selectors must return something already in the state (or a plain
// value), not a new object each time.

import { useSyncExternalStore } from "react";

export function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    get: () => state,
    set(patch) {
      const next = typeof patch === "function" ? patch(state) : patch;
      if (!next) return;
      let changed = false;
      for (const k of Object.keys(next)) if (next[k] !== state[k]) changed = true;
      if (!changed) return;
      const prev = state;
      state = { ...state, ...next };
      for (const l of [...listeners]) l(state, prev);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function useStore(store, selector) {
  return useSyncExternalStore(store.subscribe, () => selector(store.get()), () => selector(store.get()));
}
