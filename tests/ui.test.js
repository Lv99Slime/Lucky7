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
