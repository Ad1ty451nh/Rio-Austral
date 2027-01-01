const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const channel = process.argv[2] || "chrome",
    port = process.argv[3] || 5197;
  const browser = await chromium.launch({ channel, headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1250, height: 750 },
    });
    page.setDefaultTimeout(14000);
    const errors = [];
    page.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") {
        console.log(m.text().slice(0, 600));
        errors.push(m.text());
      }
    });
    const wait = (ms) => page.waitForTimeout(ms),
      click = (name) => page.getByRole("button", { name, exact: true }).click(),
      key = (k) => page.keyboard.press(k);
    const snap = async (name) => {
      await wait(580);
      await page.screenshot({ path: channel + name + ".jpg", quality: 93 });
    };
    await page.goto(
      "http://127.0.0.1:" + port + "/" + (channel === "chrome" ? "?webgl" : ""),
    );
    await page.waitForSelector("nav", { timeout: 35000 });
    await wait(2100);
    await snap("home");
    await click("Credits");
    await key("Escape");
    await click("Controls");
    await click("Close");
    await click("Destinations");
    await snap("valley");
    await click("Play");
    await page.keyboard.down("w");
    await wait(2700);
    await snap("hud");
    await page.keyboard.up("w");
    await key("Space");
    await snap("paused");
    const summary = () => page.locator(".summary").innerText();
    const original = await summary();
    console.log("paused", original);
    await click("Settings");
    await snap("prefs");
    await click("Sound");
    await page.getByLabel("Mute all sound").check();
    await click("Display");
    await page.getByLabel("Show control hints").uncheck();
    await click("Graphics");
    await click("Medium");
    await page.getByLabel("Water quality").selectOption("High");
    await click("Apply settings");
    await page.waitForSelector(".summary", { timeout: 30000 });
    assert.equal(await summary(), original);
    await click("Resume run");
    await wait(1800);
    assert.equal(await page.locator("canvas").count(), 1);
    console.log("resumed", await page.locator("body").innerText());
    await key("c");
    await key("Escape");
    await wait(500);
    console.log("after escape", await page.locator("body").innerText());
    await click("Main menu");
    await page.setViewportSize({ width: 390, height: 844 });
    await snap("mobilehome");
    await click("Settings");
    await snap("mobileprefs");
    await click("Close");
    await page.reload();
    await page.waitForSelector("nav", { timeout: 35000 });
    await click("Unmute");
    await click("Settings");
    assert.equal(await page.getByLabel("Water quality").inputValue(), "High");
    await click("Close");
    await click("Play");
    await wait(1000);
    await snap("mobileplay");
    await page.setViewportSize({ width: 1250, height: 750 });
    if (process.argv[4]) {
      await key("r");
      await page.keyboard.down("w");
      await page.waitForSelector(".summary", { timeout: 50000 });
      await snap("finish");
      console.log(await summary());
      await page.keyboard.up("w");
      await click("Run again");
      await page.waitForSelector("progress");
    }
    assert.equal(errors.length, 0);
    console.log("OK");
  } finally {
    await browser.close();
  }
})();
