// Run from any directory after installing the existing ui development dependencies.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import "./pack.mjs";

const { chromium } = createRequire(new URL("../../ui/package.json", import.meta.url))(
  "playwright-core",
);
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
  args: ["--disable-gpu"],
});
try {
  const root = new URL("../", import.meta.url);
  const reference = new Map();
  for (const file of [
    "index.html",
    "exports/Loop Harness.html",
    "landing/index.html",
    "exports/Landing.html",
    "playground/index.html",
    "exports/Playground.html",
  ]) {
    const url = new URL(file, root);
    const page = await browser.newPage({
      offline: true,
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("requestfailed", (request) => errors.push(request.url()));
    if (file.startsWith("exports/")) {
      assert.doesNotMatch(readFileSync(url, "utf8"), /<(script|link)\b[^>]*(src|href)=/i);
      page.on("request", (req) => {
        if (req.url() !== url.href) errors.push(req.url());
      });
    }
    await page.clock.setFixedTime(new Date("2026-12-20T18:00:00Z"));
    await page.goto(url.href);
    assert.deepEqual(errors, []);
    page.setDefaultTimeout(3500);
    assert.ok(
      await page
        .locator("header img")
        .first()
        .evaluate((el) => el.naturalWidth > 0),
    );
    const surface = /landing|playground/i.exec(file)?.[0].toLowerCase() || "desk";
    async function compare(name) {
      await page.mouse.move(0, 0);
      const shot = await page.screenshot({ animations: "disabled", fullPage: true });
      if (process.env.CAPTURE)
        writeFileSync(
          new URL(`exports/${name}${reference.has(name) ? "-packed" : ""}.png`, root),
          shot,
        );
      if (reference.has(name))
        assert.ok(reference.get(name).equals(shot), `${name} source and export differ`);
      else reference.set(name, shot);
    }
    const button = (name) => page.getByRole("button", { name, exact: true });
    const pixels = (selector) => page.locator(selector).evaluate((canvas) => canvas.toDataURL());
    let before;
    if (surface === "desk") {
      assert.equal(await page.locator("#planBody .job").count(), 4);
      for (const name of ["Plan", "Agents", "Variants", "Layers"]) {
        await page.locator("#rail .strip").getByText(name, { exact: true }).click();
        await compare(name);
      }
      const cards = page.locator("#cards button");
      await cards.first().press("ArrowRight");
      assert.ok(await cards.nth(1).evaluate((el) => el.matches(":focus")));
      await page.locator(".gamebar").getByText("Play").click();
      await page.locator("#world").press("ArrowUp");
      assert.match(await page.locator("#objective").innerText(), /8 steps/);
      before = await pixels("#world");
      await button("Compare").click();
      assert.ok(before === (await pixels("path-lens canvas:first-child")));
      assert.ok(await page.locator("dialog input").evaluate((el) => el.matches(":focus")));
    }
    await compare(surface);
    const slider = page.getByRole("slider", { name: "Reveal original" });
    await slider.press("ArrowRight");
    assert.equal(await slider.inputValue(), "39");
    const box = await slider.boundingBox();
    await page.mouse.move(box.x + box.width * 0.39, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2);
    await page.mouse.up();
    assert.ok(Math.abs(+(await slider.inputValue()) - 25) < 3);
    await page.locator("path-lens").getByText("Glacier", { exact: true }).first().press("Enter");
    assert.equal(await page.locator("path-lens").getAttribute("data-provider"), "Glacier");
    if (surface === "desk") {
      assert.ok(before !== (await pixels("path-lens canvas + canvas")));
      await page.keyboard.press("Escape");
      assert.ok(before === (await pixels("#world")));
      assert.ok(await button("Compare").evaluate((el) => el.matches(":focus")));
      await button("Close side panel").click();
      await button("Compare").click();
    } else if (surface === "landing") {
      await button("Prefer Glacier").click();
      await button("Neither").click();
      assert.match(await page.locator("form output").innerText(), /Neither.*original kept/);
    } else {
      await page.getByRole("combobox").selectOption("High water");
      assert.match(await page.locator("pre").innerText(), /72/);
      await button("Reset preview").click();
      assert.equal(await slider.inputValue(), "38");
    }
    await page.setViewportSize({ width: 375, height: 812 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await compare(surface + "-narrow");
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`${file}: offline checks passed`);
  }
} finally {
  await browser.close();
}
