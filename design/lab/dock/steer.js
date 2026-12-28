// Dock owns placement and proposals. The wheel only resolves and displays a direction.
window.steer = (() => {
  const labels = {top:'Above', east:'Right', bottom:'Below', west:'Left', stack:'Stack', swap:'Swap'};
  const clamp = n => Math.max(0, Math.min(n, 1));
  function size(width, height) {
    return Math.floor(Math.max(1, Math.min(252, Math.max(212, width*.34), width-16, height-16)));
  }

  function pick(dx, dy, prior, rect, diameter) {
    const r = Math.hypot(dx,dy) / diameter;
    const center = prior==='stack' || prior==='swap';
    if (r < (center ? .202 : prior ? .158 : .18)) return 'stack';
    const h = dx<0 ? 'west' : 'east', v = dy<0 ? 'top' : 'bottom';
    // Preserve the visible 45° seams, then blend into panel-relative edge distances.
    const t = clamp((r-.5)/.33), k = t*t*(3-2*t);
    const w = Math.max(1,rect.w), height = Math.max(1,rect.h), unit = Math.min(w,height);
    const x = Math.abs(dx)*(1-k+k*unit/w), y = Math.abs(dy)*(1-k+k*unit/height);
    const hold = 1 + (1-k)*.192; // tan(50°) at the wheel, no bias at distant edges
    return x*(prior===h ? hold : 1) > y*(prior===v ? hold : 1) ? h : v;
  }

  const cap = 'M8 28 A121 121 0 0 1 160 28 Q166.5 33 161 39 L119 81 Q115 85 110 81.5 A48 48 0 0 0 58 81.5 Q53 85 49 81 L7 39 Q1.5 33 8 28Z';
  const layer = '<path d="M2 9 16 2l14 7-14 7zM2 14l14 7 14-7M2 19l14 7 14-7"/>';
  const swap = '<path d="M4 8h23l-5-5m5 5-5 5M28 20H5l5 5m-5-5 5-5"/>';
  const split = '<rect x="2" y="3" width="28" height="22" rx="3"/><rect x="5" y="6" width="22" height="7" rx="1.5" fill="currentColor" stroke="none"/>';
  const lock = '<svg class="steer-lock" viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/></svg>';
  function create() {
    const el = document.createElement('div');
    el.id = 'compass';
    el.hidden = true;
    el.setAttribute('aria-hidden','true');
    el.innerHTML = ['top','east','bottom','west','stack'].map((zone,i) => {
      const hub = zone==='stack';
      return `<i data-zone="${zone}" style="--turn:${i%4*90}deg">${hub ? lock : `
        <svg class="steer-petal" viewBox="0 0 168 92">
          <linearGradient id="steer-${zone}" x2="0" y2="1">
            <stop stop-color="white" stop-opacity=".14"/><stop offset=".45" stop-color="white" stop-opacity=".02"/><stop offset="1" stop-opacity=".22"/>
          </linearGradient>
          <path d="${cap}"/><path d="${cap}" stroke="none" fill="url(#steer-${zone})"/>
          <path class="steer-rim" d="M10 29 A119 119 0 0 1 158 29"/>
          <path class="steer-share" d="M14 29 A116 116 0 0 1 154 29" pathLength="100"/>
        </svg>`}
        <span class="steer-face">
          <svg class="steer-symbol" viewBox="0 0 32 28">${hub ? layer : split}</svg>
          <b>${labels[zone]}</b><small></small>
        </span>
      </i>`;
    }).join('');
    return el;
  }

  function paint(el, {zone, options, ratio, locked}) {
    const hub = el.lastElementChild, action = zone==='swap' ? 'swap' : 'stack';
    if (hub.dataset.zone!==action) {
      hub.dataset.zone = action;
      hub.querySelector('.steer-symbol').innerHTML = action==='swap' ? swap : layer;
      hub.querySelector('b').textContent = labels[action];
    }
    el.toggleAttribute('data-locked',!!locked);
    for (const item of el.children) {
      const key = item.dataset.zone, enabled = !!options[key], lit = key===zone && enabled;
      item.classList.toggle('disabled',!enabled);
      item.classList.toggle('lit',lit);
      const value = item.querySelector('small');
      const amount = lit && item!==hub && Number.isFinite(ratio) ? Math.round(clamp(ratio)*100) : null;
      const label = amount===null ? '' : amount+'%';
      if (value.textContent!==label) {
        value.textContent = label;
        item.querySelector('.steer-share').style.strokeDasharray = `${amount ?? 0} 100`;
      }
    }
  }
  return {create, size, pick, paint};
})();
