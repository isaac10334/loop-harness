// Identical controls and dialogs for every Magnetic Dock host, including file://.
document.querySelector('[data-dock-actions]').outerHTML = `
      <ui-button><button id="instruments" aria-label="Instruments" title="Add or find instruments" popovertarget="catalog"><i data-icon="arrange"></i><span>Instruments</span></button></ui-button>
      <button id="finish" aria-label="Panel material" title="Panel material" popovertarget="finish-shelf"><i class="swatch" data-look="liquid"></i><span>Liquid</span></button>
      <div id="finish-shelf" popover aria-labelledby="finish-title">
        <div class="title"><h2 id="finish-title">Panel material</h2><output id="renderer">Starting…</output></div>
        <div id="surfaces"></div>
        <label for="inset">Panel inset<input id="inset" type="range" min="0" max="22" value="6"><output for="inset">6 px</output></label>
        <button id="inherit" hidden>Follow parent material and inset</button>
        <label for="depth">Intensity<input id="depth" type="range" value="100" min="0" max="250"><output id="intensity-value" for="depth">100%</output></label>
        <div id="liquid-levels" role="group" aria-label="Liquid intensity">
          <button data-level="8" aria-pressed="false">Subtle</button>
          <button data-level="48" aria-pressed="false">Fluid</button>
          <button data-level="100" aria-pressed="true">Wild</button>
          <button data-level="250" aria-pressed="false">Max</button>
        </div>
        <div id="contour" hidden>
          <label for="smooth">Smooth rim<input id="smooth" type="range" min="0" max="100"><output for="smooth"></output></label>
          <label for="radius">Rim radius<input id="radius" type="range" min="6" max="56"><output for="radius"></output></label>
          <label for="soften">Join softness<input id="soften" type="range" min="0" max="100"><output for="soften"></output></label>
          <label for="stretch">Drag stretch<input id="stretch" type="range" min="0" max="100"><output for="stretch"></output></label>
          <label for="ripples">Ripples<input id="ripples" type="range" min="0" max="100"><output for="ripples"></output></label>
        </div>
      </div>
      <button id="undo" title="Undo layout (Ctrl Z)" aria-label="Undo layout" disabled><i data-icon="undo"></i><span>Undo</span></button>
      <button id="redo" title="Redo layout (Ctrl Shift Z)" aria-label="Redo layout" disabled><i data-icon="undo"></i></button>
      <button id="reset" title="Reset layout" aria-label="Reset layout"><i data-icon="reset"></i><span>Reset</span></button>
      <button id="inspect" aria-pressed="false" aria-label="Inspect panels" aria-keyshortcuts="i" title="Inspect panel sizing (I)"><i data-icon="inspect"></i><span>Inspect</span></button>
      <button id="help" title="Dock guide" aria-label="Dock guide"><i data-icon="guide"></i><span>Dock guide</span></button>`;
document.querySelector('[data-dock-status]').outerHTML = `
    <div id="hint"><i data-icon="move"></i>Drag a tab<span>Center stacks · Hold then drag to swap · Z shows zones</span></div>
    <div id="back-hint"><i data-icon="inspect"></i>Drag a divider to try the fit.<span> Pull past a size guide to stretch. Esc to flip back.</span></div>
    <div id="shelf" aria-label="Folded groups" role="group"></div>
    <div id="rail"><i data-icon="float"></i>Drop here to float</div>
    <span id="gpu-status" aria-hidden="true"></span><div id="counts"></div>`;
document.querySelector('[data-dock-dialogs]').outerHTML = `
  <div id="catalog" popover aria-labelledby="catalog-heading">
    <h2 id="catalog-heading">Instruments</h2>
    <ui-scroll-area><ui-scroll-area-viewport aria-label="Instrument library"><ui-scroll-area-content id="catalog-items"></ui-scroll-area-content></ui-scroll-area-viewport>
      <ui-scroll-area-scrollbar><ui-scroll-area-thumb></ui-scroll-area-thumb></ui-scroll-area-scrollbar>
    </ui-scroll-area>
  </div>
  <div id="notice" class="sr" role="status"></div>
  <div id="stack-modes" popover aria-label="Stack view">
    <strong>Stack view</strong>
    <ui-button><button data-view="tabs"><span><b>Tabs</b>Named tabs</span></button></ui-button>
    <ui-button><button data-view="keys"><span><b>Keys</b>Compact icons</span></button></ui-button>
    <ui-button><button data-view="fan"><span><b>Fan</b>Side carousel</span></button></ui-button>
    <ui-button><button data-view="drum"><span><b>Drum</b>Vertical carousel</span></button></ui-button>
  </div>
  <dialog id="guide" aria-labelledby="guide-title"></dialog>
  <dialog id="arranger" aria-labelledby="move-title">
    <h2 id="move-title">Arrange panels</h2>
    <label>Move<select id="moving"></select></label>
    <label>To<select id="destination"></select></label>
    <div id="choices"></div>
    <details id="splices"><summary>Insert along a divider</summary><div></div></details>
    <div class="actions"><button id="cancel">Cancel</button><button id="exchange" data-zone="swap">Swap</button><button id="close-tab">Close tab</button><button id="compact" data-zone="fold">Fold</button><button id="detach"><i data-icon="float"></i>Float</button></div>
  </dialog>`;
