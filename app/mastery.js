/* Auto-check for the student skill map. Pure: decides which map spots this device's own practice results
   already show as learned. Nothing is sent anywhere; the map page reads results from this browser's localStorage. */
(function (root) {
  "use strict";

  var MIN_ANSWERED = 3;   // a spot needs at least this many checked questions...
  var MIN_SHARE = 0.8;    // ...and at least this share of them right

  // sets: [{id, items:[{n, node}]}]; results(id) -> {n: true|false} (only questions that were checked), or null
  function analyze(sets, results) {
    var seen = {}, right = {};
    (sets || []).forEach(function (set) {
      var res = results(set.id);
      if (!res) return;
      (set.items || []).forEach(function (it) {
        var r = res[it.n];
        if (r !== true && r !== false) return;
        seen[it.node] = (seen[it.node] || 0) + 1;
        if (r) right[it.node] = (right[it.node] || 0) + 1;
      });
    });
    return Object.keys(seen).filter(function (id) {
      return seen[id] >= MIN_ANSWERED && (right[id] || 0) / seen[id] >= MIN_SHARE;
    });
  }

  var api = { analyze: analyze, MIN_ANSWERED: MIN_ANSWERED, MIN_SHARE: MIN_SHARE };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AMMastery = api;
})(typeof window !== "undefined" ? window : globalThis);
