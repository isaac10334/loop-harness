const lens = document.querySelector("path-lens");
const divider = lens.querySelector(".proof input");
const fixture = document.querySelector("#fixture");
const dials = document.querySelectorAll(".dial input");
const inputs = document.querySelector("aside pre");
const frames = [{ step: 9 }, { step: 0, unsealed: true }, { water: 6, seed: 72 }];

function inspect() {
  const { seed = 37, step = 9, unsealed = false, water, forest } = lens.frame;
  const state = {
    seed,
    step,
    unsealed,
    water,
    forest,
    provider: lens.dataset.provider,
    original: divider.value + "%",
    zoom: lens.hasAttribute("zoomed") ? 2 : 1,
  };
  const tokens = Object.entries(state).flatMap(([key, value], index) => {
    const token = document.createElement("span");
    token.className = typeof value;
    token.textContent = JSON.stringify(value);
    return [`${index ? "," : ""}\n  "${key}": `, token];
  });
  inputs.replaceChildren("{", ...tokens, "\n}");
}

// Repaint both sides at the inspected moment, not at the fixture's initial step.
function preview(frame, look = lens.dataset.provider === "Glacier" ? 2 : 1) {
  const scene = { ...frame, look };
  for (const dial of dials) {
    scene[dial.id] = dial.valueAsNumber;
    const output = dial.parentElement.querySelector("output");
    const percent = dial.id === "forest";
    output.value = percent ? `${dial.value}%` : `${dial.value} / ${dial.max}`;
    dial.setAttribute("aria-valuetext", percent ? output.value : `${dial.value} of ${dial.max}`);
    dial.style.setProperty("--fill", `${(100 * dial.valueAsNumber) / dial.max}%`);
  }
  lens.show(scene);
  inspect();
}

function loadFixture(look) {
  const frame = frames[fixture.selectedIndex];
  for (const dial of dials) dial.value = frame[dial.id] ?? dial.defaultValue;
  preview(frame, look);
}

for (const dial of dials) dial.oninput = () => preview(lens.frame);
fixture.onchange = () => loadFixture();
lens.oninput = inspect;
document.querySelector(".bench-heading button").onclick = () => {
  fixture.selectedIndex = 0;
  divider.value = divider.defaultValue;
  lens.zoom(false);
  loadFixture(1);
};
loadFixture();
