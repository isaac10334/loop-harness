const lens = document.querySelector("path-lens");
const fixture = document.querySelector("select");
const range = lens.querySelector("input");
const frames = [{ step: 9 }, { step: 0, unsealed: true }, { water: 6, seed: 72 }];
function inspect() {
  document.querySelector("pre").textContent = JSON.stringify(
    {
      ...frames[fixture.selectedIndex],
      provider: lens.dataset.provider,
      original: range.value + "%",
    },
    null,
    2,
  );
}
fixture.onchange = () => {
  lens.show(frames[fixture.selectedIndex]);
  inspect();
};
lens.oninput = inspect;
document.querySelector("aside button").onclick = () => {
  fixture.selectedIndex = 0;
  range.value = range.defaultValue;
  fixture.onchange();
};
inspect();
