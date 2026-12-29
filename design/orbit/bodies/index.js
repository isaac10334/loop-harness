// Original Orbit field specimens. All geometry uses a 200-unit square; no shared SVG defs.
(() => {
  const O = window.Orbit ??= {};
  const poses = ['idle', 'speaking', 'listening', 'working', 'waiting', 'blocked', 'attention'];
  const ink = '#0b1c26', bone = '#fff2da', brass = '#ffae55', coral = '#ff705d';
  const repeat = (n, fn) => Array.from({length:n}, (_, i) => fn(i)).join('');
  const f = n => Math.round(n * 10) / 10;
  const group = (content, transform = '', cls = '') => `<g${transform ? ` transform="${transform}"` : ''}${cls ? ` class="ob-${cls}"` : ''}>${content}</g>`;
  const path = (d, fill, stroke = 'none', width = 1) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const line = (d, stroke, width) => path(d, 'none', stroke, width);
  const dot = (x, y, r, fill) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}"/>`;
  const oval = (x, y, rx, ry, fill) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
  const ring = (x, y, r, stroke, width, dash = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  const mix = (a, b, t) => '#' + [1,3,5].map(i => {
    const byte = hex => parseInt(hex.slice(i,i+2), 16);
    return Math.round(byte(a) * (1-t) + byte(b) * t).toString(16).padStart(2,'0');
  }).join('');
  const flash = (x, y, s, color) => group(path('M0 -10 Q1 -1 8 0 Q1 1 0 10 Q-1 1 -8 0 Q-1 -1 0 -10', color), `translate(${x} ${y}) scale(${s})`);
  const surprise = () => group(line('M163 32l8 -14 M171 40l16 -8 M175 50l12 1', brass, 5), '', 'call');
  const voice = (color, scale = 1) => group([11,24,35,18,26].map((h,i) =>
    group(line(`M${(i-2)*8} ${-h/2}v${h}`,color,5), '', `voice ob-v${i}`)).join(''), `translate(100 100) scale(${scale})`);

  // Gyroscopic camera: ceramic arc, pivoted acoustic vanes and a brass focus wheel.
  function machine({a, pale, shade, state, detail, seed, gradient}) {
    const paint = gradient('linear', [pale, a, shade, mix(shade,ink,.6)], 'x2="38%" y2="100%"');
    const metal = gradient('linear', ['#945537','#ffca77','#fff6c0','#dc843f','#723d2c','#fec76c'], 'x2="86%" y2="25%"');
    const lens = gradient('radial', ['#40737b','#19394a','#091521','#06121a'], 'cx="30%" cy="20%" r="74%"');
    const light = gradient('radial', [bone, pale, a, shade]);
    const pivot = (x, y, r) => dot(x,y,r,ink) + dot(x,y,r*.8,metal) + dot(x,y,r*.45,'#76432b') + line(`M${x-r*.32} ${y+r*.2}l${r*.64} ${-r*.4}`,bone,1.3);
    const vanes = [-1,1].map(side => {
      const angle = [8,16,side === 1 ? 26 : -8,-6,95,105,-6][state];
      const blade = path('M29 99Q15 77 15 49L22 19Q25 13 30 19L40 44L37 97Z',metal,ink,3) +
        path('M25 25L35 45L33 84L22 63L21 47Z',paint,ink,2) + line('M25 32L25 54',bone,2) +
        (detail ? line('M22 61l11 8m-10 -3l10 8m-9 -3l9 8',ink,1.4) : '');
      return group(group(blade,`rotate(${angle} 30 98)`) + path('M38 86H24Q12 86 12 99V109Q12 121 26 121H38Z',paint,ink,3) + pivot(23,102,9), side === 1 ? 'translate(200 0) scale(-1 1)' : '');
    }).join('');
    const tilt = [0,-3,9,-5,0,0,-3][state];
    const shell = path('M27 100C27 48 57 28 100 28S173 48 173 100V116Q173 158 120 171L112 179H88L80 171Q27 158 27 116Z',paint,ink,3) +
      line('M32 86Q39 33 97 33',bone,2.5) + line('M33 119Q38 148 71 160M166 119Q161 148 128 160',ink,2.5) +
      path('M82 30L87 21H113L118 30L113 43H87Z',metal,ink,2) + line('M92 28h16',ink,4) + line('M88 176h24m-22 5h20m-16 5h12',metal,4) +
      (detail ? repeat(3,i => line(`M${34+i*3} ${81-i*6}l7 2 M${166-i*3} ${81-i*6}l-7 2`,ink,2)) : '') +
      dot(100,100,63,ink) + ring(100,100,58,metal,6) + ring(100,100,52,'#42505a',3) +
      group(ring(100,100,54,bone,2,detail ? '1 6.07' : '3 11.14') + ring(100,100,57,a,5,'33 86.38'),'',state===3?'spin':'') +
      dot(100,100,49,lens) + ring(100,100,46,'#7595a2',1) +
      path('M61 88Q82 40 130 69Q96 63 88 86Z','#b7f3ff33') + oval(80,71,9,3,'#eafcffaa') +
      line('M126 133L134 125M135 121L137 117',a,2) + pivot(40,116,5) + pivot(160,116,5) +
      (detail ? repeat(3,i => dot(94+i*6,168,1.6, i===seed%3 ? bone : ink)) : '');
    const eyes = [
      dot(100,100,25,light) + dot(100,100,14,ink) + dot(95,94,5,bone),
      voice(pale,1.35),
      dot(113,94,20,light) + dot(117,92,12,ink) + dot(120,88,4,bone) + group(line('M90 118Q68 100 89 81M80 124Q53 100 79 75',a,4),'','echo'),
      group(ring(100,100,28,pale,6,'19 25') + ring(100,100,18,a,4,'12 16.27'),'','spin') + dot(100,100,8,bone),
      group(line('M75 102Q100 117 125 102',pale,6),'','rest'),
      line('M82 82l36 36M118 82l-36 36',coral,10),
      group(line('M100 74v30',brass,11) + dot(100,124,6,bone),'','call')
    ];
    return group(vanes + shell + eyes[state],`rotate(${tilt} 100 100)`);
  }

  // Moon jelly. Project rows of luminous plankton onto a half-ellipsoid;
  // the same sine field displaces ribbon edges and the chains of trailing particles.
  function bloom({a, pale, shade, state, detail, seed, gradient}) {
    const skin = gradient('radial', [bone, pale, a, shade, a], 'cx="35%" cy="15%" r="88%"');
    const silk = gradient('linear', [shade, a, pale, brass], 'x2="0%" y2="100%"');
    const cap = 'M23 95C23 55 48 15 99 15C147 15 177 50 177 95Q177 117 154 107Q142 125 122 111Q99 128 78 111Q56 125 46 107Q23 117 23 95Z';
    const strands = (back) => repeat(back ? 6 : 5,i => {
      const u = i - (back ? 2.5 : 2), start = 100 + u * 20;
      const length = (state === 4 ? 41 : 72) - Math.abs(u)*7 + 8*Math.sin(i*7+seed);
      const point = t => {
        const spread = [1,1.6,1.1,-1.25,.56,.42,1.9][state];
        const phase = t * (state===3 ? 9 : 6) + i + seed%7;
        return [f(start + (spread-1)*u*18*t + 12*t*Math.sin(phase)), f(102 + length*t)];
      };
      const n = detail ? 20 : 8;
      if (back) return detail ? repeat(n+1,k => dot(...point(k/n),1.6 - .9*k/n,k===n?brass:pale)) : '';
      let left = '', right = '';
      for (let k=0; k<=n; k++) {
        const [x,y] = point(k/n), r = (1-k/n)*(4.8 + Math.cos(k/n*9+i)*2.1)+.7;
        left += `${f(x-r)} ${y} `;
        right = `${f(x+r)} ${y} ${right}`;
      }
      return path(`M${left}${right}Z`,silk) + dot(...point(1),3.5,brass);
    });
    const spots = detail ? repeat(15, i => {
      const u = (i-7)/7.6;
      return repeat(14, j => {
        const t = (j+2)/16, alpha = t*Math.PI/2, bend = Math.sin(alpha);
        const x = 100 + 72*bend*u + 3*Math.sin(t*5 + seed%3);
        const y = 18 + 79*(1-Math.cos(alpha)) + 5*bend*(1-u*u);
        if (y>56 && Math.abs(x-100)<40) return '';
        return dot(x,y,.65 + .95*bend + .4*Math.cos(i*3 + t*8), (i+j+seed)%9===0 ? brass : bone);
      });
    }) : '';
    const eye = x => dot(x,78,10,ink) + dot(x+3,74,3.6,bone);
    const face = [
      eye(74)+eye(126)+line('M92 88q8 10 16 0',ink,4),
      eye(74)+eye(126)+group(oval(100,91,10,13,ink)+oval(100,97,6,4,coral),'','talk'),
      eye(85)+eye(132)+line('M99 90l8 1',ink,4) + group(line('M160 48q14 8 12 26M169 37q19 10 18 36',pale,4),'','echo'),
      line('M63 73l22 8-22 7M137 73l-22 8 22 7M94 93h12',ink,6),
      line('M61 78q12 13 24 0M115 78q12 13 24 0',ink,5) + oval(100,93,5,3,ink),
      line('M64 68l19 19M83 68L64 87M117 68l19 19M136 68l-19 19M91 97q8 -9 18 0',ink,6),
      dot(74,78,14,bone)+dot(126,78,14,bone)+eye(74)+eye(126)+dot(100,93,6,ink)
    ];
    const sparkle = repeat(detail ? 22 : 5,i => {
      const t = (i+.25)*2.4 + seed, r = 80 + 12*Math.sin(4*t);
      const x=f(100 + Math.cos(t)*r), y=f(99 + Math.sin(t)*r);
      return i%7===0 ? flash(x,y,.7,brass) : dot(x,y,1.1 + .9*Math.cos(i*6),pale);
    });
    const head = path(cap,skin,pale,2) + path('M40 73Q43 33 82 26Q49 43 40 73M127 28Q157 43 159 76Q149 45 127 28', '#ffffff66') +
      path('M40 96Q77 50 142 74Q119 56 91 61Q54 62 40 96',pale) + spots +
      oval(60,92,9,4,'#ff8c70') + oval(140,92,9,4,'#ff8c70') + face[state];
    const squash = ['','translate(-5 5) scale(1.05 .96)','rotate(12 100 100)','translate(10 -8) scale(.9 1.08)','translate(-6 33) scale(1.06 .72)','translate(-8 21) scale(1.08 .82)','translate(6 -9) scale(.94 1.09)'][state];
    return sparkle + group(strands(true) + strands(false),'',state===3?'swim':'') + group(head,squash) + (state===6?surprise():'');
  }

  // A scored strip folded back on itself. Repeat around the print centre; leave the counter open.
  function glyph({a, pale, shade, state, seed, detail, gradient}) {
    const count = [7 + seed%4, 12, 6, 8, 5, 4, 9][state];
    const fold = [18,6,33,29,8,0,11][state], tip = [84,92,88,81,74,77,94][state];
    const paper = gradient('linear', [bone,pale,a,shade], 'x2="27%" y2="100%"');
    const back = gradient('linear', [a,shade,mix(shade,ink,.34)], 'x2="100%" y2="35%"');
    const petal = (i, front) => {
      const r = tip - (state===1 && i%2 ? 19 : 0), w = Math.round(184/count);
      const color = state===5?coral:state===6?brass:paper;
      const facet = `M-5 -29L${fold-w*.62} ${-r+10}L${fold} ${-r}L${w} -45L4 -29Z`;
      const reverse = `M${fold} ${-r}L${fold+w*.66} ${-r+15}L${w+4} -42L5 -29L${w} -45Z`;
      const crease = `M${fold} ${-r}L${Math.round(w*.36)} -47L4 -29`;
      return group(front ? path(facet,color) + path(`${crease}L${w} -45Z`,a) + (detail ? line(crease,bone,.85) : '') :
        path(reverse,back) + line(`M${fold+w*.66} ${-r+15}L${w+4} -42`,pale,1.3), `rotate(${f(i*360/count)} 0 0)`);
    };
    const marks = [
      flash(100,100,2,pale), voice(bone,.9),
      group(line('M105 85q-26 14 0 30m6 -22q-12 7 0 14',bone,5),'','echo'),
      path('M100 81L119 100L100 119L81 100Z',a)+dot(100,100,7,bone),
      line('M92 88v24M108 88v24',pale,7),
      line('M90 90l20 20M110 90l-20 20',coral,8),
      group(line('M100 82v19',brass,8)+dot(100,114,4,bone),'','call')
    ];
    const fan = repeat(count,i => petal(i,false)) + repeat(count,i => petal(i,true));
    return dot(100,100,32,ink) + group(group(fan, `translate(100 100) rotate(${state===5 ? 45 : 0})`),'',state===3?'spin':state===1?'talk':state===4?'rest':'') + ring(100,100,28,pale,1.6) + marks[state];
  }

  // Skipper, a little puffin in a deck jacket. Articulated wing, collar, head, bill and brows.
  function character({a, pale, shade, state, seed, detail}) {
    const night = '#1b3045', blue = '#385264';
    const shape = (d, fill) => path(d,fill,ink,3.4);
    const boot = x => group(shape('M-10 -11Q-17 -2 -14 6Q-7 12 14 8Q21 3 10 -4L5 -10Z',brass) + line('M3 7l-1 -5M10 7l-2 -4',ink,1.7),`translate(${x} 179)`);
    const body = boot(79) + boot(123) + shape('M63 103Q37 139 56 170Q80 184 137 173Q164 163 138 104Z',a) +
      path('M52 149Q68 169 132 166L144 157L140 170Q98 183 58 169Z',shade) +
      line('M104 107l4 65',ink,3) + line('M109 122l3 45',pale,2) +
      (detail ? line('M62 164Q87 174 135 168',pale,1.1) + shape('M102 123h6l1 9h-7Z',brass) + line('M73 121l-6 13m65 -14l4 9',pale,2) : '') +
      shape('M78 132l20 2v16l-11 5l-10 -6Z',pale) + line('M79 138l18 2',ink,2) + dot(88,143,2,ink) +
      (detail ? line('M114 150h17m-17 4h13',ink,1.8) : '');
    const scarf = shape('M68 110Q40 103 23 126L7 112L17 106L12 95Q40 85 68 110Z',coral) +
      path('M19 94L29 92L36 114L26 121Z',bone) + shape('M56 98Q107 115 143 96L148 111Q121 133 56 114Z',coral) +
      line('M77 108l-4 9M87 109l-4 10',bone,4);
    const crown = seed%2 ? 'M59 41Q42 33 46 19Q57 30 74 23Q66 12 71 9Q81 22 105 18' : 'M58 38Q40 41 38 30Q51 31 64 21Q51 20 52 12Q68 20 91 17';
    const skull = shape(crown + 'C139 14 160 42 157 77Q165 104 132 111Q67 121 46 96Q28 78 58 38Z',night) +
      path('M47 74Q51 42 76 32Q66 44 68 51Q53 52 47 74',blue) +
      path('M54 83C52 56 84 31 108 61C126 31 157 50 154 81C160 101 132 109 108 109Q59 110 54 83Z',bone) +
      path('M58 93Q85 110 138 100Q132 110 97 108Q68 107 58 93','#efcea6') +
      oval(76,87,10,4,'#f39a76') + oval(143,85,7,4,'#f39a76');
    const gaze = [0,1,4,-3,0,0,1][state];
    const eye = (x,y) => oval(x+gaze,y,state===6 ? 8:6,state===6?12:9,ink) + dot(x+gaze+1.8,y-3,2.7,bone);
    const eyes = state===4 ? line('M76 75q7 9 16 0m34 -1q6 8 13 0',ink,4) : eye(85,73) + eye(131,72);
    const brows = ['M76 60q6 -5 11 -3','M76 59q6 -5 13 -3','M76 60q6 -6 13 -3M125 53l11 4','M74 59l17 6m49 -8l-13 7','','M75 63l14 -7m48 6l-11 -6','M74 55q5 -6 15 -4m35 -1q6 -2 13 4'];
    const jaw = state===1 ? group(shape('M95 84Q108 126 130 85Z','#7d383c') + path('M104 97Q110 91 118 98Q110 108 104 97',coral),'','talk') : shape('M95 85Q108 107 130 86Z','#eb6437');
    const bill = jaw + shape('M93 84Q110 65 133 86Q117 92 93 84Z',brass) + path('M112 77Q121 78 130 85L120 86Z',coral) + line('M103 82l5 -2',bone,2.5);
    const cap = shape('M48 50Q57 16 106 19Q137 22 152 47L143 43Q86 28 48 50Z',a) +
      shape('M48 43Q83 23 151 40L154 51Q105 34 45 55Z',pale) +
      path('M58 43l5 -2l-2 8l-5 1ZM67 40l5 -1l-2 8h-5Z',shade) + line('M116 25l9 10',shade,2) + flash(98,38,.85,shade);
    const head = group(skull + eyes + line(brows[state] || 'M77 64h10',ink,3.4) + bill + cap,
      `translate(0 ${[0,-2,0,6,9,4,-4][state]}) rotate(${[-4,-6,10,6,0,-4,0][state]} 100 80)`);
    const wing = shape('M64 120Q46 113 37 134Q25 158 34 165Q47 165 61 143Z',night) + line('M44 135l-5 11',blue,3);
    const left = group(wing,`rotate(${[0,25,2,-46,-51,-72,18][state]} 56 122)`);
    const right = group(wing, `translate(207 0) scale(-1 1) rotate(${[0,37,126,-28,-53,-62,116][state]} 56 122)`);
    const book = group(shape('M87 116h64v45H87Z','#f6bc69') + path('M94 120h53v37H94Z',bone) + line('M102 128h35m-35 7h23m-23 8h30',blue,2) + line('M87 117v43',ink,5),'rotate(-8 120 140)');
    const cue = state===2 ? group(line('M166 61q9 4 8 16m-2 -25q11 5 12 20',pale,4),'','echo') : state===6 ? surprise() : state===5 ?
      group(path('M155 30Q137 48 155 50Q171 50 155 30',pale,ink,2),'','rest') : '';
    return body + scarf + head + (state===3 ? book : '') + right + group(left,'',state===3?'write':'') + cue;
  }

  const systems = {
    machine: {draw:machine, name:'Gimbal', medium:'Mechanical sculpture', part:['Lens open','Voice meter','Vanes tuned','Focus wheel turning','Vanes folded','Shutter jammed','Signal lit']},
    bloom: {draw:bloom, name:'Drift', medium:'Particle creature', part:['Bell open','Bell projecting','Bell tilted','Tendrils weaving','Bell resting','Tendrils drawn in','Tendrils reaching']},
    glyph: {draw:glyph, name:'Pleat', medium:'Parametric glyph', part:['Open folds','Alternating folds','Cupped folds','Rotor engaged','Folds at rest','Locked cross','Signal burst']},
    character: {draw:character, name:'Skipper', medium:'Illustrated puffin', part:['At ease','Bill open','Wing cupped','Taking notes','Eyes closed','Wings crossed','Wing raised']}
  };
  let serial = 0;
  O.body = (person, size = 36, pose = 'idle') => {
    const id = `ob${++serial}-`, defs = [];
    const gradient = (type, colors, coords = '') => {
      const ref = id + defs.length;
      defs.push(`<${type}Gradient id="${ref}" ${coords}>${colors.map((c,i) => `<stop offset="${f(i*100/(colors.length-1))}%" stop-color="${c}"/>`).join('')}</${type}Gradient>`);
      return `url(#${ref})`;
    };
    const system = Object.hasOwn(systems,person.body) ? person.body : 'machine';
    const state = Math.max(0,poses.indexOf(pose));
    const seed = [...String(person.id)].reduce((n,c) => (n*31 + c.charCodeAt(0)) % 997, 1);
    const raw = /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(person.color) ? person.color : '#7fdcca';
    const a = raw.length===4 ? raw.replace(/[^#]/g,c => c+c) : raw;
    const pale = mix(a,'#ffffff',.65), shade = mix(a,'#062033',.58);
    const width = Number.isFinite(size) && size > 0 ? size : 36;
    const art = systems[system].draw({a, pale, shade, state, seed, gradient, detail:width>=88});
    return `<svg class="ob-body" data-form="${system}" data-pose="${poses[state]}" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="${width}" height="${width}" viewBox="0 0 200 200" fill="none" stroke-linejoin="round" stroke-linecap="round">${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${art}</svg>`;
  };

  // The loupe uses a second vector print, not a bitmap enlargement. Both are
  // mounted together so their active pose stays in phase, even through a freeze.
  O.register?.('bodies', root => {
    const profile = () => O.state.people[O.state.selected];
    const ui = O.state.local.bodies ??= {pose:'idle', light:false, still:false};
    const keys = Object.keys(systems);
    const title = s => s[0].toUpperCase() + s.slice(1);
    const options = () => Object.values(O.state.people).filter(p => !p.human)
      .map(p => `<option value="${O.esc(p.id)}">${O.esc(O.name(p.id))}</option>`).join('');
    const action = (name, d, text) => `<button type="button" class="ob-${name}"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>${text}</button>`;
    root.insertAdjacentHTML('beforeend', `<section class="ob-studio" aria-label="Body inspector">
      <div class="ob-tools">
        <div class="ob-who"><label>Agent <select aria-label="Choose agent">${options()}</select></label>
          <button type="button" class="ob-foundry" title="Open Foundry for this agent">Foundry ↗</button></div>
        <div class="ob-forms" role="group" aria-label="Preview a body">${keys.map(k => `<button type="button" data-form="${k}"><span></span><span>${systems[k].name}<small>${systems[k].medium}</small></span></button>`).join('')}</div>
        <button type="button" class="ob-apply"></button>
      </div>
      <div class="ob-stage">
        <div class="ob-info" role="status"><h2></h2><span></span></div>
        <div class="ob-film" aria-hidden="true"></div>
        <div class="ob-bed">
          <div class="ob-dial" aria-hidden="true"></div>
          <div class="ob-art"></div>
          <div class="ob-glass"><div></div></div>
        </div>
        <div class="ob-controls">
          ${action('inspect','M14 14l4 4M9 2a7 7 0 1 1 0 14A7 7 0 1 1 9 2M6 9h6M9 6v6','2× loupe')}
          <span class="ob-hint">Point or use arrow keys</span>
          ${action('light','M10 2a8 8 0 1 0 0 16V2a8 8 0 0 1 0 16M7 6v8M5 8v4','Light')}
          ${action('freeze','M7 4v12M13 4v12','Freeze')}
        </div>
      </div>
      <div class="ob-poses" role="group" aria-label="Preview a state">${poses.map(p => `<button type="button" data-pose="${p}"><span></span>${title(p)}</button>`).join('')}</div>
    </section>`);
    const host = root.querySelector('.ob-studio');
    const el = name => host.querySelector('.ob-'+name);
    const select = host.querySelector('select');
    const forms = [...el('forms').children], frames = [...el('poses').children];
    const press = (node, flag) => node.setAttribute('aria-pressed', String(flag));
    const move = (x,y) => {
      const clamp = n => Math.max(.02,Math.min(.98,n));
      ui.x=clamp(x); ui.y=clamp(y);
      el('bed').style.setProperty('--ob-x',`${ui.x*100}%`);
      el('bed').style.setProperty('--ob-y',`${ui.y*100}%`);
    };
    function controls() {
      for (const [key, button] of [['inspect','inspect'],['still','freeze'],['light','light']]) {
        press(el(button),!!ui[key]);
        host.classList.toggle(`ob-${key}-on`,!!ui[key]);
      }
    }
    el('inspect').onclick = () => { ui.inspect = !ui.inspect; controls(); };
    el('inspect').title = 'Inspect details · point or use arrow keys';
    el('light').onclick = () => { ui.light = !ui.light; controls(); };
    el('freeze').onclick = () => { ui.still = !ui.still; controls(); };
    host.onkeydown = e => {
      if (!ui.inspect) return;
      if (e.key === 'Escape') { ui.inspect = false; controls(); return; }
      if (e.target !== el('inspect')) return;
      const delta = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if (!delta) return;
      e.preventDefault();
      move(ui.x+delta[0]*.05, ui.y+delta[1]*.05);
    };
    function track(e) {
      if (!ui.inspect) return;
      const box = el('bed').getBoundingClientRect();
      move((e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height);
    }
    el('bed').onpointerdown = el('bed').onpointermove = track;
    function choosePose(pose) {
      ui.pose = pose;
      const model = systems[ui.form], person = {...profile(),body:ui.form};
      for (const btn of frames) press(btn,btn.dataset.pose===pose);
      el('info').querySelector('h2').textContent = model.name;
      el('info').querySelector('span').textContent = `${title(pose)} · ${model.part[poses.indexOf(pose)]}`;
      el('art').innerHTML = O.body(person,440,pose);
      el('glass').firstElementChild.innerHTML = O.body(person,880,pose);
      el('film').innerHTML = [24,48].map(n => `<span>${O.body(person,n,pose)}${n} px</span>`).join('');
    }
    function chooseForm(key) {
      ui.form = key;
      const p = profile();
      for (const btn of forms) press(btn,btn.dataset.form===key);
      for (const btn of frames) btn.firstElementChild.innerHTML = O.body({...p,body:key},56,btn.dataset.pose);
      const installed = key===p.body;
      el('apply').setAttribute('aria-disabled',String(installed));
      el('apply').textContent = installed ? '✓ In use' : `Apply to ${O.name(p.id)}`;
      el('apply').title = `${systems[key].name} ${installed ? 'in use by' : 'for'} ${O.name(p.id)}`;
      choosePose(ui.pose);
    }
    function sync() {
      const p = profile();
      if (ui.agent!==p.id || ui.previous!==p.body) ui.form=p.body;
      ui.agent=p.id; ui.previous=p.body;
      select.value=p.id;
      for (const btn of forms) btn.firstElementChild.innerHTML = O.body({...p,body:btn.dataset.form},72);
      chooseForm(ui.form);
    }
    for (const btn of frames) btn.onclick = () => choosePose(btn.dataset.pose);
    for (const btn of forms) btn.onclick = () => chooseForm(btn.dataset.form);
    select.onchange = () => { O.state.selected=select.value; O.emit('people'); };
    el('apply').onclick = () => {
      if (profile().body===ui.form) return;
      profile().body=ui.form;
      O.emit('people');
    };
    el('foundry').onclick = () => O.open('foundry');
    move(ui.x ?? .5,ui.y ?? .44);
    controls(); sync();
    return {update(reason) { if (reason==='people') sync(); }};
  });
})();
