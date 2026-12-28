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
        <button type="button" class="detail" aria-label="Zoom in on path" aria-pressed="false" title="Zoom in on path">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M6 10h8"/><path d="M10 6v8"/></svg>2×
        </button>
      </div>
      <route-strip></route-strip>`;
    this.strip = this.querySelector("route-strip");
    this.strip.addEventListener("routechange", (event) => this.move(event.detail.step));
    this.range = this.querySelector(".proof input");
    this.range.oninput = () => {
      this.style.setProperty("--split", this.range.value + "%");
      this.range.setAttribute(
        "aria-valuetext",
        `${this.range.value}% original, ${100 - this.range.value}% proposal`,
      );
      this.querySelector(".proof span").hidden = this.range.value === "0";
      this.querySelector(".proof span + span").hidden = this.range.value === "100";
    };
    this.querySelectorAll(".providers button:not(.detail)").forEach((button, i) => {
      button.onclick = () => {
        this.select(i + 1);
        this.notify();
      };
    });
    this.querySelector(".detail").onclick = () => {
      this.zoom(!this.hasAttribute("zoomed"));
      this.notify();
    };
    this.show(this.frame || {});
  }

  show(frame) {
    this.frame = { step: 9, lane: 0, ...frame, look: 0 };
    this.strip.step = this.frame.step;
    this.frame.step = this.strip.step;
    paintLakeshore(this.querySelector("canvas"), this.frame);
    this.select(frame.look || 1);
  }

  select(look) {
    const amber = look === 1;
    const name = amber ? "Amber" : "Glacier";
    const change = amber ? "Light the center" : "Trace both edges";
    this.dataset.provider = name;
    this.querySelectorAll(".providers button:not(.detail)").forEach((button, i) => {
      button.setAttribute("aria-pressed", i + 1 === look);
    });
    this.querySelector(".proof span + span").textContent = name;
    this.querySelector(".providers output").textContent = change;
    const canvas = this.querySelector("canvas + canvas");
    canvas.setAttribute("aria-label", `${name}: ${change}`);
    paintLakeshore(canvas, { ...this.frame, look });
    this.range.oninput();
  }

  zoom(active) {
    this.toggleAttribute("zoomed", active);
    this.querySelector(".detail").setAttribute("aria-pressed", active);
  }

  pause() {
    this.strip.pause();
  }

  seek(step) {
    this.strip.step = step;
    this.move(this.strip.step);
  }

  move(step) {
    this.frame.step = step;
    paintLakeshore(this.querySelector("canvas"), this.frame);
    paintLakeshore(this.querySelector("canvas + canvas"), {
      ...this.frame,
      look: this.dataset.provider === "Amber" ? 1 : 2,
    });
    this.notify();
  }

  notify() {
    this.dispatchEvent(new Event("input", { bubbles: true }));
  }
}
customElements.define("path-lens", PathLens);
