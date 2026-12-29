# Orbit magnetic dock

Load `style.css` and `index.js` in the offline console. The shell provides Orbit’s tokens, `Orbit.icon`, a sized root and these callbacks:

```js
const dock = OrbitDock(root, {
  tools: {scene:'Causeway', room:'Room', plan:'Plan'},
  layout: {axis:'x', ratio:.65,
    a:{tabs:['scene','room'], active:'scene'}, b:{tabs:['plan'], active:'plan'}},
  mount, rim, change
});
```

Layouts are nonempty binary trees. Each tool occurs at most once. `x` divides columns; `y` divides rows. Ratios are the first child’s share excluding the handle. `open(id)` selects an existing tool or adds a known tool to the current group. `visible()` lists mounted ids in layout order. `snapshot()` clones the layout and stores the active group’s panel id as `current` for the compact carousel, without temporary focus or size constraints. Save it before `destroy()` and pass it back on desk changes.

`mount(element,id)` receives a connected `.orbit-panel[data-panel]` and returns a disposer. The dock retains continuously visible panels across rearrangements and calls the disposer before removal. `rim(host)` receives the empty layer behind a group and returns `{destroy,kick}`. Only the rim receives drop impulses; reduced motion suppresses them. `change()` runs after commits, selection and visibility changes, not every resize sample.

## Controls

- Drag a tab with mouse, pen or touch. The highlighted rectangle shows its final bounds. Drop near an edge to split or in the middle to stack. Hold Shift for a swap. Escape, pointer cancellation or dropping without a preview cancels.
- **Arrange** (ellipsis) lists every tab in the group, including clipped tabs. Select a destination and use the direction buttons, **Stack**, **Swap** or **Collapse**. Collapse combines the whole source group with its destination. No tools are discarded.
- Left/Right and Home/End select tabs. Drag a separator or focus it and use the corresponding arrows (Shift for larger increments), Home or End. **Focus panel** fills the desk; **Restore layout** returns to the tree.
- A group needs 260 × 190 px including its rim. Below 560 px wide, or when the recursive minimum cannot fit, the carousel shows one panel at a time. Previous/Next and arrow keys cycle all desk tabs. Growing the desk restores its splits.

## Check

From the repository root run `node design/orbit/dock/check.mjs` with the existing UI Playwright Core installation and Edge. `BROWSER_CHANNEL` overrides the browser. Set `CAPTURE` to an output directory for desktop, preview and compact PNGs. The check uses an in-memory offline page with real Orbit icons and Reef rims, stub instruments and simulated pointer/touch input.
