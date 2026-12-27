// A frame is a snapshot, never a live binding to the running game.
class PathLens extends HTMLElement {
  connectedCallback() {
    if (this.firstElementChild) return;
    this.innerHTML = `
      <div class="proof">
        <canvas width="900" height="600" aria-label="Original causeway to the tower"></canvas>
        <canvas width="900" height="600"></canvas>
        <span>Original</span><span></span>
        <input type="range" aria-label="Reveal original" value="38">
      </div>
      <div class="providers" role="group" aria-label="Path provider">
        <button type="button">Amber</button><button type="button">Glacier</button>
        <output></output>
      </div>`;
    const range = this.querySelector("input");
    range.oninput = () => {
      this.style.setProperty("--split", range.value + "%");
      range.setAttribute(
        "aria-valuetext",
        `${range.value}% original, ${100 - range.value}% proposal`,
      );
    };
    this.querySelectorAll("button").forEach((button, i) => {
      button.onclick = () => {
        this.select(i + 1);
        this.dispatchEvent(new Event("input", { bubbles: true }));
      };
    });
    this.show(this.frame || {});
  }

  show(frame) {
    this.frame = { ...frame, look: 0 };
    paintLakeshore(this.querySelector("canvas"), this.frame);
    this.select(frame.look || 1);
  }

  select(look) {
    const canvas = this.querySelector("canvas + canvas");
    paintLakeshore(canvas, { ...this.frame, look });
    this.querySelectorAll("button").forEach((button, i) => {
      button.setAttribute("aria-pressed", i + 1 === look);
    });
    const amber = look === 1;
    const name = amber ? "Amber" : "Glacier";
    const change = amber ? "Light the center" : "Trace both edges";
    this.dataset.provider = name;
    this.querySelector("span + span").textContent = name;
    this.querySelector("output").textContent = change;
    canvas.setAttribute("aria-label", `${name}: ${change}`);
    const range = this.querySelector("input");
    if (range.value === "100") range.value = 38;
    range.oninput();
  }
}
customElements.define("path-lens", PathLens);
