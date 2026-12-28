// Optional single-file handoff. No build is needed to open the sources.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const root = new URL("../", import.meta.url);
const read = (url) => readFileSync(url, "utf8");
const pages = {
  "index.html": "Loop Harness.html",
  "landing/index.html": "Landing.html",
  "playground/index.html": "Playground.html",
};
const mark = Buffer.from(read(new URL("assets/loop.svg", root))).toString("base64");
function pack(entry) {
  const url = new URL(entry, root);
  return read(url)
    .replace(/href="\.\.\/([^"]*index\.html)"/g, (_, path) => `href="${pages[path]}"`)
    .replace(
      /<link rel="stylesheet" href="([^"]+)"\s*\/?>/g,
      (_, name) => `<style>${read(new URL(name, url))}</style>`,
    )
    .replace(
      /<script src="([^"]+)"><\/script>/g,
      (_, name) => `<script>${read(new URL(name, url))}</script>`,
    )
    .replaceAll(/(?:\.\.\/)?assets\/loop\.svg/g, `data:image/svg+xml;base64,${mark}`);
}
if (process.argv[2]) {
  writeFileSync(process.argv[2], pack("index.html"), { flag: "wx" });
} else {
  mkdirSync(new URL("exports/", root), { recursive: true });
  for (const [entry, name] of Object.entries(pages))
    writeFileSync(new URL(`exports/${name}`, root), pack(entry));
}
