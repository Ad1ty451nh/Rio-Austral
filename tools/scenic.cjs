const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
const [channel = "chrome", port = "5197"] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ channel, headless: true });
  try {
    const p = await b.newPage({
      viewport: { width: 1000, height: 650 },
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    const key = p.keyboard,
      wait = (t) => p.waitForTimeout(t),
      click = (name) => p.getByRole("button", { name, exact: true }).click();
    const read = async () =>
      Number(await p.locator("progress").getAttribute("value"));
    const snap = async (name) => {
      await wait(550);
      await p.screenshot({
        path: channel + "orbit" + name + ".jpg",
        quality: 91,
      });
    };
    await p.goto(
      "http://127.0.0.1:" + port + "/" + (channel === "chrome" ? "?webgl" : ""),
    );
    await click("Play");
    await key.down("s");
    await key.press("c");
    await key.press("c");
    await p.getByText("Scenic · C").waitFor();
    await p.getByLabel("Left", { exact: true }).waitFor();
    await snap("ahead");
    await key.press("b");
    await snap("back");
    await key.press("f");
    await wait(500);
    async function turn() {
      await p.mouse.move(300, 310);
      await p.mouse.down();
      await p.mouse.move(550, 310, { steps: 10 });
      await p.mouse.up();
    }
    for (let i = 1; i <= 4; i++) {
      await turn();
      await snap(String(i));
    }
    assert.ok((await read()) < 2);
    await key.press("h");
    await turn();
    assert.equal(await p.locator("footer").count(), 0);
    await key.press("h");
    await key.press("f");
    await wait(500);
    await p.mouse.wheel(0, -430);
    await snap("zoom");
    await key.press("f");
    await key.down("a");
    await wait(510);
    await key.up("a");
    await key.up("s");
    await key.down("w");
    await wait(2000);
    const boosted = await read();
    assert.ok(boosted >= 9);
    await key.down("j");
    await wait(660);
    await key.up("j");
    await wait(1100);
    await snap("gate");
    console.log(
      "boost",
      boosted,
      "gate",
      await p.locator(".meter").innerText(),
    );
    assert.match(await p.locator(".meter").innerText(), /1 \/ 6/i);
    await key.up("w");
    await key.down("ArrowDown");
    await wait(1300);
    const stopped = await read();
    await wait(750);
    assert.ok((await read()) - stopped <= 1);
    await key.up("ArrowDown");
    await key.press("b");
    await snap("switched");
    await key.press("Space");
    await click("Resume run");
    await key.press("c");
    await p.getByText("Chase · C").waitFor();
    console.log("done", errors);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
