// Micro-illustrations for the rack, drawn on a shared 48 × 40 plate.
const symbols = {
  rail: 'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M10 4v16',
  desk: 'M3 4h18v13H3zM12 17v3m-5 0h10',
  book: 'M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  pair: 'M4 4h5v16H3V4zM15 4h6v16h-6z',
  flag: 'M5 21V5c6-6 8 3 15-1v11c-7 4-9-5-15 1',
  reset: 'M4 11a8 8 0 1 1 2 6M4 5v6h6',
  out: 'M10 5H4v15h15v-6M13 4h7v7m0-7L10 14',
  close: 'M6 6l12 12m0-12L6 18',
  idea: 'M9 21h6M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9z',
};
function icons(container) {
  container.querySelectorAll('[data-icon]').forEach((el) => {
    el.insertAdjacentHTML('afterbegin', `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${symbols[el.dataset.icon]}"/></svg>`);
  });
}
function plate(id) {
  const repeat = (n, draw) => Array.from({length:n}, (_, i) => draw(i)).join('');
  const ink = `url(#ink-${id})`;
  const picture = {
    widget: repeat(10, i => `<ellipse cx="24" cy="20" rx="7" ry="17" transform="rotate(${i * 18} 24 20)"/>`),
    library: repeat(3, i => `<path d="M5 ${23-i*7}l19-9 19 9-19 10Z" fill="#15131f"/>`),
    dock: `<path fill="${ink}" d="M3 5h16v30H3zM23 5h22v12H23zM23 21h10v14H23z"/><path stroke-dasharray="2 2" d="M36 21h9v14h-9z"/>`,
    pixels: `<path fill="${ink}" stroke="none" d="M3 9h5v6h5v-5h22v5h5V9h5v8h-5v4h5v5h-8v5H11v-5H3v-5h5v-4H3Z"/><path d="M14 16h4v5h-4zM30 16h4v5h-4zM20 23h8v3h-8z" fill="#181420" stroke="none"/>`,
    swarm: repeat(44,i=>`<circle cx="${24+Math.sin(i*2.38)*Math.sqrt(i)*3}" cy="${20+Math.cos(i*2.38)*Math.sqrt(i)*2.35}" r="${i%4*.29+.44}" fill="currentColor"/>`),
    foil: repeat(6,i=>`<circle cx="24" cy="20" r="${2+i*3.2}"/>`)+`<path d="M24 20 11 9Q15 5 21 3Zm0 0 13 11q-4 4-10 6Z" fill="${ink}"/>`,
    filament: repeat(10,i=>`<path d="M4 ${9+i*.6}C17 ${-5+4*i} 26 ${45-4*i} 44 ${26+i*.5}"/>`),
    relief: repeat(6,i=>`<path transform="translate(0 ${i*3.3})" d="M3 13Q10 16 18 7T31 6 43 9L26 20Z"/>`),
    pulse: `<rect x="2" y="8" rx="12" width="44" height="24"/>` + repeat(9, i => {
      const h = [1,3,6,2,9,4,6,2,1][i];
      return `<path stroke="currentColor" stroke-width="2" d="M${8+i*4} ${20-h}v${h*2}"/>`;
    }),
    patch: `<path stroke-width="2" d="M8 10C30 10 18 30 40 30M8 30C28 30 20 10 40 10"/>` + repeat(4, i => `<circle cx="${i%2?40:8}" cy="${i<2?10:30}" r="4" fill="${ink}"/>`),
    relay: `<path d="M24 5v6M2 17v7m44-7v7"/><rect x="6" y="10" width="36" height="22" rx="10" fill="${ink}"/><rect x="11" y="15" width="26" height="12" rx="6" fill="#141323"/><path stroke-width="3" d="M18 20v2m12-2v2"/>`,
    liquid: `<g fill="${ink}"><path d="M6 31C-2 19 13 17 17 12S35 4 33 15 23 19 20 28 10 37 6 31Z"/><circle cx="37" cy="28" r="6"/></g>`,
    workday: `<circle cx="24" cy="20" r="12" fill="${ink}"/><ellipse cx="24" cy="20" rx="23" ry="7" transform="rotate(-32 24 20)"/><circle cx="39" cy="8" r="3" fill="currentColor"/>`,
    forecast: `<circle cx="31" cy="13" r="10" fill="${ink}"/>` + repeat(5, i=>`<path d="M2 ${23+i*3}q9-8 23-3t21-1"/>`),
  }[id];
  return `<svg class="plate" viewBox="0 0 48 40" aria-hidden="true"><defs><linearGradient id="ink-${id}" x2=".75" y2="1"><stop stop-color="white"/><stop offset=".55" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity=".35"/></linearGradient></defs><g stroke="${ink}">${picture}</g></svg>`;
}
