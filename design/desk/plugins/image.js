const landscapes = [
  "Signal ridge",
  "Desert spires",
  "Lighthouse",
  "Moonlit city",
  "Glacier",
  "Solar city",
];
contribute({
  id: "studio/print",
  contract: "image.generate@1",
  icon: "image",
  base: { title: "Image generator", scene: 0 },
  valid: (c) => Number.isInteger(c.scene) && !!landscapes[c.scene],
  form: (c) =>
    `<label>Prompt<input name="prompt" placeholder="A distant outpost at dusk" maxlength="48"></label><label>Scene<select name="scene">${join(landscapes, (l, i) => `<option value="${i}" ${c.scene === i ? "selected" : ""}>${l}</option>`)}</select></label><small>Local illustration · prompt seeds the terrain, not a model.</small>`,
  sample: ({ prompt = "", scene }, c, n) => ({
    name: prompt.trim() || landscapes[scene ?? c.scene],
    scene: Number(scene ?? c.scene),
    seed: [...prompt].reduce((s, a) => s + a.charCodeAt(0), n),
  }),
});
