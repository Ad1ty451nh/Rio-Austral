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
    await page.goto(
      "http://127.0.0.1:" + port + "/" + (channel === "chrome" ? "?webgl" : ""),
    );
    await page.waitForSelector("small", { timeout: 30000 });
    const snap = (name) =>
      page.screenshot({ path: channel + name + ".jpg", quality: 90 });
    await page.waitForTimeout(1800);
    await snap("start");
    await page.getByText("Start run", { exact: false }).click();
    await page.keyboard.down("w");
    await page.waitForTimeout(1900);
    await snap("chase");
    await page.keyboard.down("a");
    await page.waitForTimeout(610);
    await page.keyboard.up("a");
    await page.waitForTimeout(1400);
    console.log(await page.locator("body").innerText());
    await page.keyboard.press("c");
    await page.waitForTimeout(500);
    await snap("bow");
    await page.keyboard.press("Space");
    await page.waitForTimeout(300);
    const d = await page.locator("progress").getAttribute("value");
    await page.waitForTimeout(450);
    assert.equal(await page.locator("progress").getAttribute("value"), d);
    await page.keyboard.press("Space");
    await page.keyboard.press("c");
    await page.waitForTimeout(500);
    await snap("scenic");
    await page.keyboard.press("c");
    await page.keyboard.down("d");
    await page.waitForTimeout(2600);
    await snap("bank");
    await page.keyboard.up("d");
    await page.keyboard.up("w");
    await page.keyboard.press("r");
    await page.waitForTimeout(350);
    assert.ok(Number(await page.locator("progress").getAttribute("value")) < 5);
    if (process.argv[4]) {
      await page.keyboard.down("w");
      await page.waitForTimeout(12000);
      await snap("midway");
      console.log(await page.locator("body").innerText());
      await page
        .getByText("Run again", { exact: false })
        .waitFor({ timeout: 35000 });
      await snap("end");
      await page.keyboard.up("w");
      await page.getByText("Run again", { exact: false }).click();
      await page.waitForSelector("progress");
    }
    console.log("ok", await page.locator("body").innerText());
    assert.equal(errors.length, 0);
  } finally {
    await browser.close();
  }
})();
