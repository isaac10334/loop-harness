// Offline Chromium probe. See lab/dock/PERFORMANCE.md for metric definitions.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(new URL('../../ui/package.json',import.meta.url))('playwright-core');
const lab=new URL('../lab/dock/index.html',import.meta.url).href;
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge',headless:!process.env.HEADED});
const failures=[];
const common=['#query','#tab-seq','#patterns button','#steps .pad','#k0','#v0','#v1','#v2','#v3','#volume','#db','#mute','#clock','#clock span','#tempo','#play','#stop','#finish'];
const wave=[...common,'#patch-name','#type','#terrain','#next','#scan','#amount','#shapes button','#row1 .load span','#row1 .favorite'];

// Keep layout reads out of the timing runs. Re-query selectors to catch rebuilds.
function probe(witnesses) {
  const stats=window.probe={submits:0,removed:0,frames:[],inputs:[],geometry:null};
  if (window.GPUQueue) {
    const submit=GPUQueue.prototype.submit;
    GPUQueue.prototype.submit=function(...args){stats.submits++;return submit.apply(this,args);};
  }
  new MutationObserver(changes=>{for (const c of changes) stats.removed+=c.removedNodes.length;})
    .observe(document,{subtree:true,childList:true});
  if (window!==top) {
    const raf=window.requestAnimationFrame;
    stats.callbacks=0;
    window.requestAnimationFrame=fn=>raf.call(window,t=>{stats.callbacks++;fn(t);});
    return;
  }
  for (const type of ['keydown','pointermove','pointerdown']) addEventListener(type,e=>{
    requestAnimationFrame(()=>stats.inputs.push(performance.now()-e.timeStamp));
  },true);
  window.watch=ids=>{stats.geometry=ids && {ids,frames:0,peak:0,missing:[]};};
  window.watch(witnesses);
  function sample(t) {
    stats.frames.push(t);
    const g=stats.geometry;
    if (g && (g.frames || document.querySelector(g.ids[0])?.checkVisibility({visibilityProperty:true}))) {
      const rects=g.ids.map(id=>{
        const el=document.querySelector(id);
        if (!el?.checkVisibility({visibilityProperty:true})) {
          if (!g.missing.includes(id)) g.missing.push(id);
          return [];
        }
        const {x,y,width,height}=el.getBoundingClientRect();
        return [x,y,width,height];
      });
      g.base??=rects;
      g.frames++;
      rects.forEach((rect,i)=>rect.forEach((n,j)=>{
        const delta=Math.abs(n-g.base[i][j]);
        if (delta>g.peak) Object.assign(g,{peak:delta,id:g.ids[i],axis:['x','y','width','height'][j]});
      }));
    }
    requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
}
const round=n=>Math.round(n*100)/100;
const percentile=(a,p)=>round(a.sort((x,y)=>x-y)[Math.ceil(a.length*p)-1] || 0);
async function session(url,witnesses) {
  const p=await browser.newPage({offline:true,viewport:{width:1280,height:820},deviceScaleFactor:Number(process.env.DPR||1)});
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>failures.push(e.message));
  await p.addInitScript(probe,witnesses);
  const c=await p.context().newCDPSession(p);
  const paints=[],ranges=[];
  c.on('Tracing.dataCollected',({value})=>{
    for (const e of value) if (e.name==='Paint' && e.ph==='X') paints.push(e.ts/1e6);
  });
  await c.send('Performance.enable');
  const metrics=async()=>Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
  await p.goto(url);
  const wait=ms=>p.waitForTimeout(ms);
  const geometry=async(name,ids,act)=>{
    if (ids) await p.evaluate(ids=>window.watch(ids),ids);
    await act();await wait(240);
    await p.waitForFunction(()=>probe.geometry.frames>=3);
    const {frames,peak,id,axis,missing}=await p.evaluate(()=>{const g=probe.geometry;watch(null);return g;});
    console.log(name,{frames,peak,id,axis,missing});
    if (frames<3 || peak>.25 || missing.length) failures.push(name);
  };
  const phase=async(name,act)=>{
    if (!ranges.length && process.env.TRACE) await c.send('Tracing.start',{categories:'devtools.timeline'});
    const children=async()=>Promise.all(p.frames().slice(1).map(f=>f.evaluate(()=>[location.pathname.split('/').at(-2),probe.callbacks,probe.submits])));
    const before=await children();
    const start=await metrics();
    await p.evaluate(()=>{probe.frames=[];probe.inputs=[];probe.removed=probe.submits=0;});
    await act();
    const {frames,inputs,submits,removed}=await p.evaluate(()=>probe);
    const end=await metrics(), diff=k=>end[k]-start[k];
    ranges.push([name,start.Timestamp,end.Timestamp]);
    if (before.length) console.log('child [folder, rAF callbacks, submits]',(await children()).map(([id,r,s],i)=>[id,r-before[i][1],s-before[i][2]]));
    const dt=frames.slice(1).map((t,i)=>t-frames[i]);
    console.log(name,JSON.stringify({ms:round(diff('Timestamp')*1000),frames:dt.length,p95:percentile(dt,.95),max:percentile(dt,1),
      over16:dt.filter(n=>n>16.75).length,input95:percentile(inputs,.95),taskMs:round(diff('TaskDuration')*1000),
      scriptMs:round(diff('ScriptDuration')*1000),layouts:diff('LayoutCount'),styles:diff('RecalcStyleCount'),submits,removed}));
    assert.ok(dt.length,`${name} needs frames`);
  };
  const memory=async name=>{
    await c.send('HeapProfiler.collectGarbage');
    const m=await metrics();
    console.log(name,{heapMiB:round(m.JSHeapUsedSize/1048576),nodes:m.Nodes,documents:m.Documents,listeners:m.JSEventListeners});
  };
  const close=async()=>{
    if (process.env.TRACE && ranges.length) {
      const done=new Promise(resolve=>c.once('Tracing.tracingComplete',resolve));
      await c.send('Tracing.end');await done;
      console.log('Paint events',Object.fromEntries(ranges.map(([name,start,end])=>[name,paints.filter(t=>t>=start && t<end).length])));
    }
    await p.close();
  };
  return {p,geometry,phase,memory,wait,close};
}
async function runLab() {
  const {p,geometry,phase,memory,wait,close}=await session(lab,wave);
  const click=id=>p.locator(id).click(),key=k=>p.keyboard.press(k),mouse=p.mouse;
  await p.waitForSelector('#play');
  await geometry('reveal',null,async()=>{});
  console.log(await p.evaluate(()=>[document.documentElement.dataset.renderer,devicePixelRatio,alloy.width,alloy.height]));
  await geometry('hover/focus/press',wave,async()=>{
    for (const id of ['#query','#row1 .favorite','#k0','#steps .pad','#next']) {
      const el=p.locator(id).first();await el.hover();await el.focus();await mouse.down();await wait(50);await mouse.up();
    }
  });
  await geometry('preset/dial/gain',wave,async()=>{
    for (const id of ['#row1 .load','#row2 .load','#mute','#mute']) await click(id);
    for (const id of ['#k0','#scan','#volume']) for (const k of ['Home','End']) await p.locator(id).press(k);
  });
  await geometry('materials',wave,async()=>{
    await click('#finish');
    for (const id of ['pool','reef','liquid']) await click(`button[data-material=${id}]`);
    await key('Escape');
  });
  await geometry('tabs',common,async()=>{await click('#tab-phase');await click('#tab-wave');});
  await geometry('play/stop',wave,async()=>{
    await click('#play');
    await p.waitForFunction(()=>document.querySelector('#clock').textContent==='01.02.01');
    await click('#stop');
    assert.equal(await p.textContent('#clock'),'01.01.01');
  });
  await geometry('idle boxes',wave,()=>wait(400));
  await phase('idle',()=>wait(1600));
  await mouse.move(0,0);
  await phase('hover',async()=>{await mouse.move(1120,670,{steps:90});await wait(100);});
  await click('#row0 .load');await click('#play');await wait(300);
  await phase('play',()=>wait(1600));await click('#stop');
  await phase('type',async()=>{await click('#query');await p.keyboard.type('solar drift',{delay:25});await p.fill('#query','');});
  for (const [id,dx,dy] of [['#tab-seq',120,-100],['#seam0',65,0]]) {
    const b=await p.locator(id).boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
    await mouse.move(x,y);await mouse.down();
    await phase(id,async()=>{await mouse.move(x+dx,y+dy,{steps:60});await key('Escape');await mouse.up();await wait(400);});
  }
  await memory('before nested');
  for (let i=0;i<3;i++) {
    await click('#instruments');await click('[data-instrument=dock]');
    await p.frameLocator('#dock iframe').locator('html:not([data-boot])').waitFor();
    if (!i) {
      await wait(800);await phase('nested',()=>wait(1200));
      await click('#tab-wave');await wait(400);
      await phase('parked',()=>wait(1200));
    }
    await p.locator('#tab-dock').click({button:'middle'});
    await p.waitForSelector('#dock iframe',{state:'detached'});await wait(300);
    await memory(`close ${i+1}`);
  }
  await close();
}
async function runOrbit() {
  const ids=['#bench','#home img','#instruments svg','#banks button','#finish i','#phone svg','#roll svg','#chapter','#scrub','#advance',
    '#tab-scene','#tab-dispatch','.cx-brief h2','.cx-brief p','.cx-brief button svg',
    '.cx-signal h3','.cx-slips select','.cx-slips b','input[aria-label="Replay position"]'];
  const {p,geometry,phase,memory,wait,close}=await session(new URL('../orbit/console.html#scene',import.meta.url).href,ids);
  const click=id=>p.locator(id).first().click();
  await p.waitForSelector('.cx-slips select');
  await p.waitForSelector('html:not([data-renderer=loading])');
  const renderer=await p.getAttribute('html','data-renderer');
  console.log('Orbit renderer',renderer);
  if (renderer!=='gpu' && await p.evaluate(async()=>!!(await navigator.gpu?.requestAdapter()))) {
    failures.push('WebGPU adapter available but Orbit started in fallback');
  }
  await geometry('Orbit reveal',null,async()=>{});
  await geometry('Orbit hover/focus/assign',ids,async()=>{
    for (const id of ['#phone','.cx-brief button','#tab-scene','#scrub','.cx-slips select']) {
      const el=p.locator(id).first();await el.hover();await el.focus();await wait(60);
    }
    await p.keyboard.press('ArrowDown');
  });
  await geometry('Orbit finishes',ids,async()=>{
    for (const kind of await p.evaluate(()=>Object.keys(dockThemes))) {
      if (!await p.isVisible('#surfaces')) await click('#finish');
      await click(`#surfaces [data-material=${kind}]`);await wait(100);
    }
    await p.keyboard.press('Escape');
  });
  await geometry('Orbit play/step/pause',ids,async()=>{
    await click('#roll');await p.waitForFunction(()=>Orbit.state.step>0);await click('#roll');
  });
  await geometry('Orbit idle boxes',ids,()=>wait(500));
  await phase('Orbit idle',()=>wait(1600));
  await phase('Orbit hover',()=>p.mouse.move(1120,670,{steps:90}));
  await phase('Orbit play',async()=>{await click('#roll');await wait(4400);await click('#roll');});
  await memory('Orbit before switches');
  for (let i=1;i<=3;i++) {
    await click('#banks [data-i="1"]');await wait(300);
    if (i===1) await phase('second desk',()=>wait(1200));
    await click('#banks [data-i="0"]');await wait(350);await memory(`Orbit return ${i}`);
  }
  const drag=async(selector,dx,dy,cancel=false)=>{
    const box=await p.locator(selector).boundingBox();
    const x=box.x+box.width/2,y=box.y+box.height/2;
    await p.mouse.move(x,y);await p.mouse.down();
    await p.mouse.move(x+dx,y+dy,{steps:60});
    if(cancel) await p.keyboard.press('Escape');
    await p.mouse.up();await wait(150);
  };
  await phase('Orbit preview drag',()=>drag('#tab-scene',1010,290,true));
  await phase('Orbit divider',()=>drag('#bench .seam',-140,0));
  await click('#banks [data-i="1"]');
  const input=p.locator('[data-panel=room] textarea');
  await input.focus();
  await phase('Orbit typing',async()=>{await input.pressSequentially('Check shoreline clearance',{delay:22});await wait(100);});
  assert.equal(await input.inputValue(),'Check shoreline clearance');
  await close();
}
try {
  console.log(browser.version());
  if (!process.argv.includes('--orbit')) await runLab();
  if (process.argv.includes('--orbit') || (!process.argv.includes('--lab') && existsSync(new URL('../orbit/console.html',import.meta.url)))) await runOrbit();
  assert.deepEqual(failures,[]);
} finally {await browser.close();}
