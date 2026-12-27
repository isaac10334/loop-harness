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
  // Full raster avoids subpixel seams at the boundary of dirty tiles after a zoom.
  args: ["--disable-gpu", "--disable-partial-raster"],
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
      assert.ok(await page.locator("dialog .proof input").evaluate((el) => el.matches(":focus")));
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
    const route = page.getByRole("slider", { name: "Replay position" });
    const split = await slider.inputValue();
    await route.press("End");
    assert.equal(await route.inputValue(), "10");
    await button("Replay route").press("Enter");
    await page.waitForFunction(() => document.querySelector("route-strip").step < 10);
    await button("Seal").click();
    assert.ok(await button("Replay route").isVisible());
    await route.press("ArrowLeft");
    assert.match(await route.getAttribute("aria-valuetext"), /1 step left/);
    await button(surface === "landing" ? "Go to first turn" : "First turn").press("Enter");
    assert.equal(await route.inputValue(), "4");
    await button("Zoom in on path").press("Enter");
    assert.equal(await slider.inputValue(), split);
    await compare(surface + "-detail");
    if (surface === "desk") {
      const pinned = await pixels("path-lens canvas + canvas");
      assert.notEqual(before, pinned);
      await button("Pin this moment").press("Enter");
      await button("Cancel").press("Enter");
      assert.ok(await button("Pin this moment").evaluate((el) => el.matches(":focus")));
      await button("Pin this moment").press("Enter");
      await page.getByLabel("Replay observation").fill("The <edge> disappears.");
      await button("Save pin").press("Enter");
      assert.equal(before, await pixels("#world"));
      const badge = page.locator(".replayBadge button").first();
      assert.ok(await badge.evaluate((el) => el.matches(":focus")));
      await badge.press("Enter");
      assert.ok(pinned === (await pixels("path-lens canvas + canvas")));
      assert.equal(await route.inputValue(), "4");
      assert.equal(await slider.inputValue(), split);
      assert.equal(await button("Zoom in on path").getAttribute("aria-pressed"), "true");
      await page.keyboard.press("Escape");
      await button("Draft plan").click();
      await page.locator('.joinLine [data-job="2"]').press("Enter");
      assert.match(await page.locator(".jobDetail").innerText(), /Glacier · 6 steps left/);
      assert.match(await page.getByLabel("Proposed prompt").inputValue(), /The <edge> disappears/);
      await button("Simulate verification").click();
      assert.equal(await page.locator('.joinLine [data-job="2"]').getAttribute("data-state"), "verified");
      await page.getByRole("slider", { name: "Water" }).press("ArrowRight");
      assert.ok(await button("Draft plan").isDisabled());
      assert.equal(await page.locator("#lens .pin").count(), 0);
      await badge.click();
      assert.equal(await button("Pin this moment").count(), 0);
      assert.ok(pinned === (await pixels("path-lens canvas + canvas")));
      await page.keyboard.press("Escape");
      await button("Close side panel").click();
      await button("Compare").click();
      await page.keyboard.press("Escape");
      assert.ok(await button("Compare").evaluate((el) => el.matches(":focus")));
      await button("Compare").click();
    } else if (surface === "landing") {
      await button("Prefer Glacier").click();
      await button("Neither").click();
      await route.press("Home");
      assert.match(await page.locator("form output").innerText(), /Neither.*6 steps left.*original kept/);
    } else {
      await page.getByRole("slider", { name: "Forest density" }).press("End");
      const state = JSON.parse(await page.locator("pre").innerText());
      assert.equal(state.forest, 100);
      assert.equal(state.step, 6);
      assert.equal(state.provider, "Glacier");
      await page.getByRole("combobox").selectOption("High water");
      assert.match(await page.locator("pre").innerText(), /72/);
      await button("Reset preview").click();
      assert.equal(await slider.inputValue(), "38");
      assert.equal(await route.inputValue(), "1");
      assert.equal(await button("Zoom in on path").getAttribute("aria-pressed"), "false");
    }
    await page.setViewportSize({ width: 375, height: 812 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await compare(surface + "-narrow");
    if (surface === "desk") {
      await page.setViewportSize({ width: 320, height: 630 });
      assert.ok(await page.locator("route-strip [data-step]").evaluateAll((buttons) =>
        buttons.every((button, index) => !index ||
          buttons[index - 1].getBoundingClientRect().right <= button.getBoundingClientRect().left),
      ));
      await page.setViewportSize({ width: 375, height: 812 });
      await page.reload();
      await compare("scene-narrow");
      await button("Play").click();
      for (let i = 0; i < 9; i++) await button("Step forward").click();
      await button("Open seal").click();
      assert.match(await page.locator("#objective").innerText(), /Seal opened/);
      await button("Pin feedback here").click();
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("Enter");
      assert.ok(await page.locator("#note").evaluate((el) => el.matches(":focus")));
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`${file}: offline checks passed`);
  }
} finally {
  await browser.close();
}
