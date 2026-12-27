// Original 120-unit vinyl figurines. One symbol per identity, shared by map, route and inspector.
function makeRelayBots(agents) {
  const mirror = shape => `${shape}<g transform="translate(120 0) scale(-1 1)">${shape}</g>`;
  const ears = {
    crown: `<path d="M39 35 31 9l18 10L60 3l11 16L89 9l-8 26Z" fill="url(#gold)" stroke="#ffecab" stroke-width="2" stroke-linejoin="round"/>
      <path d="m60 14 5 7-5 7-5-7Z" fill="#f88140"/>`,
    halo: `<g transform="rotate(-11 60 17)"><ellipse cx="60" cy="17" rx="32" ry="8" fill="none" stroke="url(#gold)" stroke-width="6"/><path d="M29 15q14-10 51-4" fill="none" stroke="#fff7d3" stroke-width="2"/></g>`,
    fins: mirror(`<path d="M24 54Q5 44 4 10q21 9 35 33Z"/><path d="M24 43 11 22l23 20Z" fill="#462faf"/><path d="M18 47 3 34l8 27Z"/>`),
    cat: mirror(`<path d="M16 59q-3-32 3-45 4-8 32 21Z"/><path d="M24 41q-1-10 0-17l14 12Z" fill="#643597"/><path d="M25 38v-9l9 7Z" fill="#ffabeb"/>`),
    rabbit: `<g transform="rotate(-16 38 43)"><rect x="26" y="1" width="22" height="52" rx="11"/><rect x="32" y="7" width="10" height="33" rx="5" fill="#c83171"/><path d="M31 6q9-7 14 2" fill="none" stroke="#fff8" stroke-width="2"/></g>
      <path d="M68 36Q72-1 96 8q17 8 9 27-8 7-15-10l-3 18Z"/><path d="M74 33q6-24 19-19-8 0-11 21Z" fill="#c83171"/>`,
    volt: mirror(`<path d="M31 61 5 28l14 4L12 7l36 31Z"/><path d="m32 42-9-17 16 15Z" fill="#fbffba"/>`),
    radar: `<g transform="rotate(14 84 40)"><rect x="82" y="11" width="5" height="35" rx="2"/><circle cx="84.5" cy="12" r="8"/><circle cx="82" cy="10" r="3" fill="#fff9"/></g>
      <path d="m22 48-6-18 17 6Z"/>`,
    sprout: `<path d="M60 37Q22 40 22 9q32-2 38 22Q61 5 96 4q1 30-36 33Z"/><path d="M60 37 40 20M60 37l20-20" stroke="#23515b" stroke-width="3"/>`,
    twin: mirror(`<path d="M34 43 25 15" stroke="currentColor" stroke-width="5"/><circle cx="25" cy="15" r="10"/>`),
    cap: `<path d="M19 51Q21 19 60 19t41 32Z"/><path d="M32 31q8-7 22-7" fill="none" stroke="#fff8" stroke-width="4"/><circle cx="61" cy="16" r="8"/>`,
    flower: `<path d="M67 39 82 18" stroke="currentColor" stroke-width="5"/><path d="M74 21C53 7 81-3 83 11c8-21 29 1 11 9 22 2 7 26-7 13C71 50 60 26 74 21Z"/><circle cx="84" cy="21" r="6" fill="#fff299"/>`,
    bolts: `<path d="M43 41 34 6l21 13L62 4l20 36Z"/>`,
    ring: `<circle cx="60" cy="23" r="17"/><circle cx="60" cy="23" r="9" fill="#141927"/>`,
    horn: mirror(`<path d="M22 64Q-3 55 8 19q11 20 27 16Z"/>`),
    star: `<path d="m60 2 7 13 15 2-11 11 3 15-14-7-14 7 3-15-11-11 15-2Z"/>`
  };
  const eyes = {
    round: mirror(`<rect x="38" y="56" width="11" height="19" rx="5.5"/>`),
    smile: mirror(`<path d="M34 69q9-19 19 0" stroke="currentColor" stroke-width="6.5" stroke-linecap="round" fill="none"/>`),
    wink: `<rect x="38" y="56" width="11" height="18" rx="6"/><path d="m72 59 12 8-13 4" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`,
    star: mirror(`<path d="m43 51 4 10 9 4-9 4-4 10-4-10-9-4 9-4Z"/>`),
    bold: mirror(`<path d="M35 54 51 60v8a7 7 0 0 1-14 0Z"/>`),
    dots: mirror(`<circle cx="43" cy="66" r="7"/>`),
    sleepy: mirror(`<path d="M35 63q7 12 17 1" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>`),
    visor: `<rect x="30" y="59" width="60" height="12" rx="6"/><path d="m54 57-6 15m15-15-6 15" stroke="#04132c" stroke-width="5"/>`
  };
  const heads = {
    dome: 'M16 64Q16 29 60 29t44 35Q104 99 60 99T16 64Z',
    cube: 'M15 62Q15 32 41 32h38q26 0 26 30v8q0 27-27 27H42Q15 97 15 70Z',
    oval: 'M12 68Q12 32 60 32t48 36Q108 98 60 98T12 68Z'
  };
  const art = Object.entries(agents).map(([key, a]) => {
    const [light, color, shade, lens] = a.paint;
    const body = `url(#shell-${key})`;
    const mask = `url(#face-${key})`;
    const trim = `url(#trim-${key})`;
    const cheek = ['smile', 'wink', 'dots', 'sleepy'].includes(a.mood);
    const face = `<g transform="translate(${a.turn || 0} 0)">
      <path d="M21 66q0-25 39-25t39 25q0 26-39 26T21 66Z" fill="${shade}"/>
      <path d="M22 67q0-23 38-23t38 23q0 23-38 23T22 67Z" fill="${mask}" stroke="#131634" stroke-width="2"/>
      <path d="M26 62q6-21 51-14-27 1-40 15Z" fill="white" opacity=".12"/>
      <path d="M30 57q8-9 23-9" fill="none" stroke="#fff6" stroke-linecap="round" stroke-width="2"/>
      <g color="${lens}" fill="${lens}">
        <g opacity=".45" filter="url(#led)">${eyes[a.mood]}</g>${eyes[a.mood]}
        ${a.mood === 'visor' ? '' : `<path d="M55 74q5 7 10 0" stroke="${lens}" fill="none" stroke-width="3" stroke-linecap="round"/>`}
      </g>
      ${cheek ? mirror('<ellipse cx="34" cy="77" rx="6" ry="2.5" fill="#fd78ab" opacity=".9"/>') : ''}
    </g>`;
    return `<linearGradient id="shell-${key}" x1=".3" y1="0" x2=".57" y2="1">
        <stop stop-color="${light}"/><stop offset=".25" stop-color="${color}"/><stop offset=".77" stop-color="${color}"/><stop offset="1" stop-color="${shade}"/>
      </linearGradient>
      <radialGradient id="face-${key}" cx=".47" cy=".4" r=".7"><stop stop-color="#090c1c"/><stop offset=".63" stop-color="#11132c"/><stop offset="1" stop-color="${shade}"/></radialGradient>
      <linearGradient id="trim-${key}"><stop stop-color="${shade}"/><stop offset=".3" stop-color="${light}"/><stop offset=".66" stop-color="${color}"/><stop offset="1" stop-color="${shade}"/></linearGradient>
      <symbol id="bot-${key}" viewBox="0 0 120 120">
        <g fill="${body}" color="${color}">
          ${mirror(`<g transform="rotate(26 33 97)"><rect x="25" y="88" width="16" height="25" rx="8" fill="${trim}"/><path d="M28 100v4" stroke="#fffa" stroke-width="2.5" stroke-linecap="round"/></g>`)}
          <path d="M38 89h44l-1 12q-1 16-21 16t-21-16Z" fill="${trim}"/>
          <rect x="48" y="99" width="24" height="11" rx="5.5" fill="#151637"/><rect x="53" y="102" width="14" height="4" rx="2" fill="${lens}"/>
          <g transform="rotate(${a.tilt || 0} 60 72)">
            ${ears[a.shape]}
            ${mirror(`<rect x="5" y="54" width="16" height="26" rx="8" fill="${trim}"/><rect x="10" y="50" width="13" height="34" rx="6"/><rect x="8" y="58" width="4" height="12" rx="2" fill="${light}"/>`)}
            <path d="${heads[a.head]}" fill="${shade}" transform="translate(0 2)"/>
            <path d="${heads[a.head]}"/>
            <path d="M29 43q8-9 28-9" fill="none" stroke="white" opacity=".59" stroke-width="3.5" stroke-linecap="round"/>
            ${face}
            ${a.shape === 'radar' ? `<circle cx="76" cy="65" r="17" fill="#b8eaff26" stroke="url(#gold)" stroke-width="3"/><path d="m88 77 7 8" stroke="url(#gold)" stroke-width="5" stroke-linecap="round"/>` : ''}
            ${a.shape === 'cap' ? `<path d="M19 49q20-12 83-7l11 6q-4 6-28 1T19 49Z"/>` : ''}
          </g>
        </g>
      </symbol>`;
  });
  document.querySelector('.symbols defs').insertAdjacentHTML('beforeend', `
    <linearGradient id="gold"><stop stop-color="#ff9a45"/><stop offset=".46" stop-color="#fff1a0"/><stop offset="1" stop-color="#ffaf30"/></linearGradient>
    <filter id="led" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
    ${art.join('')}`);
  return key => `<svg class="bot" viewBox="0 0 120 120" aria-hidden="true"><use href="#bot-${key}"/></svg>`;
}
