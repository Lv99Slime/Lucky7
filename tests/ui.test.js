const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
let browser;
before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
});
after(async () => browser?.close());

async function open(t, seed, width = 375, height = 667) {
  const page = await browser.newPage({
    viewport: { width, height },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.setDefaultTimeout(5000);
  page.on("pageerror", (e) => errors.push(e.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  // Serve only project files and keep the test offline.
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== "https://game.test") return route.abort();
    return route.fulfill({ path: path.join(__dirname, "..", url.pathname) });
  });
  await page.addInitScript((seed) => {
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }, seed);
  await page.goto("https://game.test/index.html");
  const click = (action) => page.click(`[data-action="${action}"]`);
  await click("go-setup");
  return { page, click };
}

test("Eight players, avatar dialog, target validation and handoff on a small phone", async (t) => {
  const { page, click } = await open(t, 10);
  await page.selectOption("select", "8");
  assert.equal(await page.locator("[data-name-index]").count(), 8);
  await page.click('[data-choose-avatar="0"]');
  await page.locator(".avatar-choice").nth(2).click();
  assert.equal(
    await page.locator('[data-choose-avatar="0"]').textContent(),
    "🤓",
  );
  await click("go-mode");
  await page.click('[data-mode="vengeance"]');
  await click("go-target");
  await page.click('[data-target="custom"]');
  await page.fill('input[type="number"]', "-5");
  await click("start-game");
  assert.equal(await page.locator("input:invalid").count(), 1);
  await page.fill('input[type="number"]', "150");
  await click("start-game");
  await click("begin-turn");
  await page.locator(".inspect-card").first().click();
  assert.equal(await page.locator("dialog .drawn-card").count(), 1);
  await page.keyboard.press("Escape");
  await click("hit");
  const rect = await page
    .locator('[data-action="continue-reveal"]')
    .boundingBox();
  assert.ok(rect.y + rect.height <= 667);
  await page.reload();
  await click("continue-reveal");
  assert.match(await page.innerText("h1"), /Ben/);
  assert.equal(await page.evaluate(() => window.scrollY), 0);
});

test("Initial deal and forced flips name the right player", async (t) => {
  const { page, click } = await open(t, 14, 390, 844);
  await click("go-mode");
  await page.click('[data-mode="vengeance"]');
  await click("go-target");
  await click("start-game");
  assert.match(await page.innerText("h1"), /Ben/);
  await click("show-log");
  await page.click("dialog h2");
  assert.equal(await page.locator("dialog[open]").count(), 1);
  await click("close-modal");
  await page.click('[data-target-player="p3"]');
  assert.match(await page.innerText("h1"), /Chloe/);
  await page.reload();
  assert.match(await page.innerText(".reveal-panel .eyebrow"), /CHLOE.*1\/4/i);
});

test("Classic teacher menu, score changes and Undo", async (t) => {
  const { page, click } = await open(t, 5, 768, 1024);
  await click("go-mode");
  await click("go-target");
  await click("start-game");
  await click("begin-turn");
  await page.click("summary");
  await click("toggle-score-editor");
  await page.locator("dialog input").first().fill("70");
  await page.click("form button");
  assert.equal(
    await page.locator(".turn-score strong").last().innerText(),
    "70",
  );
  await click("undo");
  assert.equal(
    await page.locator(".turn-score strong").last().innerText(),
    "0",
  );
  await page.click("summary");
  page.once("dialog", (d) => d.accept());
  await click("teacher-end-round");
  assert.equal(await page.innerText("h1"), "Round Summary");
});

test("A storage failure does not block play or enable Stay with The Zero", async (t) => {
  const { page, click } = await open(t, 298);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };
  });
  await click("go-mode");
  await page.click('[data-mode="vengeance"]');
  await click("go-target");
  await click("start-game");
  await click("begin-turn");
  assert.equal(await page.locator(".stay-button").isDisabled(), true);
  assert.equal(await page.locator(".storage-notice").count(), 1);
  await click("hit");
  await click("continue-reveal");
  assert.match(await page.innerText("h1"), /Ben/);
});

test("Switch languages without changing the saved game or translating player names", async (t) => {
  const { page, click } = await open(t, 10);
  await page.fill('[data-name-index="0"]', "Freeze");
  await page.click('[data-pref="chinese"]');
  await click("go-mode");
  assert.equal(await page.innerText("h1"), "遊戲模式");
  await page.click('[data-mode="vengeance"]');
  await click("go-target");
  await click("start-game");
  await click("begin-turn");
  assert.equal(await page.innerText(".hit-button"), "抽牌");
  const saved = () =>
    page.evaluate(() => localStorage.getItem(window.Lucky7Core.STORAGE_KEY));
  const before = await saved();
  await click("show-log");
  assert.match(await page.innerText("dialog"), /輪到 Freeze。/);
  await click("close-modal");
  await page.click('[data-pref="chinese"]');
  assert.equal(await page.innerText(".hit-button"), "Hit");
  assert.equal(await saved(), before);
  await page.click('[data-pref="chinese"]');
  await page.reload();
  assert.equal(await page.getAttribute("html", "lang"), "zh-HK");
  assert.match(await page.innerText("h1"), /Freeze/);
  await page.click("summary");
  page.once("dialog", (d) => d.accept());
  await click("teacher-end-round");
  assert.match(await page.innerText(".summary-panel"), /教師結束了本輪/);
});

test("Projector shows all eight hands, follows the actor and survives reload", async (t) => {
  const { page, click } = await open(t, 10, 1366, 768);
  await page.selectOption("select", "8");
  await page.click('[data-pref="projector"]');
  await click("go-mode");
  await page.click('[data-mode="vengeance"]');
  await click("go-target");
  await click("start-game");
  await click("begin-turn");
  assert.equal(await page.locator("tbody tr").count(), 8);
  assert.equal(await page.locator(".projected-card").count(), 8);
  assert.match(await page.innerText("tr[aria-current]"), /Ada/);
  const rect = await page.locator(".projected-table").boundingBox();
  assert.ok(rect.y + rect.height <= 768);
  await page.locator(".projected-card").first().click();
  await click("close-modal");
  await click("stay");
  await page.reload();
  assert.match(await page.innerText("tr[aria-current]"), /Ben/);
  await page.click('[data-pref="projector"]');
  assert.equal(await page.locator("table").count(), 0);
  await click("begin-turn");
  assert.match(await page.innerText("h1"), /Ben/);
});

test("Quick play skips Ready, pauses for dialogs and never plays the next turn", async (t) => {
  const { page, click } = await open(t, 10);
  await page.clock.install();
  await page.selectOption("select", "8");
  await click("go-mode");
  await page.click('[data-mode="vengeance"]');
  await click("go-target");
  await click("start-game");
  const toggle = () => page.click('[data-pref="quick"]');
  await toggle();
  await click("hit");
  await click("show-rules");
  await page.clock.fastForward(5000);
  assert.equal(await page.locator(".reveal-panel").count(), 1);
  await click("close-modal");
  await page.waitForSelector("dialog", { state: "detached" });
  await page.clock.fastForward(5000);
  assert.match(await page.innerText("h1"), /Ben/);
  await click("hit");
  await toggle();
  await page.clock.fastForward(5000);
  assert.equal(await page.locator(".reveal-panel").count(), 1);
  await click("continue-reveal");
  assert.equal(await page.locator(".ready-button").count(), 1);
});

test("Quick projector waits for a target and restores a forced reveal in Chinese", async (t) => {
  const { page, click } = await open(t, 14, 1280, 720);
  await page.clock.install();
  for (const key of ["chinese", "projector", "quick"])
    await page.click(`[data-pref="${key}"]`);
  await click("go-mode");
  await page.click('[data-mode="vengeance"]');
  await click("go-target");
  await click("start-game");
  await page.clock.fastForward(6000);
  assert.match(await page.innerText(".target-panel"), /連翻四張/);
  assert.match(await page.innerText("tr[aria-current]"), /Ben/);
  await page.click('[data-target-player="p3"]');
  await page.reload();
  assert.match(await page.innerText("tr[aria-current]"), /Chloe/);
  assert.match(await page.innerText(".reveal-panel"), /連翻四張 1\/4/);
  await page.clock.fastForward(3000);
  assert.match(await page.innerText(".reveal-panel"), /連翻四張 2\/4/);
});

test("Fullscreen is optional and exits when projection is disabled", async (t) => {
  const { page } = await open(t, 5, 1280, 720);
  await page.click('[data-pref="projector"]');
  if (!(await page.evaluate(() => document.fullscreenEnabled))) {
    assert.equal(await page.locator("[data-fullscreen]").count(), 0);
    return;
  }
  await page.click("[data-fullscreen]");
  await page.waitForFunction(() => Boolean(document.fullscreenElement));
  await page.click('[data-pref="projector"]');
  await page.waitForFunction(() => !document.fullscreenElement);
  assert.equal(await page.locator("[data-fullscreen]").count(), 0);
});

async function timedGame(page, click, action) {
  await page.clock.install();
  await click("go-mode");
  await click("go-target");
  await page.selectOption("[data-seconds]", "5");
  await page.selectOption("[data-timeout]", action);
  await click("start-game");
  await page.clock.fastForward(6000);
  assert.equal(await page.locator(".ready-button").count(), 1);
  await click("begin-turn");
}

test("Timer pauses in dialogs, preserves time on language change and handles Undo", async (t) => {
  const { page, click } = await open(t, 5);
  await timedGame(page, click, "stay");
  await page.clock.fastForward(2200);
  await click("show-rules");
  await page.clock.fastForward(6500);
  assert.match(await page.innerText("h1"), /Ada/);
  await click("close-modal");
  await page.waitForSelector("dialog", { state: "detached" });
  await page.click('[data-pref="chinese"]');
  await page.clock.fastForward(3200);
  assert.match(await page.innerText("h1"), /Ben/);
  await click("undo");
  assert.match(await page.innerText("h1"), /Ada/);
  assert.match(await page.innerText("[data-clock]"), /5 秒/);
});

test("Alert-only expiry keeps the player's decision, including after reload", async (t) => {
  const { page, click } = await open(t, 5);
  await timedGame(page, click, "alert");
  await page.clock.fastForward(6000);
  assert.match(await page.innerText("[data-clock]"), /Time’s up/);
  await page.reload();
  assert.match(await page.innerText("[data-clock]"), /Time’s up/);
  await click("stay");
  assert.match(await page.innerText("h1"), /Ben/);
});

test("Sound is opt-in, adjustable and can be muted during play", async (t) => {
  const { page, click } = await open(t, 5);
  await page.evaluate(() => {
    window.notes = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.notes++;
      return start.apply(this, args);
    };
  });
  await click("go-mode");
  await click("go-target");
  assert.equal(
    await page.getAttribute("[data-sound]", "aria-pressed"),
    "false",
  );
  await page.click("[data-sound]");
  await page.focus("[data-volume]");
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.innerText("[data-level]"), "45%");
  await click("start-game");
  await click("begin-turn");
  const before = await page.evaluate(() => window.notes);
  await click("hit");
  const after = await page.evaluate(() => window.notes);
  assert.ok(after > before);
  await page.click("[data-sound]");
  await click("continue-reveal");
  await click("begin-turn");
  await click("stay");
  assert.equal(await page.evaluate(() => window.notes), after);
  await page.reload();
  assert.equal(
    await page.getAttribute("[data-sound]", "aria-pressed"),
    "false",
  );
});

test("Game over shows bilingual awards, reload keeps results and replay resets them", async (t) => {
  const { page, click } = await open(t, 5);
  await click("go-mode");
  await click("go-target");
  await click("start-game");
  await click("begin-turn");
  await page.click("summary");
  await click("toggle-score-editor");
  await page.locator("dialog input").first().fill("201");
  await page.click("form button");
  await click("stay");
  await click("begin-turn");
  await page.click("summary");
  page.once("dialog", (d) => d.accept());
  await click("teacher-end-round");
  await click("results");
  assert.equal(await page.locator(".match-results tbody tr").count(), 4);
  assert.match(await page.innerText(".match-results"), /One-Round Buffet/);
  await page.reload();
  await page.click('[data-pref="chinese"]');
  await click("results");
  assert.match(await page.innerText(".match-results"), /一鋪食到飽/);
  await click("close-modal");
  await click("same-players");
  assert.ok(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem(Lucky7Core.STORAGE_KEY)).players.every(
        (p) => !p.stats.best,
      ),
    ),
  );
});
