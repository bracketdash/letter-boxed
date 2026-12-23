// Letter Boxed Solver checks. Run with: npm test, or node tests/boxed.test.js
"use strict";
const B = require("../boxed.js");
const W = require("anna-gram");
const Random = require("playset/utils").random;
const { check, eq, section, done } = require("./check.js").suite();

const ENABLE = W.list("enable").filter((w) => !W.isRude(w)); // rude words are left out
const COMMON = new Set(W.list("common"));

/** The words the rules allow, written out plainly. */
function brute(letters) {
  const side = Object.fromEntries([...letters].map((c, i) => [c, i / 3 | 0]));
  return ENABLE.filter((w) => w.length >= 3 && [...w].every((c, i) => c in side && (!i || side[c] !== side[w[i - 1]])));
}
const uses = (words, letters) => [...letters].every((c) => words.join("").includes(c));
const chained = (words) => words.every((w, i) => !i || w[0] === words[i - 1].at(-1));

section("letters", () => {
  eq("typed letters: lowercase a to z, at most twelve", ["TaIl", " t-a i ", "abcdefghijklmno", "", null].map(B.cleanLetters), ["tail", "tai", "abcdefghijkl", "", ""]);
  eq("letters typed twice are pointed out", B.repeats("abcabd"), ["a", "b"]);
  eq("words: no letter twice in a row, no two from one side, all on the box",
    ["adg", "abd", "add", "ad", "adz", "gadj"].map((w) => B.fits("abcdefghijkl", w)), [true, false, false, false, false, true]);
});

const rng = Random.seeded("letter boxed");
const puzzles = [];
for (let i = 0; i < 12; i++) puzzles.push(B.randomPuzzle(rng, puzzles[i - 1]));

section("random puzzles", () => {
  check("twelve different letters each", puzzles.every((p) => p.length === 12 && !B.repeats(p).length), puzzles);
  check("each can be done in two common words or fewer", puzzles.every((p) => { const s = B.solve(p); return s.answers.length && s.answers[0].words.length <= 2; }));
  eq("the same seed gives the same puzzle", B.randomPuzzle(Random.seeded("x")), B.randomPuzzle(Random.seeded("x")));
});

section("rude words", () => {
  eq("never one of the words", ["shoctiaunkrp", ...puzzles].flatMap((p) => B.playable(p)).map((w) => w.word).filter(W.isRude), []);
});

section("the answers match the rules", () => {
  for (const p of puzzles.slice(0, 6)) {
    const words = brute(p), s = B.solve(p);
    eq(`${p}: exactly the words the rules allow`, B.playable(p).map((w) => w.word).sort(), words.slice().sort());
    const common = words.filter((w) => COMMON.has(w));
    const ones = common.filter((w) => uses([w], p)).length;
    const twos = common.flatMap((a) => common.filter((b) => a.at(-1) === b[0] && uses([a, b], p))).length;
    eq(`${p}: every way in the fewest common words`, s.answers.length, Math.min(B.MOST, ones || twos));
  }
  let slowest = 0;
  const bad = [];
  for (let i = 0; i < 40; i++) {
    // Any letters at all, with a few vowels so there's something to find.
    const p = Random.shuffle([...Random.sample([..."aeiou"], 3, rng), ...Random.sample([..."bcdfghjklmnpqrstvwxyz"], 9, rng)], rng).join("");
    const start = Date.now(), s = B.solve(p);
    if (i) slowest = Math.max(slowest, Date.now() - start);
    for (const a of [...s.answers, ...s.rare]) if (!uses(a.words, p) || !chained(a.words) || !a.words.every((w) => B.fits(p, w))) bad.push([p, a.words]);
    if (!s.answers.every((a) => a.common) || s.rare.some((a) => a.common)) bad.push(p);
  }
  eq("40 random boxes: every answer follows the rules", bad, []);
  check("each in under a second", slowest < 1000, `${slowest} ms`);
  console.log(`  slowest: ${slowest} ms`);
  eq("letters given twice, or too few: no answers", [B.solve("abcabcabcabc").answers, B.solve("abc").answers], [[], []]);
});

section("saves", () => {
  const blank = { cells: Array(12).fill(""), pick: "" };
  for (const junk of [null, 7, "x", [], { cells: "abc", pick: 4 }, { cells: [1, null, "AB", "é"] }]) eq(`${JSON.stringify(junk)} is a fresh box`, B.normalize(junk), blank);
  eq("a good one comes back", B.normalize({ cells: [..."abcdefghijkl"], pick: "a b" }), { cells: [..."abcdefghijkl"], pick: "a b" });
});

done();
