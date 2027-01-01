const { chromium } = require("playwright-core");
const [channel = "msedge", port = "4197", tag = "benchmark"] =
  process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({ channel, headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 300));
    });
    await page.goto(
      "http://127.0.0.1:" + port + "/" + (channel === "chrome" ? "?webgl" : ""),
    );
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.keyboard.down("w");
    await page.waitForTimeout(2400);
    const result = await page.evaluate(
      () =>
        new Promise((resolve) => {
          let prev = 0,
            start = 0,
            intervals = [],
            widths = new Set();
          function tick(t) {
            if (!start) start = t;
            if (prev) intervals.push(t - prev);
            prev = t;
            widths.add(document.querySelector("canvas").width);
            if (t - start < 15000) {
              requestAnimationFrame(tick);
              return;
            }
            intervals.sort((a, b) => a - b);
            const ms = (p) =>
              Number(intervals[Math.floor(intervals.length * p)].toFixed(1));
            resolve({
              fps: Math.round((10000 * intervals.length) / (t - start)) / 10,
              median: ms(0.5),
              p95: ms(0.95),
              p99: ms(0.99),
              over25ms: intervals.filter((v) => v > 25).length,
              frames: intervals.length,
              widths: [...widths],
              distance: document.querySelector("progress")?.value,
            });
          }
          requestAnimationFrame(tick);
        }),
    );
    console.log(channel, tag, result, errors);
    await page.screenshot({ path: tag + channel + ".jpg", quality: 92 });
    await page.keyboard.up("w");
    await page.getByLabel("Settings", { exact: true }).click();
    console.log(await page.locator(".note").innerText());
    if (errors.length) throw Error("Browser errors");
  } finally {
    await browser.close();
  }
})();
