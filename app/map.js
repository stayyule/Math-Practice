/* Student skill map: a winding route, one stage after another.
   Reads the map from <script type="application/json" id="map-data"> (names, stages, prerequisites only).
   Stars the child lights are kept in this browser's localStorage and never leave the device. */
(function () {
  "use strict";
  var raw = document.getElementById("map-data");
  if (!raw) return;
  var D = JSON.parse(raw.textContent);
  var KEY = "skill-map-stars-v1:" + D.subject;
  var COLORS = ["#e4572e", "#f3a712", "#a8c686", "#29b6a8", "#4c8bf5", "#8e6bd1", "#e07bb0", "#7a8b99", "#c9824b", "#5ec1e8"];
  var NS = "http://www.w3.org/2000/svg";
  var byId = {}, col = {}, stars = {}, cur = null;
  D.nodes.forEach(function (n) { byId[n.id] = n; });
  D.strands.forEach(function (s, i) { col[s.id] = COLORS[i % COLORS.length]; });
  try { stars = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { stars = {}; }

  function save() { try { localStorage.setItem(KEY, JSON.stringify(stars)); } catch (e) { /* storage may be unavailable */ } }
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function wrap(text, max) {  // break at spaces; a single word longer than a line keeps its own line
    var lines = [], line = "";
    var words = [];
    text.split(/\s+/).forEach(function (w) {  // "multiplication/division" may break after the slash
      if (w.length > max && w.indexOf("/") > 0) words.push.apply(words, w.replace(/\//g, "/ ").split(" ").filter(Boolean));
      else words.push(w);
    });
    words.forEach(function (w) {
      if (line && (line + " " + w).length > max) { lines.push(line); line = w; }
      else line = line ? line + " " + w : w;
    });
    if (line) lines.push(line);
    return lines;
  }
  function strandName(id) {
    for (var i = 0; i < D.strands.length; i++) if (D.strands[i].id === id) return D.strands[i].name;
    return id;
  }

  // legend
  var legend = document.getElementById("legend");
  D.strands.forEach(function (s) {
    var sp = document.createElement("span");
    var dot = document.createElement("i");
    dot.style.background = col[s.id];
    sp.appendChild(dot);
    sp.appendChild(document.createTextNode(s.name));
    legend.appendChild(sp);
  });

  // route
  var svg = document.getElementById("map");
  var y = 20;
  D.levels.forEach(function (lv, li) {
    var ns = D.nodes.filter(function (n) { return n.level === lv.id; });
    if (!ns.length) return;
    var STEP = ns.length > 14 ? 66 : 78;
    el("rect", { x: 10, y: y, width: 340, height: 34, rx: 10, fill: "#233a63" }, svg);
    var tx = el("text", { x: 24, y: y + 23, fill: "#ffd54a", "font-size": 15, "font-weight": 700 }, svg);
    tx.textContent = D.stageWord + " " + (li + 1) + " \u00b7 " + lv.name;
    y += 60;
    var pts = ns.map(function (n, i) { return { n: n, x: 180 + 95 * Math.sin(i * 1.25 + li), y: y + i * STEP }; });
    var d = pts.map(function (p, i) { return (i ? "L" : "M") + p.x.toFixed(1) + " " + p.y; }).join(" ");
    el("path", { d: d, fill: "none", stroke: "#34507f", "stroke-width": 10, "stroke-linecap": "round", "stroke-linejoin": "round" }, svg);
    el("path", { d: d, fill: "none", stroke: "#12203a", "stroke-width": 2, "stroke-dasharray": "2 8", "stroke-linecap": "round" }, svg);
    pts.forEach(function (p, i) {
      var g = el("g", { "class": "node", "data-id": p.n.id, tabindex: 0, role: "button", "aria-label": p.n.title }, svg);
      if (p.n.challenge) {
        el("rect", { x: p.x - 20, y: p.y - 20, width: 40, height: 40, rx: 8, fill: col[p.n.strand], transform: "rotate(45 " + p.x + " " + p.y + ")" }, g);
      } else {
        el("circle", { cx: p.x, cy: p.y, r: 22, fill: col[p.n.strand] }, g);
      }
      var num = el("text", { x: p.x, y: p.y + 6, "text-anchor": "middle", "font-size": 16, "font-weight": 700, fill: "#0b1426" }, g);
      num.textContent = String(i + 1);
      var side = p.x > 180 ? -1 : 1;
      var tx0 = p.x + side * 32;
      var t = el("text", { x: tx0, y: p.y + 5, "text-anchor": side > 0 ? "start" : "end", "font-size": 12, fill: "#e7ecf6" }, g);
      var room = side > 0 ? 350 - tx0 : tx0 - 10;
      var lines = wrap(p.n.title, Math.max(8, Math.floor(room / 6.3)));
      lines.forEach(function (line, k) {  // the whole title, on as many lines as it needs, centred on the dot
        var ts = el("tspan", { x: tx0, dy: k ? 14 : 5 - 7 * (lines.length - 1) }, t);
        ts.textContent = line;
      });
      t.setAttribute("y", p.y);
      var st = el("text", { "class": "star", x: p.x + 14, y: p.y - 14, "font-size": 20, display: "none" }, g);
      st.textContent = "\u2605";
      g.addEventListener("click", function () { openSheet(p.n); });
      g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openSheet(p.n); } });
    });
    y += ns.length * STEP + 18;
  });
  svg.setAttribute("viewBox", "0 0 360 " + y);

  // sheet
  var sheet = document.getElementById("sheet");
  function openSheet(n) {
    cur = n;
    document.getElementById("sheet-title").textContent = n.title;
    document.getElementById("sheet-blurb").textContent = n.blurb || (strandName(n.strand) + (n.challenge ? " \u00b7 challenge" : ""));
    document.getElementById("sheet-pre").textContent = n.prereqs.length
      ? "Comes after: " + n.prereqs.map(function (p) { return byId[p] ? byId[p].title : p; }).join(" \u00b7 ")
      : "A good place to start";
    document.getElementById("sheet-star").textContent = stars[n.id] ? "Take the star back" : "I learned it!";
    sheet.classList.add("open");
  }
  function closeSheet() { sheet.classList.remove("open"); }
  function paint() {
    var gs = svg.querySelectorAll(".node");
    for (var i = 0; i < gs.length; i++) {
      var id = gs[i].getAttribute("data-id");
      gs[i].classList.toggle("done", !!stars[id]);
      gs[i].querySelector(".star").setAttribute("display", stars[id] ? "inline" : "none");
    }
  }
  document.getElementById("sheet-star").addEventListener("click", function () {
    if (!cur) return;
    if (stars[cur.id]) delete stars[cur.id]; else stars[cur.id] = 1;
    save(); paint(); closeSheet();
  });
  document.getElementById("sheet-close").addEventListener("click", closeSheet);
  // Auto-check (math only): light the spots this device's own practice results already show as learned.
  // It only adds stars, never takes one away, and reads only this browser's saved answers.
  var autoBtn = document.getElementById("auto-stars"), autoMsg = document.getElementById("auto-msg");
  function savedResult(id) {
    try { var s = JSON.parse(localStorage.getItem("am:" + id) || "null"); return s && s.result ? s.result : null; } catch (e) { return null; }
  }
  function getJSON(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); }); }
  if (autoBtn && D.subject === "math" && window.AMMastery && window.fetch) {
    autoBtn.hidden = false;
    autoBtn.addEventListener("click", function () {
      autoBtn.disabled = true; autoMsg.textContent = "Checking\u2026";
      getJSON("../sets/index.json").then(function (idx) {
        var ids = idx.filter(function (e) { return e && e.mode === "practice" && String(e.id).indexOf("class-") === 0 && savedResult(e.id); })
          .map(function (e) { return e.id; });
        return Promise.all(ids.map(function (id) { return getJSON("../sets/" + id + ".json"); }));
      }).then(function (sets) {
        var fresh = window.AMMastery.analyze(sets, savedResult).filter(function (id) { return byId[id] && !stars[id]; });
        fresh.forEach(function (id) { stars[id] = 1; });
        if (fresh.length) { save(); paint(); }
        autoMsg.textContent = fresh.length
          ? "Lit " + fresh.length + " new star" + (fresh.length > 1 ? "s" : "") + "!"
          : "No new stars yet. Keep practicing!";
      }).catch(function () { autoMsg.textContent = "Could not check right now."; })
        .then(function () { autoBtn.disabled = false; });
    });
  }
  document.getElementById("clear-stars").addEventListener("click", function () {
    if (confirm("Clear all stars on this device?")) { stars = {}; save(); paint(); }
  });
  svg.addEventListener("click", function (e) { if (!e.target.closest(".node")) closeSheet(); });
  paint();
})();
