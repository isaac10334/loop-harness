// Run from any directory after installing the existing ui development dependencies.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import "./pack.mjs";

const { chromium } = createRequire(
  new URL("../../ui/package.json", import.meta.url),
)("playwright-core");
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
try {
  const root = new URL("../", import.meta.url);
  const reference = new Map();
  for (const file of ["index.html", "exports/Loop Harness.html"]) {
    const url = new URL(file, root);
    const page = await browser.newPage({
      offline: true,
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("requestfailed", (request) => errors.push(request.url()));
    if (file.startsWith("exports/")) {
      assert.doesNotMatch(
        readFileSync(url, "utf8"),
        /<(script|link)\b[^>]*(src|href)=/i,
      );
      page.on("request", (req) => {
        if (req.url() !== url.href) errors.push(req.url());
      });
    }
    await page.goto(url.href);
    assert.deepEqual(errors, []);
    assert.ok(
      await page.locator(".brand img").evaluate((el) => el.naturalWidth > 0),
    );
    assert.equal(await page.locator("#planBody .job").count(), 4);
    for (const name of ["Plan", "Agents", "Variants", "Layers"]) {
      await page
        .locator("#rail .strip")
        .getByText(name, { exact: true })
        .click();
      const shot = await page.screenshot({ animations: "disabled" });
      if (reference.has(name))
        assert.ok(
          reference.get(name).equals(shot),
          `${name} source and export differ`,
        );
      else reference.set(name, shot);
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`${file}: offline checks passed`);
  }
} finally {
  await browser.close();
}
