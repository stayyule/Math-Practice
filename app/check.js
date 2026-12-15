/* Answer checker shared by the iPad page (window.AMCheck) and node tests (module.exports).
   Mirrors tools/validate_set.py: fraction `simplest` = equal value AND lowest terms,
   `exact` = same numerator/denominator as the key, `equivalent` = equal value. */
(function (root) {
  "use strict";

  function toAscii(s) {
    return String(s)
      .replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFF10 + 48))
      .replace(/／/g, "/").replace(/，/g, ",").replace(/．/g, ".");
  }

  // Trim, full-width -> ASCII, spaces around "/", thousands commas and leading zeros in whole numbers.
  function normalize(raw) {
    if (raw == null || typeof raw !== "string") return "";
    let s = toAscii(raw).trim().replace(/\s*\/\s*/g, "/");
    if (/^\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, "");
    if (/^\d+$/.test(s)) s = s.replace(/^0+(?=\d)/, "");
    return s;
  }

  function parseInteger(raw) {
    const s = normalize(raw);
    return /^\d+$/.test(s) ? BigInt(s) : null;
  }

  function parseDecimal(raw) {
    const s = normalize(raw);
    const m = /^(\d*)(?:\.(\d+))?$/.exec(s);
    if (!m || (m[1] === "" && m[2] === undefined)) return null;
    const frac = (m[2] || "").replace(/0+$/, "");
    return (m[1].replace(/^0+(?=\d)/, "") || "0") + (frac ? "." + frac : "");
  }

  function gcd(a, b) { while (b) { [a, b] = [b, a % b]; } return a; }

  // student fraction parts -> {n, d} or null
  function fracFrom(num, den) {
    const n = parseInteger(num), d = parseInteger(den);
    return n === null || d === null || d === 0n ? null : { n, d };
  }
  function fracKey(s) {
    const m = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(s);
    return m ? { n: BigInt(m[1]), d: BigInt(m[2]) } : null;
  }
  function fracMatch(got, key, match) {
    if (!got || !key) return false;
    if (match === "exact") return got.n === key.n && got.d === key.d;
    if (got.n * key.d !== key.n * got.d) return false;
    return match === "equivalent" ? true : gcd(got.n, got.d) === 1n;
  }

  function answerOf(item) {
    if (item.answer !== undefined) return item.answer;
    if (item.answerB64 !== undefined) {
      const bin = atob(item.answerB64);
      const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    }
    throw new Error("no answer");
  }

  function checkOne(kind, key, raw, match) {
    match = match || "simplest";
    if (kind === "integer") {
      const v = parseInteger(raw);
      return v !== null && v === BigInt(key);
    }
    if (kind === "decimal") {
      const v = parseDecimal(raw);
      return v !== null && v === parseDecimal(String(key));
    }
    if (kind === "remainder") {
      if (!raw || typeof raw !== "object") return false;
      const q = parseInteger(raw.q), r = parseInteger(raw.r);
      return q !== null && r !== null && q === BigInt(key[0]) && r === BigInt(key[1]);
    }
    if (kind === "fraction") {
      let got;
      if (typeof raw === "string") got = fracKey(normalize(raw));
      else if (raw && typeof raw === "object") got = fracFrom(raw.num, raw.den);
      if (got && got.d === 0n) return false;
      return fracMatch(got, fracKey(key), match);
    }
    if (kind === "mixed") {
      if (!raw || typeof raw !== "object") return false;
      const m = /^\s*(\d+)\s+(\d+)\s*\/\s*(\d+)\s*$/.exec(key);
      if (!m) return false;
      // Deliberate: even with match "equivalent" the whole number must equal the key's and the fraction
      // part is compared on its own, so "2 4/3" is wrong for key "2 1/3" (unlike a pure value comparison).
      const whole = parseInteger(raw.whole);
      if (whole === null || whole !== BigInt(m[1])) return false;
      return fracMatch(fracFrom(raw.num, raw.den), { n: BigInt(m[2]), d: BigInt(m[3]) }, match);
    }
    return false;
  }

  function isCorrect(item, raw) {
    try {
      const key = answerOf(item);
      const kind = item.answerType;
      if (kind === "choice") return typeof raw === "string" && raw !== "" && raw === key;
      if (kind === "list") {
        if (typeof raw !== "string") return false;
        const toks = toAscii(raw).split(/[,\s、;；]+/).filter(t => t !== "").map(t => parseInteger(t));
        if (toks.some(t => t === null) || toks.length !== key.length) return false;
        const got = toks.map(Number), want = key.slice();
        if (item.ordered === false) { got.sort((a, b) => a - b); want.sort((a, b) => a - b); }
        return got.every((v, i) => v === want[i]);
      }
      if (kind === "multi") {
        if (!Array.isArray(raw) || !Array.isArray(key) || raw.length !== key.length) return false;
        const parts = item.parts || [];
        return key.every((k, i) => parts[i] && checkOne(parts[i].answerType, k, raw[i], parts[i].match));
      }
      return checkOne(kind, key, raw, item.match);
    } catch (e) {
      return false;
    }
  }

  function simpleText(kind, key, unit) {
    let t;
    if (kind === "remainder") t = key[0] + " R " + key[1];
    else t = String(key);
    return unit ? t + " " + unit : t;
  }

  // Human-readable correct answer, shown after the second wrong try.
  function answerText(item) {
    const key = answerOf(item);
    const kind = item.answerType;
    if (kind === "multi") {
      return (item.parts || []).map((p, i) => (p.label ? p.label + " " : "") + simpleText(p.answerType, key[i], p.unit)).join(";  ");
    }
    if (kind === "list") return key.join(", ");
    if (kind === "choice") return String(key);
    return simpleText(kind, key, item.unit);
  }

  const api = { normalize, isCorrect, answerText };
  root.AMCheck = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
