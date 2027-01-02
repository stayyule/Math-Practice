/* Shared practice log: one localStorage key read/written by every site on this origin
   (window.PracticeLog) and by node tests (module.exports). Dates are local calendar
   strings, never ms arithmetic across days. */
(function (root) {
  "use strict";

  const KEY = "practice-log.v1";
  const SUBJECTS = ["math", "phonics", "piano"];
  let badRaw = null; // raw value load() found invalid, backed up by the next save()

  function emptyLog() {
    return { version: 1, days: {}, redemptions: [], pinHash: null };
  }
  function store(opts) {
    return (opts && opts.storage) || root.localStorage;
  }
  function pad(n) { return String(n).padStart(2, "0"); }
  function today(now) {
    const d = now || new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function stamp(d) {
    return today(d) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function load(opts) {
    let raw = null;
    try { raw = store(opts).getItem(KEY); } catch (e) { return emptyLog(); }
    if (raw == null) return emptyLog();
    let o = null;
    try { o = JSON.parse(raw); } catch (e) { o = null; }
    const ok = o && typeof o === "object" && !Array.isArray(o) &&
      o.days && typeof o.days === "object" && !Array.isArray(o.days);
    if (!ok) { badRaw = raw; return emptyLog(); }
    if (!Array.isArray(o.redemptions)) o.redemptions = [];
    if (o.pinHash === undefined) o.pinHash = null;
    if (o.version === undefined) o.version = 1;
    return o;
  }

  function save(log, opts) {
    try {
      const s = store(opts);
      if (badRaw !== null) {
        s.setItem(KEY + ".corrupt", badRaw);
        badRaw = null;
      }
      s.setItem(KEY, JSON.stringify(log));
      return true;
    } catch (e) {
      return false;
    }
  }

  function markDone(subject, info, opts) {
    const now = (opts && opts.now) || new Date();
    const log = load(opts);
    const day = today(now);
    const d = log.days[day] || (log.days[day] = {});
    if (d[subject]) return false;
    d[subject] = {
      at: stamp(now),
      source: info && info.source,
      self: info && info.self !== undefined ? info.self : null,
    };
    return save(log, opts);
  }

  function setSelf(subject, self, opts) {
    const now = (opts && opts.now) || new Date();
    const log = load(opts);
    const d = log.days[today(now)];
    if (!d || !d[subject]) return false;
    d[subject].self = self;
    return save(log, opts);
  }

  const api = { KEY, SUBJECTS, load, save, today, markDone, setSelf };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PracticeLog = api;
})(typeof window !== "undefined" ? window : globalThis);
