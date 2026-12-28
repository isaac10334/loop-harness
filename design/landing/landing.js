const lens = document.querySelector("path-lens");
const form = document.querySelector("form");
const prefer = form.querySelector('[value="prefer"]');

document.querySelector("blockquote button").onclick = () => {
  lens.seek(6);
  lens.closest("article").scrollIntoView({ block: "nearest" });
};

lens.addEventListener("input", () => {
  const label = `Prefer ${lens.dataset.provider}`;
  if (prefer.textContent !== label) prefer.textContent = label;
});

// The receipt belongs to the comparison at submission, not the moving playhead.
form.onsubmit = (event) => {
  event.preventDefault();
  lens.pause();
  const choice = event.submitter.value === "neither" ? "Neither" : lens.dataset.provider;
  const step = lens.frame.step ?? 9;
  const moment = `${step} ${step === 1 ? "step" : "steps"} left`;
  form.querySelector("output").textContent = `${choice} · ${moment} · original kept · goal open`;
};
