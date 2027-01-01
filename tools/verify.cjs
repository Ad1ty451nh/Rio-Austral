const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const channel = process.argv[2] || "chrome",
    port = process.argv[3] || 5197;
  const browser = await chromium.launch({ channel, headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1080, height: 660 },
    });
    const errors = [];
    page.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") {
        console.log(m.text().slice(0, 500));
        errors.push(m.text());
      }
    });
    await page.goto(
      "http://127.0.0.1:" + port + "/" + (channel === "chrome" ? "?webgl" : ""),
    );
    const ready = async () => page.waitForSelector("small", { timeout: 35000 });
    await ready();
    await page.waitForTimeout(3500);
    const shot = (name) =>
      page.screenshot({ path: channel + name + ".jpg", quality: 88 });
    await shot("new");
    console.log(await page.locator("small").innerText());
    await page.keyboard.press("Space");
    await page.waitForTimeout(400);
    const still = await shot("pause");
    await page.waitForTimeout(400);
    assert.deepEqual(Buffer.compare(still, await shot("pause2")), 0);
    await page.mouse.move(300, 340);
    await page.mouse.down();
    await page.mouse.move(610, 540, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(900);
    assert.notEqual(Buffer.compare(still, await shot("look")), 0);
    await page.mouse.wheel(0, -900);
    await page.waitForTimeout(500);
    await page.keyboard.press("r");
    await page.keyboard.press("Space");
    await page.getByLabel("Graphics settings").click();
    console.log(await page.locator("aside").innerText());
    for (let name of ["Low", "Ultra", "Medium", "High"]) {
      await page.getByText(name, { exact: true }).click();
      await ready();
      await page.waitForTimeout(1900);
      console.log(
        name,
        await page.locator("small").innerText(),
        await page.locator("canvas").count(),
      );
    }
    await page.locator("select").selectOption("0.75");
    await ready();
    await page.reload();
    await ready();
    await page.getByLabel("Graphics settings").click();
    assert.equal(await page.locator("select").inputValue(), "0.75");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(900);
    await shot("mobile");
    assert.equal(errors.length, 0);
    console.log("OK");
  } finally {
    await browser.close();
  }
})();
