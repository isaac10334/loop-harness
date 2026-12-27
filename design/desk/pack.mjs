// Optional single-file handoff. No build is needed to open index.html.
import { readFileSync, writeFileSync } from "node:fs";
const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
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
writeFileSync(process.argv[2], html, { flag: "wx" });
