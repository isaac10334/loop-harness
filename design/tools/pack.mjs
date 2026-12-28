// Optional single-file handoff. No build is needed to open index.html.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const root = new URL("../", import.meta.url);
const read = (name) => readFileSync(new URL(name, root), "utf8");
const html = read("index.html")
  .replace(
    /<link rel="stylesheet" href="([^"]+)"\s*\/?>/g,
    (_, name) => `<style>${read(name)}</style>`,
  )
  .replace(
    /<script src="([^"]+)"><\/script>/g,
    (_, name) => `<script>${read(name)}</script>`,
  )
  .replaceAll(
    "assets/loop.svg",
    `data:image/svg+xml;base64,${Buffer.from(read("assets/loop.svg")).toString("base64")}`,
  );
if (process.argv[2]) {
  writeFileSync(process.argv[2], html, { flag: "wx" });
} else {
  mkdirSync(new URL("exports/", root), { recursive: true });
  writeFileSync(new URL("exports/Loop Harness.html", root), html);
}
