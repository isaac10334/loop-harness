class RouteStrip extends HTMLElement {
  #step = 9;
  #timer;
  #toggle;
  #range;
  #stops;
  #ticks;

  connectedCallback() {
    if (this.#range) return;
    this.innerHTML = `
      <button type="button" class="route-toggle">
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" fill="currentColor">
          <path class="route-play" d="M6 4.9a1 1 0 0 1 1.53-.85l8.15 5.1a1 1 0 0 1 0 1.7l-8.15 5.1A1 1 0 0 1 6 15.1Z"/>
          <path class="route-pause" d="M5 4h3.5v12H5zm6.5 0H15v12h-3.5z"/>
          <path class="route-replay" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M4 3v5h5M4 8a6.5 6.5 0 1 1 .6 5.3"/>
        </svg>
      </button>
      <div class="route-timeline">
        <div class="route-track" aria-hidden="true">
          ${Array.from({ length: 11 }, () => '<i></i>').join("")}
        </div>
        <input type="range" min="0" max="10" step="1" aria-label="Replay position">
        <button type="button" data-step="10">Approach</button>
        <button type="button" data-step="6">First turn</button>
        <button type="button" data-step="0">Seal</button>
      </div>
      <div class="route-count"><b></b><span></span></div>`;
    this.#toggle = this.querySelector(".route-toggle");
    this.#range = this.querySelector("input");
    this.#stops = this.querySelectorAll("[data-step]");
    this.#ticks = this.querySelectorAll(".route-track i");
    this.#toggle.onclick = () => this.#timer ? this.pause() : this.#play();
    this.#range.onpointerdown = this.#range.onkeydown = () => this.pause();
    this.#range.oninput = (event) => {
      event.stopPropagation();
      this.pause();
      this.#move(10 - this.#range.valueAsNumber);
    };
    this.#range.onchange = (event) => event.stopPropagation();
    for (const button of this.#stops) {
      const step = Number(button.dataset.step);
      this.#ticks[10 - step].className = "route-stop";
      button.onpointerdown = () => this.pause();
      button.onclick = () => {
        this.pause();
        this.#move(step);
      };
    }
    this.#render();
  }

  static observedAttributes = ["hidden"];

  attributeChangedCallback() {
    if (this.hidden) this.pause();
  }

  disconnectedCallback() {
    this.pause();
  }

  get step() {
    return this.#step;
  }

  set step(value) {
    this.pause();
    if (!Number.isFinite(value)) return;
    this.#step = Math.max(0, Math.min(10, Math.round(value)));
    if (this.#range) this.#render();
  }

  #move(step) {
    if (this.#step === step) return;
    this.#step = step;
    if (!step) this.pause();
    this.#render();
    this.dispatchEvent(new CustomEvent("routechange", { bubbles: true, detail: { step } }));
  }

  #onVisibility = () => {
    if (document.hidden) this.pause();
  };

  #play() {
    if (document.hidden || this.hidden || !this.isConnected) return;
    document.addEventListener("visibilitychange", this.#onVisibility);
    this.#timer = setInterval(() => {
      if (!this.checkVisibility({ visibilityProperty: true })) this.pause();
      else this.#move(this.#step - 1);
    }, 650);
    if (!this.#step) this.#move(10);
    else this.#renderToggle();
  }

  pause() {
    if (!this.#timer) return;
    clearInterval(this.#timer);
    this.#timer = null;
    document.removeEventListener("visibilitychange", this.#onVisibility);
    this.#renderToggle();
  }

  #renderToggle() {
    const action = this.#timer ? "Pause" : this.#step ? "Play" : "Replay";
    if (this.#toggle.dataset.action === action) return;
    this.#toggle.dataset.action = action;
    this.#toggle.title = `${action} route`;
    this.#toggle.setAttribute("aria-label", this.#toggle.title);
  }

  #render() {
    const position = 10 - this.#step;
    const unit = this.#step === 1 ? "step left" : "steps left";
    let landmark = "";
    for (const button of this.#stops) {
      if (Number(button.dataset.step) === this.#step) {
        button.setAttribute("aria-current", "step");
        landmark = `${button.textContent}, `;
      } else button.removeAttribute("aria-current");
    }
    this.#range.value = position;
    this.#range.setAttribute("aria-valuetext", `${landmark}${this.#step} ${unit}`);
    this.querySelector(".route-count b").textContent = this.#step;
    this.querySelector(".route-count span").textContent = unit;
    this.style.setProperty("--route-progress", `${position * 10}%`);
    this.#ticks.forEach((tick, i) => {
      tick.classList.toggle("route-past", i < position);
      tick.classList.toggle("route-now", i === position);
    });
    this.#renderToggle();
  }
}
customElements.define("route-strip", RouteStrip);
