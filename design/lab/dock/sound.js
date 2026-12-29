import { $, clamp, reduced } from './context';
(() => {
  const presets = [
    ['Solar Drift','Analog pad',112,'#ff8450'],['Night Transit','Deep bass',124,'#8a87ef'],['Sea Glass','Pluck',96,'#5adac2'],
    ['Afterglow','Soft lead',118,'#f1c369'],['Silk Circuit','Digital keys',102,'#eb88b9'],['Polar Bloom','Wide pad',86,'#76a9ef'],
    ['Signal Dust','Sub bass',128,'#e36757'],['Salt Flats','Glass keys',94,'#a6c97d'],['Indigo Sky','Arpeggio',132,'#a997fb']
  ];
  const tracks = ['Kick','Clap','Hi-hat','Synth'], colors=['#ff8450','#ffce74','#72dac6','#ab9bff'];
  const patterns = [[0x8888,0x0808,0x2a26,0x928a],[0x8248,0x0888,0x2256,0xa44a],[0x8924,0x0414,0xaaab,0x8921],[0xa88a,0x0818,0xbfaa,0x9293]];
  const shapes = ['sine','triangle','sawtooth','square'], favorites=new Set([1,3,6]), muted=new Set();
  const knobs = ['Cutoff','Resonance','Decay','Drive'];
  const pad=n=>String(n).padStart(2,'0');
  let patch=0, shape=0, pattern=0, bars=0, playing=false, silent=false, timer, ctx, bus;
  const value=id=>+$(id).value, param=i=>value('k'+i)/100;

  // Draw at the instrument's measured size, only on invalidation or a beat.
  function canvas(el) {
    const ratio=Math.min(devicePixelRatio,2), w=el.clientWidth,h=el.clientHeight;
    const width=Math.floor(w*ratio),height=Math.floor(h*ratio);
    if (el.width!==width) el.width=width;
    if (el.height!==height) el.height=height;
    const c=el.getContext('2d');
    c.setTransform(ratio,0,0,ratio,0,0); c.clearRect(0,0,w,h);
    return {c,w,h};
  }
  function cover(el,i) {
    const c=el.getContext('2d'), color=presets[i][3];
    c.fillStyle=color; c.fillRect(0,0,96,96); c.fillStyle='#17151b';
    c.beginPath(); c.arc(54-(i%3)*7,32,22,0,Math.PI*2); c.fill();
    for(let j=0;j<19;j++) {
      c.beginPath(); c.moveTo(0,96);
      for(let x=0;x<=96;x+=2) c.lineTo(x,43+j*4+Math.sin((x+i*13)/16+j*.15)*12+Math.sin(x*.1+i)*3);
      c.lineTo(96,96);c.fillStyle=j%2 ? color : '#17151b'; c.fill();
    }
  }
  function filter() {
    const q=$('query').value.trim().toLowerCase(), stars=$('stars').ariaPressed==='true';
    let count=0;
    presets.forEach(([name,type],i)=>{
      const show=(name+' '+type).toLowerCase().includes(q) && (!stars || favorites.has(i));
      $('row'+i).hidden=!show; count+=show;
    });
    $('none').hidden=!!count;
  }
  $('patch-list').innerHTML=presets.map(([name,type,bpm],i)=>`<div class="patch-row" id="row${i}"><button class="load" aria-pressed="false"><canvas width="96" height="96" aria-hidden="true"></canvas><span>${name}<small>${type} · ${bpm} BPM</small></span></button><button class="favorite" aria-pressed="${favorites.has(i)}" aria-label="Favorite ${name}">${icon('star')}</button></div>`).join('')+'<p id="none" hidden>No matches. Try another name or clear the star filter.</p>';
  presets.forEach((_,i)=>{
    const row=$('row'+i); cover(row.querySelector('canvas'),i);
    row.firstElementChild.onclick=()=>load(i);
    row.lastElementChild.onclick=e=>{
      if (favorites.has(i)) favorites.delete(i); else favorites.add(i);
      e.currentTarget.ariaPressed=String(favorites.has(i)); filter();
    };
  });
  $('query').oninput=filter;
  $('stars').onclick=e=>{e.currentTarget.ariaPressed=String(e.currentTarget.ariaPressed!=='true');filter();};
  $('next').onclick=()=>load((patch+1)%presets.length);
  $('prev').onclick=()=>load((patch+presets.length-1)%presets.length);
  function load(i) {
    $('row'+patch).firstElementChild.ariaPressed='false'; patch=i;
    $('row'+i).firstElementChild.ariaPressed='true';
    const [name,type,bpm]=presets[i]; $('patch-name').textContent=name; $('type').textContent=type; $('tempo').value=bpm;
    $('scan').value=(68+i*17)%90;
    [62,28,47,34].forEach((v,j)=>$('k'+j).value=12+(v-12+i*(13+j*8))%76);
    updateDials(); waveform(i%4);
  }
  Object.assign(paths,{sine:'M2 12Q7-3 12 12T22 12',triangle:'M2 17 7 6l10 12 5-11',sawtooth:'M2 17 12 6v12L22 7',square:'M2 18V6h10v12h10V6'});
  $('shapes').innerHTML=shapes.map((s,i)=>`<button title="${s}" aria-label="${s} wave" data-shape="${i}">${icon(s)}</button>`).join('');
  $('shapes').onclick=e=>{const b=e.target.closest('button'); if (b) waveform(+b.dataset.shape);};
  function waveform(i) {
    shape=i; [...$('shapes').children].forEach((b,j)=>b.ariaPressed=String(i===j)); plot();
  }
  function sample(x) {
    return [Math.sin(x), Math.asin(Math.sin(x))*.7, Math.atan(Math.tan(x/2))*.64, Math.tanh(4*Math.sin(x))][shape];
  }
  function readout(id,text) {
    const el=$(id);
    if (el.textContent!==text) el.textContent=text;
  }
  function plot() {
    const scan=value('scan')/100, beat=playing && !reduced.matches ? bars*.19 : 0;
    readout('amount',value('scan')+'%'); readout('degrees',value('shift')+'°');
    if ($('orbit').clientWidth) {
      const {c,w,h}=canvas($('orbit')), size=Math.min(w,h)*.37, phase=value('shift')*.01745;
      c.translate(w/2,h/2); c.strokeStyle='#80efdb99'; c.lineWidth=1.15;
      for(let j=0;j<25;j++) {
        c.beginPath();
        for(let x=0;x<6.3;x+=.02) c.lineTo(size*sample(x*3+j*.01),size*Math.sin(x*2+phase+j*.03+beat));
        c.stroke();
      }
    }
    if (!$('terrain').clientWidth) return;
    const {c,w,h}=canvas($('terrain'));
    // Back-to-front ridges share a phase, projected across a tilted table.
    const grad=c.createLinearGradient(.12*w,0,.86*w,h*.9);
    for(const [pos,col] of [[0,'#ffd593'],[.35,'#ff8041'],[.62,'#f56c71'],[.82,'#bb84ea'],[1,'#7767de']]) grad.addColorStop(pos,col);
    const lines=64, selected=Math.round(scan*(lines-1));
    c.lineJoin='round';
    for(let j=0;j<lines;j++) {
      const z=j/(lines-1), x0=(.21-.17*z)*w, span=w*(.735+.04*z), y0=(.56+.325*z)*h;
      const ridgeLine=new Path2D(); ridgeLine.moveTo(x0,y0);
      for(let k=0;k<=220;k++) {
        const t=k/220, u=t*12.4-z*4.5+patch*.95+beat*.5;
        const ridge=.5+.27*sample(u)+.155*Math.sin(2*u+4*z)+.1*Math.cos(2.6*u+z*7+scan*6)+.05*Math.sin(4.4*u-2*z);
        const amp=(.82+.18*Math.cos(z*8-t*11+patch))*Math.sin(Math.PI*t)**1.18;
        ridgeLine.lineTo(x0+span*t,y0-h*(.09*t+.43*amp*ridge));
      }
      c.globalAlpha=1; c.fillStyle='#131218'; c.fill(ridgeLine);
      c.strokeStyle=j===selected?'#fff4cf':grad; c.lineWidth=j===selected?2.3:1.06; c.globalAlpha=.96-.15*z;
      c.stroke(ridgeLine);
    }
  }
  $('scan').oninput=$('shift').oninput=plot;
  const watch=new ResizeObserver(plot);watch.observe($('terrain'));watch.observe($('orbit'));

  $('dials').innerHTML=knobs.map((name,i)=>`<label style="--color:${colors[i]}"><span class="dial"><input id="k${i}" type="range" min="0" max="100" aria-label="${name}"></span><span>${name}</span><output id="v${i}"></output></label>`).join('');
  const cutoff=()=>Math.round(70*202**param(0));
  function updateDials() {
    const hz=cutoff(), vals=[hz>999?(hz/1000).toFixed(2)+' kHz':hz+' Hz',value('k1')+'%',Math.round(40+param(2)*760)+' ms',value('k3')+'%'];
    vals.forEach((v,i)=>{
      if ($('v'+i).textContent===v) return;
      $('v'+i).textContent=v; $('k'+i).setAttribute('aria-valuetext',v);
      $('k'+i).parentElement.style.setProperty('--angle',param(i)*270+'deg');
    });
    const x=42+param(0)*193, y=36-param(1)*28;
    const path=`M0 39H${x-45}C${x-24} 39 ${x-13} ${y} ${x} ${y}S${x+25} 70 ${x+55} 73H280`;
    $('curve').setAttribute('d',path); $('fill').setAttribute('d',path+'V74H0Z');
    $('point').setAttribute('cx',x);$('point').setAttribute('cy',y);
  }
  $('dials').oninput=updateDials;
  // Relative rotary gesture: drag up or right. The native slider owns keyboard input.
  $('dials').onpointerdown=e=>{
    const input=e.target; if (input.tagName!=='INPUT') return;
    e.preventDefault();input.focus(); input.setPointerCapture(e.pointerId);
    const start=+input.value;
    input.onpointermove=ev=>{input.value=start+(ev.clientX-e.clientX+e.clientY-ev.clientY)*.64;updateDials();};
    input.onlostpointercapture=()=>input.onpointermove=null;
  };

  $('patterns').innerHTML=Array.from('ABCD',letter=>`<button aria-label="Pattern ${letter}">${letter}</button>`).join('');
  $('steps').innerHTML='<i></i>'+Array.from({length:16},(_,i)=>`<span>${pad(i+1)}</span>`).join('')+tracks.map((track,i)=>`<button class="track" aria-label="Mute ${track}" aria-pressed="false" style="--color:${colors[i]}">${track}</button>`+Array.from({length:16},(_,j)=>`<button class="pad" style="--color:${colors[i]}" aria-label="${track}, step ${j+1}"></button>`).join('')).join('');
  const pads=[...document.querySelectorAll('.pad')], rows=[...document.querySelectorAll('.track')];
  function patternUI() {
    [...$('patterns').children].forEach((b,i)=>b.ariaPressed=String(i===pattern));
    pads.forEach((b,i)=>{
      b.ariaPressed=String(!!(patterns[pattern][i>>4] & (0x8000>>(i%16))));b.classList.toggle('muted',muted.has(i>>4));
    });
  }
  [...$('patterns').children].forEach((b,i)=>b.onclick=()=>{pattern=i;patternUI();});
  rows.forEach((b,i)=>b.onclick=()=>{if(muted.has(i)) muted.delete(i);else muted.add(i);b.ariaPressed=String(muted.has(i));patternUI();});
  pads.forEach((b,i)=>b.onclick=()=>{patterns[pattern][i>>4]^=0x8000>>(i%16);patternUI();});
  $('dice').onclick=()=>{patterns[pattern]=tracks.map(()=>Math.floor(Math.random()*65536)&Math.floor(Math.random()*65536));patternUI();};
  $('clear').onclick=()=>{patterns[pattern].fill(0);patternUI();};

  // Short, bounded voices; nothing runs until the play gesture.
  function hit(i) {
    const now=ctx.currentTime, gain=ctx.createGain(), filter=ctx.createBiquadFilter();
    const decay=[.23,.11,.04,.04+.76*param(2)][i];
    let voice;
    if (i===1 || i===2) {
      voice=ctx.createBufferSource(); voice.buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*decay),ctx.sampleRate);
      const data=voice.buffer.getChannelData(0); for(let j=0;j<data.length;j++) data[j]=Math.random()*2-1;
      filter.type='highpass';filter.frequency.value=i===1?1400:6700;
    } else {
      voice=ctx.createOscillator(); voice.type=i===0?'sine':shapes[shape];
      const note=[0,7,12,3,10,7,12,15][(bars>>1)%8]+patch;
      voice.frequency.value=i===0?158:110*2**(note/12);
      if (i===0) voice.frequency.exponentialRampToValueAtTime(44,now+.09);
      else {filter.frequency.value=cutoff();filter.Q.value=param(1)*8;voice.detune.value=(value('scan')-50)*.6;}
    }
    gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime([.72,.27,.18,.16+param(3)*.25][i],now+.005);
    gain.gain.exponentialRampToValueAtTime(.0001,now+decay);
    voice.connect(filter).connect(gain).connect(bus);voice.start(now);voice.stop(now+decay);
  }
  const levels=[...document.querySelectorAll('#meters i')];
  function volume(peak=.92) {
    const db=value('volume'), amp=silent?0:10**(db/20);
    readout('db',silent?'Muted':db.toFixed(1)+' dB');
    if (bus) bus.gain.setTargetAtTime(amp,ctx.currentTime,.008);
    levels.forEach((meter,i)=>meter.style.setProperty('--level',(amp ? Math.max(0,peak*(1+db/48)-i*.043)*100:0)+'%'));
  }
  $('volume').oninput=()=>volume();
  $('mute').onclick=()=>{silent=!silent;$('mute').ariaPressed=String(silent);volume();};
  // Preserve the separator spans and update only changed two-digit fields.
  const digits=[...$('clock').childNodes].filter(node=>node.nodeType===Node.TEXT_NODE);
  function clock() {
    [Math.floor(bars/16)%99+1,Math.floor(bars%16/4)+1,bars%4+1].map(pad).forEach((text,i)=>{
      if (digits[i].data!==text) digits[i].data=text;
    });
  }
  function step() {
    const index=bars%16;let count=0;
    patterns[pattern].forEach((bits,i)=>{if(!muted.has(i) && (bits & (0x8000>>index))) {hit(i);count++;}});
    clock();
    $('steps').style.setProperty('--step',index);$('steps').classList.add('playing');
    bars++;volume(.39+count*.15);if (!reduced.matches && bars%2===0) plot();
    timer=setTimeout(step,15000/clamp(value('tempo'),60,180));
  }
  function playback(on) {
    clearTimeout(timer);playing=on;
    if (on) {
      if (!ctx) {ctx=new AudioContext();bus=ctx.createGain();bus.connect(ctx.destination);volume();}
      ctx.resume();step();
    } else {$('steps').classList.remove('playing');volume();plot();}
    $('play').innerHTML=icon(on?'pause':'play');$('play').ariaLabel=on?'Pause loop':'Play loop';$('play').title=$('play').ariaLabel+' (Space)';
  }
  $('play').onclick=()=>playback(!playing);
  $('stop').onclick=()=>{bars=0;playback(false);clock();};
  $('tempo').onchange=()=>{$('tempo').value=clamp(value('tempo'),60,180);};
  document.addEventListener('keydown',e=>{
    if (e.code==='Space' && e.target===document.body && !e.repeat) {e.preventDefault();playback(!playing);}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden && playing) playback(false);});
  load(0);patternUI();volume();
})();
