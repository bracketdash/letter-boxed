/* Letter Boxed Solver: the page. The rules and the search live in boxed.js. */
(() => {
  "use strict";
  const B = window.LetterBoxed;
  const STORAGE_KEY = "letterboxed";
  const SIDES = ["Top", "Right", "Bottom", "Left"];
  const PLACES = [["left", "middle", "right"], ["top", "middle", "bottom"], ["left", "middle", "right"], ["top", "middle", "bottom"]];
  const SVG = "http://www.w3.org/2000/svg";

  // Where things go in the 300 x 300 drawing: the dots on the square, the letters outside it.
  const ALONG = [92, 150, 208], NEAR = 58, FAR = 242, OUT = 32;
  const spot = (i, by) => {
    const side = Math.floor(i / B.SIDE), at = ALONG[i % B.SIDE];
    return [[at, NEAR - by], [FAR + by, at], [at, FAR + by], [NEAR - by, at]][side];
  };

  const $ = (id) => document.getElementById(id);
  const el = {
    box: $("box"), lines: $("lines"), dots: $("dots"), random: $("random"), clear: $("clear"), total: $("total"),
    answers: $("answers"), rare: $("rare"), rareTitle: $("rare-title"), rareAnswers: $("rare-answers"),
  };

  let state = B.normalize(Playset.store.read(STORAGE_KEY)); // a broken save starts fresh
  let found = { words: 0, answers: [], rare: [] };
  const save = () => Playset.store.write(STORAGE_KEY, state);
  const plural = (n, one, many = one + "s") => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;
  const textOf = (answer) => answer.words.join(" ");

  /* ---------- the box ---------- */

  const dots = Array.from({ length: B.SIZE }, (_, i) => {
    const dot = document.createElementNS(SVG, "circle"), [x, y] = spot(i, 0);
    dot.setAttribute("cx", x);
    dot.setAttribute("cy", y);
    dot.setAttribute("r", 6);
    el.dots.appendChild(dot);
    return dot;
  });

  const inputs = Array.from({ length: B.SIZE }, (_, i) => {
    const input = document.createElement("input"), [x, y] = spot(i, OUT);
    input.className = "cell";
    input.type = "text";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("autocapitalize", "characters");
    input.setAttribute("autocorrect", "off");
    input.setAttribute("enterkeyhint", "next");
    input.setAttribute("aria-label", `${SIDES[Math.floor(i / B.SIDE)]} side, ${PLACES[Math.floor(i / B.SIDE)][i % B.SIDE]} letter`);
    input.dataset.index = i;
    input.style.setProperty("--x", `${x / 3}%`);
    input.style.setProperty("--y", `${y / 3}%`);
    el.box.appendChild(input);
    return input;
  });

  function paintBox() {
    const twice = B.repeats(state.cells.join(""));
    inputs.forEach((input, i) => {
      const cell = state.cells[i], wrong = !!cell && twice.includes(cell);
      if (input.value !== cell.toUpperCase()) input.value = cell.toUpperCase();
      input.classList.toggle("is-error", wrong);
      input.setAttribute("aria-invalid", wrong);
    });
  }

  function setCells(cells) {
    state = { ...state, cells };
    paintBox();
    solve();
    save();
  }

  /** Put letters in from cell `i` onward; returns the cell after the last one filled. */
  function fill(i, letters) {
    const cells = state.cells.slice();
    let at = i;
    for (const c of letters) {
      if (at >= cells.length) break;
      cells[at++] = c;
    }
    setCells(cells);
    return at;
  }

  function focusCell(i) {
    const input = inputs[Math.max(0, Math.min(inputs.length - 1, i))];
    input.focus();
    input.select();
  }

  el.box.addEventListener("focusin", (e) => { if (e.target.matches(".cell")) e.target.select(); });

  el.box.addEventListener("input", (e) => {
    const input = e.target;
    if (!input.matches(".cell")) return;
    const i = Number(input.dataset.index);
    const letters = B.cleanLetters(input.value);
    // Usually one letter typed over the old one. More than that (autocomplete,
    // or typing fast) runs on into the next cells.
    if (letters.length > 1) {
      const old = state.cells[i];
      // The old letter may still be there, before or after the new one.
      const typed = old && letters[0] === old ? letters.slice(1)
        : old && letters.length === 2 && letters[1] === old ? letters.slice(0, 1) : letters;
      focusCell(fill(i, typed));
      return;
    }
    const cells = state.cells.slice();
    cells[i] = letters;
    setCells(cells);
    if (letters && i + 1 < inputs.length) focusCell(i + 1);
  });

  el.box.addEventListener("paste", (e) => {
    const input = e.target;
    if (!input.matches(".cell")) return;
    const letters = B.cleanLetters((e.clipboardData || window.clipboardData).getData("text"));
    if (!letters) return;
    e.preventDefault();
    // All twelve pasted anywhere fill the whole box, the top first.
    const start = letters.length >= B.SIZE ? 0 : Number(input.dataset.index);
    focusCell(fill(start, letters) - 1);
  });

  el.box.addEventListener("keydown", (e) => {
    const input = e.target;
    if (!input.matches(".cell")) return;
    const i = Number(input.dataset.index);
    if (e.key === "Backspace" && !state.cells[i] && i > 0) {
      e.preventDefault();
      const cells = state.cells.slice();
      cells[i - 1] = "";
      setCells(cells);
      focusCell(i - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const empty = state.cells.indexOf("");
      if (empty >= 0) focusCell(empty);
      else input.blur();
    } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      focusCell(i + (e.key === "ArrowRight" ? 1 : -1));
    }
  });

  el.random.addEventListener("click", () => {
    const letters = B.randomPuzzle(Math.random, state.cells.join(""));
    if (letters) setCells([...letters]);
  });

  el.clear.addEventListener("click", () => {
    setCells(Array(B.SIZE).fill(""));
    focusCell(0);
  });

  /* ---------- the answers ---------- */

  function solve() {
    const letters = state.cells.join("");
    const twice = B.repeats(letters);
    const ready = letters.length === B.SIZE && !twice.length;
    found = ready ? B.solve(letters) : { words: 0, answers: [], rare: [] };
    const { answers, rare } = found, any = [...answers, ...rare];
    // Draw the answer picked last time if it's still one, or else the best.
    if (!any.some((a) => textOf(a) === state.pick)) state = { ...state, pick: any.length ? textOf(any[0]) : "" };

    el.total.classList.toggle("is-waiting", !any.length);
    if (twice.length) el.total.textContent = "Each letter is on the box only once.";
    else if (!ready) el.total.textContent = "Fill in all twelve letters to see the answers.";
    else if (answers.length) {
      const n = answers[0].words.length, many = answers.length >= B.MOST;
      el.total.textContent = `${many ? `The best ${B.MOST} ways` : plural(answers.length, "way")} to do it in ${plural(n, "word")}. Tap one to draw it.`;
    } else if (rare.length) el.total.textContent = "It can't be done with common words alone.";
    else el.total.textContent = "There's no way to do it in five words or fewer.";

    el.answers.hidden = !answers.length;
    el.answers.replaceChildren(...answers.map(item));
    el.rare.hidden = !rare.length;
    el.rare.open = !answers.length && !!rare.length;
    el.rareTitle.textContent = rare.length ? `${rare.length >= B.MOST ? `${B.MOST}` : rare.length} ${rare.length === 1 ? "way" : "ways"} in ${plural(rare[0].words.length, "word")}, using rarer words` : "";
    el.rareAnswers.replaceChildren(...rare.map(item));
    paintPick();
  }

  function item(answer) {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "answer";
    button.dataset.answer = textOf(answer);
    answer.words.forEach((word, i) => {
      if (i) button.insertAdjacentHTML("beforeend", '<span class="next" aria-hidden="true">–</span> ');
      const span = document.createElement("span");
      span.textContent = word;
      button.append(span, " ");
    });
    li.appendChild(button);
    return li;
  }

  /** Mark the picked answer, and draw it on the box. */
  function paintPick() {
    document.querySelectorAll(".answer").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.answer === state.pick)));
    const words = state.pick ? state.pick.split(" ") : [];
    const letters = state.cells;
    el.lines.replaceChildren(...words.map((word) => {
      const line = document.createElementNS(SVG, "polyline");
      line.setAttribute("class", "line");
      line.setAttribute("points", [...word].map((c) => spot(letters.indexOf(c), 0).join()).join(" "));
      return line;
    }));
    dots.forEach((dot, i) => dot.setAttribute("class", "dot" + (letters[i] && state.pick.includes(letters[i]) ? " is-used" : "")));
  }

  for (const list of [el.answers, el.rareAnswers]) {
    list.addEventListener("click", (e) => {
      const button = e.target.closest(".answer");
      if (!button) return;
      state = { ...state, pick: button.dataset.answer };
      paintPick();
      save();
    });
  }

  /* ---------- start ---------- */

  paintBox();
  solve();
  window.LetterBoxedApp = { get state() { return state; }, get found() { return found; } };
})();
