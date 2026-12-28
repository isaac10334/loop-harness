'use strict';

// A binding maps a source's full domain into two editable endpoints, including
// reversed ranges. The literal it overrides stays in the file for unbinding.
const Graph = (() => {
  const scalar = (min, max, unit = '%', step = 1) => ({ min, max, unit, step });
  const oscillator = {
    wave: { choices: ['Sine', 'Triangle', 'Ramp'] },
    rate: scalar(0.01, 1, ' Hz', 0.01), depth: scalar(0, 100), phase: scalar(0, 360, '°')
  };
  const schema = {
    pulse: oscillator,
    drift: oscillator,
    weave: {
      shape: { choices: ['Knot', 'Halo', 'Wave', 'Bloom'] },
      scale: scalar(20, 125), strands: scalar(8, 120, ''), twist: scalar(0, 180, '°'),
      width: scalar(5, 100), tilt: scalar(-90, 90, '°')
    },
    light: {
      palette: { choices: ['Solar', 'Arctic', 'Orchid', 'Jade'] },
      intensity: scalar(5, 100), glow: scalar(0, 100), dust: scalar(0, 100)
    }
  };
  const names = Object.keys(schema);
  const inputs = new Map();
  for (const [id, fields] of Object.entries(schema)) {
    for (const [key, spec] of Object.entries(fields)) {
      if (!spec.choices) inputs.set(`${id}.${key}`, spec);
    }
  }
  const sources = new Map([['pulse.signal', scalar(0, 100)], ['drift.signal', scalar(0, 100)], ...inputs]);
  const initial = {
    version: 1,
    nodes: {
      pulse: { wave: 'Sine', rate: 0.08, depth: 88, phase: 20 },
      drift: { wave: 'Triangle', rate: 0.05, depth: 76, phase: 135 },
      weave: { shape: 'Knot', scale: 88, strands: 84, twist: 45, width: 62, tilt: -12 },
      light: { palette: 'Solar', intensity: 76, glow: 64, dust: 58 }
    },
    bindings: {
      'weave.twist': { ref: 'pulse.signal', from: 20, to: 115 },
      'weave.width': { ref: 'drift.signal', from: 45, to: 89 },
      'light.glow': { ref: 'weave.width', from: 25, to: 94 }
    }
  };
  function variant(shape, palette, weave, motion) {
    const patch = structuredClone(initial);
    Object.assign(patch.nodes.weave, { shape }, weave);
    patch.nodes.light.palette = palette;
    Object.assign(patch.nodes.pulse, motion);
    return patch;
  }
  const presets = {
    'Solar braid': initial,
    'Glacial orbit': variant('Halo', 'Arctic', { strands: 58, tilt: -26 }, { rate: 0.14 }),
    'Violet tide': variant('Wave', 'Orchid', { strands: 99, tilt: 5 }, { rate: 0.06 }),
    'Jade bloom': variant('Bloom', 'Jade', { strands: 48, tilt: 18 }, { rate: 0.11 })
  };

  function fields(obj, name, required) {
    if (!obj || Array.isArray(obj) || typeof obj !== 'object') throw Error(`Expected an object at ${name}.`);
    if (!required) return;
    for (const key of required) if (!Object.hasOwn(obj, key)) throw Error(`Missing ${name}.${key}.`);
    if (Object.keys(obj).length !== required.length) throw Error(`Remove unknown fields in ${name}.`);
  }
  function checkValue(value, spec, path) {
    if (spec.choices) {
      if (!spec.choices.includes(value)) throw Error(`${path}: choose ${spec.choices.join(', ')}.`);
    } else if (!Number.isFinite(value) || value < spec.min || value > spec.max ||
               Math.abs(value / spec.step - Math.round(value / spec.step)) > 1e-8) {
      throw Error(`${path}: enter ${spec.min} to ${spec.max} in steps of ${spec.step}.`);
    }
  }

  // Compile only after validating the complete candidate. No expression is
  // interpreted as code, nor is a property followed outside the schema.
  function compile(patch) {
    fields(patch, 'patch', ['version', 'nodes', 'bindings']);
    if (patch.version !== 1) throw Error('Expected patch version 1.');
    fields(patch.nodes, 'nodes', names);
    const incoming = {};
    for (const id of names) {
      incoming[id] = [];
      const node = patch.nodes[id];
      fields(node, id, Object.keys(schema[id]));
      for (const [key, spec] of Object.entries(schema[id])) checkValue(node[key], spec, `${id}.${key}`);
    }
    fields(patch.bindings, 'bindings');
    for (const [path, binding] of Object.entries(patch.bindings)) {
      if (!inputs.has(path)) throw Error(`Unknown binding target: ${path.slice(0, 60)}.`);
      fields(binding, path, ['ref', 'from', 'to']);
      const { ref, from, to } = binding;
      if (!sources.has(ref)) throw Error(`Bad reference at ${path}. Use an existing numeric property or signal.`);
      checkValue(from, inputs.get(path), `${path}.from`);
      checkValue(to, inputs.get(path), `${path}.to`);
      const [id, key] = path.split('.');
      const [source, port] = ref.split('.');
      incoming[id].push({ key, source, port, from, to, domain: sources.get(ref) });
    }
    const order = [], visiting = [];
    function visit(id) {
      if (order.includes(id)) return;
      if (visiting.includes(id)) throw Error(`Binding cycle: ${[...visiting, id].join(' → ')}. Break a link.`);
      visiting.push(id);
      for (const edge of incoming[id]) visit(edge.source);
      order.push(visiting.pop());
    }
    names.forEach(visit);
    return time => {
      const live = {};
      for (const id of order) {
        const node = live[id] = { ...patch.nodes[id] };
        for (const { key, source, port, from, to, domain } of incoming[id]) {
          const x = (live[source][port] - domain.min) / (domain.max - domain.min);
          node[key] = from + (to - from) * x;
          if (key === 'strands') node[key] = Math.round(node[key]);
        }
        if (schema[id] === oscillator) node.signal = signal(node, time * node.rate);
      }
      return live;
    };
  }
  function signal(node, cycles) {
    const t = (cycles + node.phase / 360) % 1;
    const wave = node.wave === 'Sine' ? Math.sin(t * 2 * Math.PI)
      : node.wave === 'Triangle' ? 1 - 4 * Math.abs(t - 0.5) : 2 * t - 1;
    return 50 + wave * node.depth / 2;
  }
  return { schema, names, inputs, sources, initial, presets, compile, signal };
})();
