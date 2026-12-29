interface Study {
  name: string;
  label: string;
  ink: string;
  hint: string;
  group: 'Surfaces' | 'Studies';
  path: string;
}

export const studies = {
  widget: {
    name: 'Live widget',
    label: 'Fork in place',
    ink: '#c39fff',
    group: 'Studies',
    path: 'lab/widget/index.html',
    hint: 'Right-click the instrument to fork it. Press F1 inside the study for a live guide.',
  },
  library: {
    name: 'Asset browser',
    label: 'One source, many views',
    ink: '#66cdff',
    group: 'Studies',
    path: 'lab/library/index.html',
    hint: 'Shift-select a range, then open a record and change the way it appears.',
  },
  dock: {
    name: 'Magnetic dock',
    label: 'DAW · Liquid seams',
    ink: '#7cdbc8',
    group: 'Surfaces',
    path: 'lab/dock/index.html',
    hint: 'Drag an instrument by its name. Try Pool at Max for a single glass rim, or flip the panels with Inspect to adjust how they fit.',
  },
  pixels: {
    name: 'Pocket Reef',
    label: 'Interactive pixels',
    ink: '#ff93bc',
    group: 'Surfaces',
    path: 'lab/pixels/index.html',
    hint: 'Steer the axolotl. Tap the reef and change its pixel size.',
  },
  swarm: {
    name: 'Swarm',
    label: 'Particle fields',
    ink: '#ffb260',
    group: 'Surfaces',
    path: 'lab/swarm/index.html',
    hint: 'Bend the particle field. Change its shape and try the vortex.',
  },
  foil: {
    name: 'Foil',
    label: 'Diffraction platter',
    ink: '#8ebcff',
    group: 'Surfaces',
    path: 'lab/foil/index.html',
    hint: 'Turn the record, change the machining and compare its reflective finishes.',
  },
  filament: {
    name: 'Filament',
    label: 'Tension & light',
    ink: '#84efd4',
    group: 'Surfaces',
    path: 'lab/filament/index.html',
    hint: 'Move a pin and pluck the strands. Compare woven gold with phosphor.',
  },
  relief: {
    name: 'Relief',
    label: 'Sculpted surfaces',
    ink: '#ec927d',
    group: 'Surfaces',
    path: 'lab/relief/index.html',
    hint: 'Build up a ridge, carve into it and move the light across the surface.',
  },
  pulse: {
    name: 'Live activity',
    label: 'Motion & drift',
    ink: '#ff8da8',
    group: 'Studies',
    path: 'lab/pulse/index.html',
    hint: 'Run a job, expand it and interrupt it. Test the shift detector with the deliberate glitch.',
  },
  patch: {
    name: 'Patch bay',
    label: 'Properties & bindings',
    ink: '#95df61',
    group: 'Studies',
    path: 'lab/patch/index.html',
    hint: 'Bind a parameter to a signal. Round-trip the patch as JSON or try a broken reference.',
  },
  relay: {
    name: 'Team relay',
    label: 'People & handoffs',
    ink: '#ffd76a',
    group: 'Studies',
    path: 'lab/relay/index.html',
    hint: 'Change the reporting structure, then follow an assignment into a fresh session.',
  },
  liquid: {
    name: 'Liquid layout',
    label: 'VGPU materials',
    ink: '#67e1d5',
    group: 'Surfaces',
    path: 'lab/liquid/index.html',
    hint: 'Drag a tile and tune the material. Check the renderer indicator before comparing performance.',
  },
  workday: {
    name: 'Orbit Studio',
    label: 'A team workday',
    ink: '#ffbf80',
    group: 'Studies',
    path: 'orbit/index.html',
    hint: 'Start the guided run or choose a tool. Follow the missing mask to its source, then record a preference on the phone.',
  },
  forecast: {
    name: 'Forecast',
    label: 'Landing page',
    ink: '#afbeff',
    group: 'Studies',
    path: 'lab/forecast/index.html',
    hint: 'Brief the team, change the weather and compare the two proposals in the scene.',
  },
} satisfies Record<string, Study>;

export type StudyId = keyof typeof studies;

export function isStudy(id: string): id is StudyId {
  return Object.hasOwn(studies, id);
}

export const studyIds = Object.keys(studies).filter(isStudy);

export function studyUrl(id: StudyId, designRoot: URL, level: number): string {
  const url = new URL(studies[id].path, designRoot);
  url.search = id === 'dock' ? 'level=' + (level + 1) : 'surface';
  return url.href;
}
