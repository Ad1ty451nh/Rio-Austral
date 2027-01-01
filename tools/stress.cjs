const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await b.newPage({ viewport: { width: 1024, height: 640 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (
        m.type() === "error" ||
        /too many active|context lost/i.test(m.text())
      )
        errors.push(m.text().slice(0, 200));
    });
    const session = await page.context().newCDPSession(page);
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    await page.goto(
      "http://127.0.0.1:" + (process.argv[2] || 4197) + "/?webgl",
    );
    await click("Play");
    await page.keyboard.down("w");
    await page.waitForTimeout(4500);
    await page.keyboard.up("w");
    await page.keyboard.press("Space");
    const score = await page.locator(".summary").innerText();
    console.log("snapshot", score);
    for (const preset of ["Low", "High", "Low", "High", "Low", "High"]) {
      await click("Settings");
      await click(preset);
      await click("Apply settings");
      await page.locator(".summary").waitFor();
      assert.equal(await page.locator(".summary").innerText(), score);
      assert.equal(await page.locator("canvas").count(), 1);
      await page.waitForTimeout(400);
      await session.send("HeapProfiler.collectGarbage");
      const { usedSize, backingStorageSize } = await session.send(
        "Runtime.getHeapUsage",
      );
      const { nodes, jsEventListeners } = await session.send(
        "Memory.getDOMCounters",
      );
      console.log(preset, {
        heap: Math.round(usedSize / 1048576),
        buffers: Math.round(backingStorageSize / 1048576),
        nodes,
        jsEventListeners,
      });
    }
    await click("Resume run");
    await page.waitForTimeout(1100);
    assert.deepEqual(errors, []);
    console.log(
      "Resumed",
      await page.locator("progress").getAttribute("value"),
    );
  } finally {
    await b.close();
  }
})();
