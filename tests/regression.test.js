const C = require("../game-core.js");
const test = require("node:test"),
  assert = require("node:assert/strict");
function deal(order, mode = "vengeance") {
  const s = C.createGame(["Ada", "Ben", "Chloe"], 200, { mode, rng: () => 0 });
  const deck = C.createDeck(mode);
  s.deck = order
    .map((k) => {
      const i = deck.findIndex((c) =>
        typeof k === "number"
          ? c.type === "number" && c.value === k
          : c.type === k,
      );
      assert.ok(i >= 0);
      return deck.splice(i, 1)[0];
    })
    .concat(deck);
  s.discard = [];
  s.phase = "roundSummary";
  s.round = 0;
  s.log = [];
  C.startNextRound(s);
  return s;
}
function hit(s) {
  C.beginTurn(s);
  C.hit(s);
  C.continueAfterReveal(s);
}
test("Just One More twice must honor both forced stays", () => {
  const s = deal([1, 2, 3, "justOneMore", "justOneMore", 4]);
  hit(s);
  C.chooseTarget(s, "p2");
  C.continueAfterReveal(s);
  C.chooseTarget(s, "p3");
  C.continueAfterReveal(s);
  assert.deepEqual(
    s.players.map((p) => p.status),
    ["Active", "Stayed", "Stayed"],
  );
});
test("Flip Four must return queued cards to discard when round ends on a bust", () => {
  const s = deal([1, 2, 3, "flipFour", "minus2", 3]);
  for (let i = 0; i < 2; i++) {
    C.beginTurn(s);
    C.stay(s);
  }
  hit(s);
  C.chooseTarget(s, "p3");
  C.continueAfterReveal(s);
  C.continueAfterReveal(s);
  assert.equal(s.phase, "roundSummary");
  C.startNextRound(s);
  assert.equal(
    s.deck.length +
      s.discard.length +
      s.players.reduce(
        (n, p) => n + p.numberCards.length + p.modifierCards.length,
        0,
      ),
    108,
  );
});
test("Illegal Stay with The Zero must preserve prior Undo", () => {
  const s = deal([1, "zero", 3, 5]);
  hit(s);
  C.beginTurn(s);
  const before = s.undoState.currentPlayerId;
  C.stay(s);
  assert.equal(C.undo(s).currentPlayerId, before);
});
test("Swap giving Ada seven unique numbers and busting Ben must settle once", () => {
  const s = deal([1, 13, 3, 2, 9, 4, 5, 6, 13, "lucky13", "swap"]);
  const [a, b] = s.players;
  function stay() {
    C.beginTurn(s);
    C.stay(s);
  }
  hit(s);
  hit(s);
  stay();
  hit(s);
  stay();
  hit(s);
  hit(s);
  hit(s);
  hit(s);
  hit(s);
  assert.equal(s.phase, "selectCard");
  for (const [p, i] of [
    [a, 5],
    [b, 1],
  ])
    C.chooseCard(s, p.id, "numberCards", p.numberCards[i].id);
  assert.equal(a.flip7, true);
  assert.equal(a.stats.sevens, 1);
  assert.equal(a.stats.best, 55);
  assert.equal(b.stats.busts, 1);
  assert.equal(b.status, "Busted");
  assert.equal(a.totalScore, a.lastRoundScore);
  assert.deepEqual(
    s.players.map((p) => p.totalScore),
    [55, 0, 3],
  );
  assert.equal(
    s.log.filter((e) => e.message.startsWith("Round 1 ended")).length,
    1,
  );
});
test("Classic Flip Three must not lose Freeze on last active player bust", () => {
  const s = deal([1, 2, 3, "flipThree", "freeze", 3], "classic");
  for (let i = 0; i < 2; i++) {
    C.beginTurn(s);
    C.stay(s);
  }
  hit(s);
  C.continueAfterReveal(s);
  C.continueAfterReveal(s);
  assert.equal(s.phase, "roundSummary");
  assert.equal(
    s.deck.length + s.discard.length,
    C.createDeck("classic").length,
  );
});

test("A forced Flip Four resolves even when only one target remains", () => {
  let s = deal([1, 2, 3, 4, 2, 3, "justOneMore", "flipFour", 5, 6, 8, 9]);
  hit(s);
  hit(s);
  hit(s);
  hit(s);
  assert.equal(s.pendingReveal.card.type, "flipFour");
  s = C.ensureStateShape(JSON.parse(JSON.stringify(s)));
  C.continueAfterReveal(s);
  for (const value of [5, 6, 8, 9]) {
    assert.equal(s.pendingReveal.card.value, value);
    C.continueAfterReveal(s);
  }
  assert.equal(s.phase, "roundSummary");
});
test("Custom targets must be whole numbers from 30 to 999", () => {
  for (const target of [-5, 0, 29, 30.5, 1000, NaN]) {
    assert.equal(C.isValidTarget(target), false);
    assert.equal(C.createGame(["A", "B", "C"], target).targetScore, 200);
  }
  for (const target of [30, 150, 999]) assert.ok(C.isValidTarget(target));
});
test("Resume a nested action and reject incomplete or incompatible saves", () => {
  const s = deal([1, 2, 3, "justOneMore", "justOneMore", 4]);
  hit(s);
  C.chooseTarget(s, "p2");
  C.continueAfterReveal(s);
  C.chooseTarget(s, "p3");
  const restored = C.restoreState(JSON.parse(JSON.stringify(s)));
  C.continueAfterReveal(restored);
  assert.deepEqual(
    restored.players.map((p) => p.status),
    ["Active", "Stayed", "Stayed"],
  );
  for (const patch of [
    { version: 99 },
    { phase: "unknown" },
    { players: [] },
    { pendingReveal: null },
  ])
    assert.equal(C.restoreState({ ...s, ...patch }), null);
});

test("Teacher edits are atomic and undo together", () => {
  const s = deal([1, 2, 3]);
  C.beginTurn(s);
  s.teacherControls = true;
  C.setScores(s, [21, 22, 23]);
  C.setScores(s, [6, -3, 4]);
  assert.deepEqual(
    s.players.map((p) => p.totalScore),
    [21, 22, 23],
  );
  assert.deepEqual(
    C.undo(s).players.map((p) => p.totalScore),
    [0, 0, 0],
  );
});

test("Last opening card auto-targets Flip Three without skipping its reveals", () => {
  const s = deal(["freeze", "freeze", "flipThree", 1, 2, 3], "classic");
  C.chooseTarget(s, "p1");
  C.chooseTarget(s, "p2");
  for (const value of [1, 2, 3]) {
    assert.equal(s.phase, "reveal");
    assert.equal(s.pendingReveal.card.value, value);
    C.continueAfterReveal(s);
  }
  assert.equal(s.phase, "pass");
  assert.equal(s.currentPlayerId, "p3");
});

test("Draws exclude the deal and distinguish voluntary hits from forced cards", () => {
  const s = deal([1, 2, 3, "flipFour", 4, 5, 6, 8]);
  hit(s);
  C.chooseTarget(s, "p2");
  for (let i = 0; i < 4; i++) C.continueAfterReveal(s);
  assert.deepEqual(
    s.players.map((p) => [p.stats.hits, p.stats.draws]),
    [
      [1, 1],
      [0, 4],
      [0, 0],
    ],
  );
  const restored = C.restoreState(JSON.parse(JSON.stringify(s)));
  assert.equal(restored.players[1].stats.draws, 4);
  const undone = C.undo(restored);
  assert.equal(undone.players[1].stats.draws, 0);
  assert.equal(undone.players[0].stats.draws, 1);
});

test("Round stats, shared awards and rematches survive score edits and Undo", () => {
  const s = deal([2, 3, 4, 2]);
  s.teacherControls = true;
  hit(s);
  C.beginTurn(s);
  C.setScores(s, [200, 0, 0]);
  C.stay(s);
  C.beginTurn(s);
  C.stay(s);
  assert.equal(s.phase, "gameOver");
  assert.equal(s.players[0].stats.busts, 1);
  assert.deepEqual(
    s.players.map((p) => p.stats.best),
    [0, 3, 4],
  );
  assert.equal(C.undo(s).players[0].stats.busts, 0);
  assert.equal(
    C.gameAwards(s).some((a) => a.key === "sevens"),
    false,
  );
  s.players[1].stats.best = 4;
  assert.deepEqual(
    C.gameAwards(s)
      .find((a) => a.key === "best")
      .winners.map((p) => p.id),
    ["p2", "p3"],
  );
  assert.deepEqual(C.gameAwards(C.samePlayersNewGame(s)), []);
});

test("Second Chance saves are counted separately from busts", () => {
  const s = deal([2, 3, 4, "secondChance", 2], "classic");
  hit(s);
  for (let i = 0; i < 2; i++) {
    C.beginTurn(s);
    C.stay(s);
  }
  hit(s);
  assert.equal(s.players[0].stats.saves, 1);
  assert.equal(s.players[0].stats.busts, 0);
  assert.equal(C.undo(s).players[0].stats.saves, 0);
});

test("Automatic timeout respects The Zero and grants a full timer after Undo", () => {
  const s = deal(["zero", 2, 3, 4]);
  s.turnSeconds = 5;
  s.autoStay = true;
  C.expireTurn(s);
  assert.equal(s.phase, "pass");
  C.beginTurn(s);
  C.expireTurn(s);
  assert.equal(s.phase, "reveal");
  assert.equal(s.players[0].stats.draws, 1);
  assert.equal(s.players[0].stats.hits, 0);
  C.continueAfterReveal(s);
  C.beginTurn(s);
  s.remainingMs = 0;
  C.expireTurn(s);
  assert.equal(s.players[1].status, "Stayed");
  const undo = C.undo(s);
  assert.equal(undo.remainingMs, 5000);
  assert.equal(undo.players[1].status, "Active");
  const replay = C.samePlayersNewGame(s);
  assert.equal(replay.turnSeconds, 5);
  assert.ok(replay.autoStay);
});

test("Pre-statistics saves still load, with partial data explicitly marked", () => {
  const s = deal([1, 2, 3]);
  for (const p of s.players) delete p.stats;
  delete s.turnSeconds;
  const restored = C.restoreState(s);
  assert.ok(restored.partialStats);
  assert.equal(restored.turnSeconds, 0);
  assert.equal(restored.players[0].stats.best, 0);
});

test("Score streaks reward consecutive positive rounds and reset on zero", () => {
  const s = deal([2, 3, 4, 2]);
  s.teacherControls = true;
  for (let i = 0; i < 2; i++) {
    C.beginTurn(s);
    C.teacherEndRound(s);
    const deck = C.createDeck(s.mode);
    s.deck = [2, 3, 4, 2].map(
      (n) =>
        deck.splice(
          deck.findIndex((c) => c.type === "number" && c.value === n),
          1,
        )[0],
    );
    C.startNextRound(s);
  }
  assert.equal(s.players[0].stats.longest, 2);
  hit(s);
  C.beginTurn(s);
  C.teacherEndRound(s);
  assert.equal(s.players[0].stats.streak, 0);
  assert.equal(s.players[0].stats.longest, 2);
  assert.equal(s.players[1].stats.longest, 3);
});
