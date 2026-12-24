# Letter Boxed Solver

Finds the ways to use all twelve letters of a Letter Boxed puzzle in the fewest words, and draws them on the box.

1. Go here: https://bracketdash.github.io/letter-boxed/
2. Type the letters around the box, one side at a time: the top from left to right, the right from top to bottom, then the bottom and the left the same way. Each letter moves you on to the next, and Backspace goes back. You can also paste all twelve at once, such as `RTLNASOKCEIU`.
3. Once the box is full, the answers appear, the best known words first. Tap one to see it drawn: the first word is a solid line, the next is dotted, and so on.

**Random puzzle** makes a new box that can always be done in two common words. The letters and the answer you picked are saved in your browser.

## Which words count

A word has 3 letters or more, never takes two letters in a row from the same side, and starts with the last letter of the word before it.

Words come from the ENABLE word-game list (about 173,000 words, no names), which comes with AnnaGram. The real game leaves out obscure words, so the main list uses only common ones (those among the 46,000 most used). Answers in one or two words that are as short, or shorter, but need a rarer word are tucked away below it: the game may or may not take them. Rude words are left out.

## How it works

Each word is turned into a set of letters once, stored as a number with one bit for each letter. The solver keeps the words that can be drawn on the box, then looks for one that uses all twelve letters. If there isn't one it tries every pair where the second word starts where the first ends, then three words, and so on up to five. Putting two sets together takes one step, so this takes a few hundredths of a second. Answers are put in order by their least used word, so one odd word sends an answer down the list. It shows up to 60 of each kind.

A random puzzle starts from two well-known words that chain together and have twelve different letters between them, then shares the letters out over the four sides so that both words can be drawn.

## Built with

[Playset](https://bracketdash.github.io/playset/) draws the page: its stylesheet, the help window and the light / dark / system switch. Its utils plugin saves the box and shuffles the letters for a random puzzle, and [AnnaGram](https://bracketdash.github.io/anna-gram/), a word library that plugs into Playset, brings the ENABLE list and the `common` list of the most used words. All of it loads from jsDelivr, so the folder is just the page, `app.js` (the page's code), `boxed.js` (the rules, the search and the random puzzles) and `styles.css`. Open `index.html` straight from disk, or see it live.

Tests: `npm install`, then `npm test`. `tests/boxed.test.js` checks the words and the answers against the rules written out plainly over the whole word list, that random boxes only get answers that follow the rules, and the random puzzles. `tests/page.test.js` checks that `index.html` asks for the newest copy of each file. Run `npm run stamp` after changing one, so nobody's browser mixes the new page with an old file it had saved.
