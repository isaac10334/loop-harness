const lens = document.querySelector("path-lens");
const form = document.querySelector("form");
lens.addEventListener("input", () => {
  form.querySelector("button").textContent = `Prefer ${lens.dataset.provider}`;
});
form.onsubmit = (event) => {
  event.preventDefault();
  const choice = event.submitter.value === "neither" ? "Neither" : lens.dataset.provider;
  form.querySelector("output").textContent = `${choice} · original kept · goal open`;
};
