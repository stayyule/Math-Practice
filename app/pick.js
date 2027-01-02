/* Deterministic picker for self-practice (window.AMPick, and module.exports for node tests).
   pickItems(items, seed, k): all items when there are no more than k or the seed is "-"/empty;
   otherwise k items chosen by a seeded shuffle, returned in their original order. */
(function (root) {
  "use strict";

  function hash(str) { // FNV-1a
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pickItems(items, seed, k) {
    if (items.length <= k || seed == null || seed === "" || seed === "-") return items.slice();
    const rnd = mulberry32(hash(String(seed)));
    const idx = items.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    return idx.slice(0, k).sort((a, b) => a - b).map(i => items[i]);
  }

  // One class completion per set, ever: only for practice sets, only if a question was actually checked,
  // and never again once state.logged is set (re-rendering the done page, "Look again" and Finish).
  function shouldLogClassDone(state, set) {
    if (!state || !set || set.mode !== "practice") return false;
    if (state.logged) return false;
    return Object.keys(state.tries || {}).length > 0;
  }

  const SELF_COUNT = 10; // questions in one self-practice round (a daily card has exactly this many)
  const api = { pickItems, shouldLogClassDone, SELF_COUNT };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AMPick = api;
})(typeof window !== "undefined" ? window : globalThis);
