# Forecast recorder

Open [Orbit → Learning](../index.html#learning) directly in Edge. All history, checks and provider effects are fictional. No requests, model calls or persistence.

- Drag the paper’s pin or use arrows, Home and End to test a work-minute budget. The arrows below step through individual comparable runs, including ties. **First pass only** removes correction minutes without deleting any runs. Try a different specialist or provider: the dashed line is the original plan. These previews never edit the shared schedule.
- Pick a task on the run strip. The bars follow scheduled start and finish, not elapsed wall time. Orange marks reports; a completed teal bar requires verification. **Failure** demonstrates a 100% claim with only a mask, not a passing collision replay. **Early** shortens this task by eight minutes but saves only seven on the default plan because the lighting branch takes over.
- Advance to feedback. Each task gains the just-finished work sample for its next forecast. A collision retry counts as rework; verification and wait minutes stay separate. Preference never changes speed or releases a variant. Rewinding discards this observation.

## Editable recipe

`index.js` owns the original synthetic slips, fitting and SVG isolines. Each family starts with 36 runs normalized to a 20-minute fitted job. `O.calibration(state, task)` returns the factor and spread used by Plan. The opt-in third argument adds the step-11 observation from the host snapshot, not a second correction to the finished forecast. The fixture uses delivered work from the scenario schedule as its observed outcome, not a stopwatch. Split tasks use their parent’s family and their own work minutes.

Fit = skill × provider × familiarity × difficulty. Multiply by (mean first-pass ratio + mean correction ratio). Plan applies the priority pace, rounds minutes, then adds the incident, checks and waits. The spread uses the P10–P90 half-width divided by the mean plus 0.32 times missing confidence, clamped to 10–55%. This is an illustrative planning range, not a statistical confidence interval.

The graph smooths clean and corrected observations using a shared Gaussian bandwidth of one thirtieth of the visible span. Coverage and ranks use unsmoothed observations. `style.css` draws the paper, grid, scale and press feedback. It stacks at narrow panel sizes; reduced motion removes press movement. No raster assets or animation runtime.

With the repository’s existing UI dependencies and Edge, run `node design/orbit/learning/check.mjs` from the root. It exercises the live offline host and planner rather than a second set of test fixtures.
