const P = window.Pentago;
const STORAGE_KEY = "pentagohelper";
const NEXT_MARBLE = { ".": "b", b: "w", w: "." };
const COLOR_CLASS = { b: "", w: "ps-dot--light" };
const WAY = { 1: "clockwise", "-1": "counterclockwise" };
// A curved arrow, clockwise; the counterclockwise one is its mirror image.
const TWIST_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.05-4.95" /><path d="M19 4v4.5h-4.5" /></svg>';

const boardEl = document.getElementById("board");
const twistsEl = document.getElementById("twists");
const statusEl = document.getElementById("status");
const hintEl = document.getElementById("hint");
const undoEl = document.getElementById("undo");
const turnEl = document.getElementById("switch-turn");
const editEl = document.getElementById("edit");
const clearEl = document.getElementById("clear");

let scores = null;    // every move with its score, best first, for the position shown
let pending = -1;     // the square a marble has just gone on, waiting for its twist
let pendingAt = null; // the step it went on in
let played = null;    // the move just tapped in, for animate()
let seen = null;      // the last step drawn, so only a new move is animated
let squares = [];
let blocks = [];
let twistButtons = [];

/* ---------- the position ---------- */

const current = (minnie) => {
  const { state, player } = minnie.getState();
  return { state: P.normalize(state), player: player === 2 ? 2 : 1 };
};

const shown = (minnie) => (minnie.editing ? { state: P.stateFor(minnie.editing.state.b), player: minnie.editing.player } : current(minnie));

/* ---------- the keyboard ---------- */

// Arrow keys go to the next place that can be used, and the keyboard keeps its place when one turns off.
const keys = Playset.grid.keys(boardEl, { cells: () => squares, cols: P.N });

/* ---------- drawing ---------- */

function build() {
  squares = new Array(P.SIZE);
  for (let q = 0; q < 4; q++) {
    const block = document.createElement("div");
    block.className = "block";
    block.dataset.q = q;
    for (let k = 0; k < 9; k++) {
      const i = ((q >= 2 ? 3 : 0) + Math.floor(k / 3)) * P.N + (q % 2 ? 3 : 0) + (k % 3);
      const el = document.createElement("button");
      el.type = "button";
      el.className = "ps-plain square";
      el.dataset.i = i;
      el.innerHTML = '<span class="ps-dot"></span>';
      block.appendChild(el);
      squares[i] = el;
    }
    boardEl.appendChild(block);
    blocks.push(block);
  }
  // The twist buttons, laid out like the blocks they turn.
  for (let q = 0; q < 4; q++) {
    const pair = document.createElement("div");
    pair.className = "twist-pair";
    for (const d of [-1, 1]) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "ps-btn--icon twist" + (d === -1 ? " ccw" : "");
      el.dataset.q = q;
      el.dataset.d = d;
      el.setAttribute("aria-label", `Twist the ${P.BLOCK_NAMES[q]} block ${WAY[d]}`);
      el.innerHTML = TWIST_ICON;
      pair.appendChild(el);
      twistButtons.push(el);
    }
    twistsEl.appendChild(pair);
  }
}

const twistText = (move) => `twist the ${P.BLOCK_NAMES[move.q]} block ${WAY[move.d]}`;

/**
 * The move to show: the best one, or once a marble is down, the best twist for it.
 * The scores list each board a move can lead to once, so a marble's twists are found by the
 * board they make: the same board may be listed under another square.
 */
function suggestion(minnie) {
  if (!scores) return null;
  if (pending < 0) return scores[0];
  const { state, player } = current(minnie);
  const byBoard = new Map(scores.map((entry) => [P.getNextState(state, player, entry.move).state.b, entry]));
  let best = null;
  for (let q = 0; q < 4; q++) {
    for (const d of [1, -1]) {
      const move = { i: pending, q, d };
      const entry = byBoard.get(P.getNextState(state, player, move).state.b);
      if (entry && (!best || entry.score > best.score)) best = { ...entry, move };
    }
  }
  return best;
}

function render(minnie) {
  const { state, player } = shown(minnie);
  const s = P.symbolOf(player);
  const over = P.isOver(state);
  const won = new Set(state.w && state.w !== "draw" ? [].concat(...P.fivesOf(state.b, state.w)) : []);
  const aiTurn = minnie.isAiTurn(); // MinnieMax is choosing its own move
  const best = !minnie.editing && !over ? suggestion(minnie) : null;
  const move = best && best.move;

  // The last move, until the next marble is down.
  const last = minnie.editing || pending >= 0 ? { at: -1, q: -1 } : P.lastMove(minnie.history);

  squares.forEach((el, i) => {
    const marble = i === pending ? s : state.b[i];
    const dot = el.firstChild;
    const ghost = !!move && pending < 0 && move.i === i;
    dot.className = "ps-dot" + (marble !== "." ? " " + COLOR_CLASS[marble] : ghost ? " ps-dot--ghost " + COLOR_CLASS[s] + " is-suggested" : "");
    dot.classList.toggle("is-won", won.has(i));
    dot.classList.toggle("empty", marble === "." && !ghost);
    el.classList.toggle("last", i === last.at);
    el.classList.toggle("pending", i === pending);
    el.classList.toggle("dim", over && won.size > 0 && !won.has(i));
    const open = !over && state.b[i] === ".";
    el.disabled = !minnie.editing && (aiTurn || !(open || i === pending));
    const r = Math.floor(i / P.N) + 1, c = (i % P.N) + 1;
    let label = `Row ${r}, column ${c}: ` + (marble === "." ? "empty" : P.NAMES[marble]);
    if (minnie.editing) label += ", tap to change";
    else if (i === pending) label += ", tap to take it back";
    else if (ghost) label += ", best move";
    else if (i === last.at) label += `, last move${last.q >= 0 ? `, with a twist of the ${P.BLOCK_NAMES[last.q]} block` : ""}`;
    el.setAttribute("aria-label", label);
  });
  const twistBlock = move && move.q >= 0 && (pending < 0 || move.i === pending) ? move.q : -1;
  blocks.forEach((el, q) => {
    el.classList.toggle("last", q === last.q);
    el.classList.toggle("suggested", q === twistBlock);
  });
  twistButtons.forEach((el) => {
    const q = Number(el.dataset.q), d = Number(el.dataset.d);
    el.disabled = !!minnie.editing || over || aiTurn || pending < 0;
    el.classList.toggle("is-suggested", !!move && move.q === q && move.d === d && (pending < 0 || move.i === pending));
  });
  twistsEl.classList.toggle("waiting", pending < 0);

  boardEl.classList.toggle("over", over);
  boardEl.classList.toggle("editing", !!minnie.editing);
  statusEl.classList.toggle("is-over", over);
  if (state.w === "draw") statusEl.textContent = "It's a draw.";
  else if (state.w) statusEl.textContent = `${P.NAMES[state.w]} wins!`;
  else statusEl.innerHTML = `<span class="ps-dot ${COLOR_CLASS[s]}"></span>${P.NAMES[s]} to move`;

  hintEl.textContent = hintText(minnie, player, over, best, !minnie.shouldShowBestMove(), aiTurn);
  undoEl.disabled = !minnie.canUndo();
  turnEl.textContent = P.NAMES[P.symbolOf(P.other(player))] + "'s turn instead";
  editEl.textContent = minnie.editing ? "Done" : "Edit board";
  editEl.disabled = aiTurn;
  turnEl.disabled = aiTurn;
  editEl.classList.toggle("ps-btn--primary", !!minnie.editing);
  clearEl.hidden = !minnie.editing;
  keys.keep();
}

function hintText(minnie, player, over, best, playing, aiTurn) {
  if (minnie.editing) return "Tap a square to change it: empty, black, white. Tap Done when the board matches yours.";
  if (over) return "Undo a move, edit the board or start a new game.";
  if (aiTurn) return `MinnieMax is choosing ${P.NAMES[P.symbolOf(player)]}'s move…`;
  if (playing) return pending >= 0 ? "Now twist a block with one of the arrows. Tap the marble again to take it back." : "Your move: tap a square for your marble.";
  if (!scores) return pending >= 0 ? "Now twist a block." : "Thinking…";
  if (!best) return "";
  const me = P.NAMES[P.symbolOf(player)];
  const them = P.NAMES[P.symbolOf(P.other(player))];
  const { outcome, moves } = MinnieMax.readScore(best, P.WIN);
  const mine = Math.ceil(moves / 2);
  const m = best.move;
  if (pending >= 0) {
    const tail = " Tap the marble again to take it back.";
    if (outcome === "win") return `Now ${twistText(m)} (ringed): ${me} can force a win.` + tail;
    if (outcome === "lose") return `Now twist a block. ${them} can force a win after any twist here; the ringed one holds out longest.` + tail;
    return `Now twist a block. The best twist for this marble: ${twistText(m)} (ringed).` + tail;
  }
  if (m.q === -1) return `${me} wins by putting a marble on the ringed square.`;
  if (outcome === "win") return mine === 1 ? `${me} wins: the ringed square, then ${twistText(m)}.` : `Best move: the ringed square, then ${twistText(m)}. ${me} can force a win in ${mine} moves.`;
  if (outcome === "lose") return `${them} can force a win from here. The ringed move holds out longest: the ringed square, then ${twistText(m)}.`;
  return `Best move, looking ${best.depth === 1 ? "1 move" : `${best.depth} moves`} ahead: the ringed square, then ${twistText(m)}.`;
}

/* ---------- showing a move happen ---------- */

/** How many times normal speed to play: the switch in the header (speed.js, shared by all the apps). */
const rate = () => window.AnimationSpeed?.rate() ?? 1;
let moving = []; // the animations running now

/** Stop what's playing: the board is up to date already, so it's just drawn as it is. */
function stopMoving() {
  moving.forEach((a) => a.cancel());
  moving = [];
}

/**
 * Show the last move happening: the marble lands (yours is down already), then the block turns.
 * The board underneath is already up to date, so the block starts a quarter turn back, which looks
 * just like the board before the twist. Only for a new move, not for Undo, editing or a reload.
 */
function animate(minnie) {
  const { history } = minnie;
  const now = history[history.length - 1], before = history[history.length - 2];
  minnie.minMoveTime = 800 / rate(); // MinnieMax's next move waits for this one to play out
  if (now === seen) return; // only a setting changed
  const isNew = !!before && before === seen;
  const mine = played;
  seen = now;
  played = null;
  stopMoving();
  if (!isNew || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const move = mine || P.moveBetween(before, now);
  if (!move) return; // the board was edited, or the turn handed over
  const run = (el, frames, options) => {
    const a = el.animate(frames, options);
    a.playbackRate = rate();
    moving.push(a);
  };
  const LAND = mine ? 0 : 260, TURN = 480;
  if (!mine) {
    // Where the marble is now: the twist may have carried it along.
    const at = move.q < 0 ? move.i : P.TWIST[move.q][move.d].indexOf(move.i);
    run(squares[at].firstChild, [{ transform: "scale(1.5)", opacity: 0 }, { transform: "none" }], { duration: LAND - 60, easing: "ease-in" });
  }
  if (move.q < 0) return; // a marble that wins on its own: no twist
  const turn = (deg, scale) => ({ transform: `rotate(${deg * move.d}deg) scale(${scale})`, zIndex: 1 });
  // A little smaller halfway, so the corners clear the blocks beside it.
  run(blocks[move.q], [turn(-90, 1), turn(-45, 0.9), turn(0, 1)], { delay: LAND, duration: TURN, easing: "ease-in-out", fill: "backwards" });
}

/* ---------- thinking ---------- */

function think(minnie) {
  scores = null;
  render(minnie);
  minnie.getSuggestions().then((moves) => {
    if (!moves) return; // nothing to show, or the board has changed since
    scores = moves;
    render(minnie);
  });
}

/* ---------- moves and tools ---------- */

function play(minnie, move) {
  const { state, player } = current(minnie);
  if (minnie.editing || minnie.isAiTurn() || !P.isLegal(state, player, move)) return false;
  pending = -1;
  played = move;
  const next = P.getNextState(state, player, move);
  minnie.pushState(next.state, next.player); // onChange thinks about the new board
  return true;
}

function tapSquare(minnie, i) {
  if (minnie.editing) {
    minnie.editing.state.b = P.place(minnie.editing.state.b, i, NEXT_MARBLE[minnie.editing.state.b[i]]);
    return render(minnie);
  }
  const { state, player } = current(minnie);
  if (P.isOver(state) || minnie.isAiTurn()) return;
  if (i === pending) pending = -1;
  else if (state.b[i] === ".") {
    // A marble that makes five wins at once, with no twist.
    if (P.makesFive(P.place(state.b, i, P.symbolOf(player)), i)) return play(minnie, { i, q: -1, d: 0 });
    pending = i;
    pendingAt = minnie.getState();
  } else return;
  render(minnie);
}

function tapTwist(minnie, el) {
  if (pending < 0) return;
  play(minnie, { i: pending, q: Number(el.dataset.q), d: Number(el.dataset.d) });
}

/** Hand the turn to the other player without moving anything. */
function switchTurn(minnie) {
  pending = -1;
  minnie.switchTurn();
}

function startEditing(minnie) {
  pending = -1;
  minnie.startEditing();
}

/** Keep the edited board as a new step, so Undo brings back the old one. */
function stopEditing(minnie) {
  minnie.stopEditing(shown(minnie).state);
}

build();

new MinnieMax({
  el: document.querySelector(".minniemax"),
  localStorageKey: STORAGE_KEY,
  forceHighlight: "This helper is for finding good moves. It isn't a replacement for Pentago, so the best move always shows. To play without it, get the real game.",
  initialState: P.initialState(),
  getMoves: ({ state, player }) => P.getMoves(state, player),
  getNextState: ({ state, player, move }) => P.getNextState(state, player, move),
  getStateScore: ({ state, player, movesRemaining }) => P.getStateScore(state, player, movesRemaining),
  isGameOver: ({ state }) => P.isOver(state),
  getStateKey: ({ state, player }) => state.b + player,
  isValidState: ({ state }) => !!state && P.normalize(state).b === state.b,
  onChange: ({ minnie }) => {
    // A new step (a move, Undo, New Game) takes back a marble waiting for its twist. Ticking
    // Highlight best move or changing a row keeps it, unless MinnieMax now plays this side.
    if (minnie.getState() !== pendingAt || minnie.isAiTurn()) pending = -1;
    think(minnie);
    animate(minnie);
  },
  onReady: ({ minnie }) => {
    boardEl.addEventListener("click", (e) => {
      const square = e.target.closest(".square");
      if (square) tapSquare(minnie, Number(square.dataset.i));
    });
    twistsEl.addEventListener("click", (e) => {
      const el = e.target.closest(".twist");
      if (el && !el.disabled) tapTwist(minnie, el);
    });
    undoEl.addEventListener("click", () => minnie.undo());
    turnEl.addEventListener("click", () => switchTurn(minnie));
    editEl.addEventListener("click", stopMoving);
    editEl.addEventListener("click", () => (minnie.editing ? stopEditing(minnie) : startEditing(minnie)));
    clearEl.addEventListener("click", () => {
      if (!minnie.editing) return;
      minnie.editing.state.b = P.initialState().b;
      render(minnie);
    });
    window.PentagoApp = {
      minnie, play,
      get scores() { return scores; },
      get editing() { return !!minnie.editing; },
      get pending() { return pending; },
    };
  },
});
