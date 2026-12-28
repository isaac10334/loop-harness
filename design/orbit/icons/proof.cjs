// Run with Node from anywhere. Creates a flat, grouped proof for VectorCraft, not a runtime input.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const out = path.resolve(__dirname, '../../exports/orbit-icons');
const name = process.argv[2] || 'marks';
if (!/^[a-z0-9-]+$/.test(name)) throw new Error('Expected a proof name containing only lowercase letters, digits or hyphens.');
const Orbit = {register() {}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'index.js'),'utf8'), {window:{Orbit}});
const sheet = Orbit.iconNames.map((id,i) => {
  const [,paths] = Orbit.icon(id).match(/^<svg[^>]*>(.*)<\/svg>$/s);
  return `<g id="${id}" transform="translate(${24+i%6*120} ${24+Math.floor(i/6)*120}) scale(3)">${paths}</g>`;
}).join('\n');
fs.mkdirSync(out, {recursive:true});
fs.writeFileSync(path.join(out,`${name}.svg`),`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="840" viewBox="0 0 720 840">
<rect width="720" height="840" fill="#f3f1df"/>
<g fill="none" stroke="#103438" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
${sheet.replaceAll('currentColor','#103438')}
</g></svg>`,{flag:'wx'});
