const colors = {
  skin: "#ba6243",
  hair: "#222037",
  coat: "#ed552e",
  sky: "#f5b949",
};
contribute({
  id: "studio/cast",
  contract: "character.create@1",
  icon: "person",
  base: { title: "Character creator", ...colors },
  valid: (c) => Object.keys(colors).every((k) => /^#[a-f0-9]{6}$/i.test(c[k])),
  form: (c) =>
    `<label>Name<input name="name" maxlength="36" placeholder="Ari"></label><label>Silhouette<select name="style"><option value="0">Bob</option><option value="1">Top knot</option></select></label><section class="toolbar">${join(Object.keys(colors), (k) => `<label>${k}<input type="color" name="${k}" value="${c[k]}"></label>`)}</section>`,
  sample: (fields, c, n) => ({
    ...c,
    ...fields,
    name: fields.name?.trim() || "Ari",
    style: Number(fields.style || 0),
    portrait: true,
    seed: n,
  }),
});
