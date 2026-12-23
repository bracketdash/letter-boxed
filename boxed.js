/* Letter Boxed Solver: the rules and the search. Works in a page (window.LetterBoxed) and in Node.

   A puzzle is twelve different letters, three on each side of a square, given as one
   string side by side: the top, then the right, the bottom and the left. Words have 3
   letters or more, no two letters in a row come from the same side, each word starts
   with the last letter of the one before, and together they use all twelve letters. */
(function (root) {
  "use strict";

  const Words = (root.Playset && root.Playset.words) || require("playset-words");
  const Random = (root.Playset && root.Playset.random) || require("playset/utils").random;

  const SIZE = 12;
  const SIDE = 3; // letters on a side
  const MIN = 3;
  const MOST = 60; // answers to list
  const A = 97; // "a"
  const RARE = 1e6; // the rank of a word that isn't on the common list

  /** A bit for each letter a word uses: a is 1, b is 2, c is 4 and so on. */
  function mask(word) {
    let m = 0;
    for (let i = 0; i < word.length; i++) m |= 1 << (word.charCodeAt(i) - A);
    return m;
  }

  /** The letters a typed text gives: lowercase a to z only, at most twelve. Repeats are kept, so the page can point them out. */
  function cleanLetters(text) {
    return String(text || "").toLowerCase().replace(/[^a-z]/g, "").slice(0, SIZE);
  }

  /** The letters that appear more than once, for marking them on the board. */
  function repeats(letters) {
    return [...new Set([...letters].filter((c, i) => letters.indexOf(c) !== i))];
  }

  /* ---------- the dictionary ----------
     ENABLE (no names, no hyphens) is the list of possible words. The common list runs
     from the most used word down, so a word's place in it says how well known it is. */
  let dict = null;
  function dictionary() {
    if (dict) return dict;
    const rank = new Map(Words.list("common").map((w, i) => [w, i]));
    const words = Words.list("enable").filter((w) => w.length >= MIN && !/(.)\1/.test(w)); // a double letter never fits
    dict = words.map((word) => ({ word, mask: mask(word), rank: rank.has(word) ? rank.get(word) : RARE }));
    return dict;
  }

  /** Can this word be drawn on the box? */
  function fits(letters, word) {
    let last = -1;
    for (const c of word) {
      const at = letters.indexOf(c);
      if (at < 0) return false;
      const side = Math.floor(at / SIDE);
      if (side === last) return false;
      last = side;
    }
    return word.length >= MIN;
  }

  /** Every word that can be drawn: [{ word, mask, rank }]. */
  function playable(letters) {
    const all = mask(letters);
    return dictionary().filter((w) => !(w.mask & ~all) && fits(letters, w.word));
  }

  /**
   * The ways to use all twelve letters: { words, answers, rare }. `answers` are made of
   * common words, in the fewest words that work (up to `most`), the best known first; `rare`
   * are the ones as short, or shorter, that need a rarer word. Each is { words, common }.
   */
  function solve(letters, most = 5) {
    letters = cleanLetters(letters);
    if (letters.length !== SIZE || repeats(letters).length) return { words: 0, answers: [], rare: [] };
    const all = mask(letters);
    const every = playable(letters);
    const common = every.filter((w) => w.rank < RARE);
    const answers = shortest(common, all, most);
    const limit = answers.length ? answers[0].length : most;
    const rare = [];
    for (let n = 1; n <= Math.min(limit, 2) && !rare.length; n++) {
      rare.push(...chains(every, all, n).filter((c) => c.some((w) => w.rank === RARE)));
    }
    // Only when no common words do it is a longer answer in rare words any use.
    if (!answers.length && !rare.length) rare.push(...shortest(every, all, most));
    const tidy = (list) => sort(list).slice(0, MOST).map((c) => ({ words: c.map((w) => w.word), common: c.every((w) => w.rank < RARE) }));
    return { words: every.length, answers: tidy(answers), rare: tidy(rare) };
  }

  /** The answers with the fewest words. */
  function shortest(list, all, most) {
    for (let n = 1; n <= most; n++) {
      const found = chains(list, all, n);
      if (found.length) return found;
    }
    return [];
  }

  /**
   * Every chain of exactly `n` words that uses all the letters. Past two words there are
   * too many to want, so of the words with the same letters, first and last, only the best known is tried,
   * and it stops at the first few hundred.
   */
  function chains(list, all, n) {
    const starting = {};
    if (n > 2) {
      const best = new Map();
      for (const w of list) {
        const key = w.word[0] + w.word[w.word.length - 1] + w.mask;
        if (!best.has(key) || best.get(key).rank > w.rank) best.set(key, w);
      }
      list = [...best.values()].sort((a, b) => a.rank - b.rank);
    }
    for (const w of list) (starting[w.word[0]] = starting[w.word[0]] || []).push(w);
    // The letters any one word can add at most, to stop a chain that can't finish.
    const size = (m) => { let k = 0; for (; m; m &= m - 1) k++; return k; };
    const longest = Math.max(0, ...list.map((w) => size(w.mask)));
    const out = [];
    const enough = n > 2 ? 400 : Infinity;
    // Reaching the same letters and last letter with as many words to go fails the same way each time.
    const dead = new Set();
    (function add(chain, used, from) {
      const left = n - chain.length;
      if (!left) { if (used === all) { out.push(chain); return true; } return false; }
      if (size(all & ~used) > left * longest) return false;
      const key = `${used}${from}${left}`;
      if (dead.has(key)) return false;
      let any = false;
      for (const w of from ? starting[from] || [] : list) {
        if (out.length >= enough) return true;
        if (left === 1 && (used | w.mask) !== all) continue;
        if (add([...chain, w], used | w.mask, w.word[w.word.length - 1])) any = true;
      }
      if (!any) dead.add(key);
      return any;
    })([], 0, "");
    return out;
  }

  /** Best known first: by the least used word in it, then by how few letters it takes. */
  function sort(list) {
    const key = (c) => [Math.max(...c.map((w) => w.rank)), c.reduce((s, w) => s + w.word.length, 0), c.map((w) => w.word).join(" ")];
    return list.map((c) => [key(c), c])
      .sort(([a], [b]) => a[0] - b[0] || a[1] - b[1] || (a[2] < b[2] ? -1 : 1))
      .map(([, c]) => c);
  }

  /**
   * A random puzzle: two well-known words that chain together and have twelve different
   * letters between them, with the letters shared out so that both can be drawn. Returns
   * the letters, or "" if it couldn't find one.
   */
  function randomPuzzle(rng = Math.random, last = "") {
    const list = dictionary().filter((w) => w.rank < 12000 && w.word.length >= 5);
    const starting = {};
    for (const w of list) (starting[w.word[0]] = starting[w.word[0]] || []).push(w);
    const size = (m) => { let k = 0; for (; m; m &= m - 1) k++; return k; };
    for (let tries = 0; tries < 2000; tries++) {
      const a = Random.pick(list, rng);
      const seconds = (starting[a.word[a.word.length - 1]] || []).filter((b) => size(a.mask | b.mask) === SIZE);
      if (!seconds.length) continue;
      const letters = share([a.word, Random.pick(seconds, rng).word], rng);
      if (letters && letters !== last) return letters;
    }
    return "";
  }

  /** Put the letters of some words on four sides, with no two that follow each other on the same one. "" if they won't go. */
  function share(words, rng) {
    const next = {};
    for (const w of words) for (let i = 0; i < w.length; i++) {
      next[w[i]] = next[w[i]] || new Set();
      if (i) { next[w[i]].add(w[i - 1]); next[w[i - 1]].add(w[i]); }
    }
    // The letters with the most neighbors are the hardest to place, so they go first.
    const order = Random.shuffle(Object.keys(next), rng).sort((a, b) => next[b].size - next[a].size);
    const sides = [[], [], [], []];
    const placed = (function put(i) {
      if (i === order.length) return true;
      for (const side of Random.shuffle([0, 1, 2, 3], rng)) {
        if (sides[side].length === SIDE || sides[side].some((c) => next[order[i]].has(c))) continue;
        sides[side].push(order[i]);
        if (put(i + 1)) return true;
        sides[side].pop();
      }
      return false;
    })(0);
    return placed ? sides.map((s) => Random.shuffle(s, rng).join("")).join("") : "";
  }

  /** A saved game: { cells (twelve letters or ""), pick (the answer drawn, as text) }, whatever was stored. */
  function normalize(saved) {
    const s = saved && typeof saved === "object" ? saved : {};
    const cells = Array.isArray(s.cells) ? s.cells : [];
    return {
      cells: Array.from({ length: SIZE }, (_, i) => (typeof cells[i] === "string" && /^[a-z]$/.test(cells[i]) ? cells[i] : "")),
      pick: typeof s.pick === "string" ? s.pick.slice(0, 100) : "",
    };
  }

  const api = { SIZE, SIDE, MIN, MOST, mask, cleanLetters, repeats, fits, playable, solve, randomPuzzle, normalize };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.LetterBoxed = api;
})(typeof window !== "undefined" ? window : this);
