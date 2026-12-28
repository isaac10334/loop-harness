// Installed Edge, file: only. Standalone parity: DOCK_HTML=/path/to/export.html
const {chromium}=require('../../../ui/node_modules/playwright-core');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=process.env.LAB_ROOT ? path.resolve(process.env.LAB_ROOT,'dock') : __dirname;
const url=pathToFileURL(process.env.DOCK_HTML || path.join(root,'index.html')).href;

(async()=>{
  const browser=await chromium.launch({channel:'msedge',headless:!process.env.HEADED,args:['--mute-audio']});
  try {
    const p=await browser.newPage({offline:true,viewport:{width:1360,height:860}});
    const errors=[], requests=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    p.on('requestfailed',r=>errors.push(r.url()));
    p.on('request',r=>requests.push(r.url()));
    p.setDefaultTimeout(8000);
    const m=p.mouse,k=p.keyboard;
    const shot=async tag=>{if(process.env.CAPTURE_DIR) await p.screenshot({path:path.join(process.env.CAPTURE_DIR,tag+'.png')});};
    const rect=s=>p.locator(s).first().boundingBox();
    async function point(s,x=.5,y=.5) {const r=await rect(s);return [r.x+r.width*x,r.y+r.height*y];}
    async function grab(s) {const pt=await point(s);await m.move(...pt);await m.down();return pt;}
    const settled=()=>p.waitForFunction(()=>!document.querySelector('.held,[data-settling]') && ![...document.querySelectorAll('article')].some(el=>el.getAnimations().length));
    const inspect=async()=>{await p.click('#inspect');await settled();};
    const cancel=async()=>{await k.press('Escape');await m.up();await settled();};
    const frames=async n=>p.evaluate(async n=>{while(n--) await new Promise(requestAnimationFrame);},n);
    const start=async()=>{await p.goto(url);await p.waitForSelector('html:not([data-boot]) #tab-seq');};
    await start();
    if(process.env.DOCK_HTML) assert.deepEqual(requests,[url]);
    assert.equal(await p.getAttribute('html','data-renderer'),'gpu');
    await p.click('#play');await p.waitForSelector('#steps.playing');
    const first=await rect('#p-seq');
    await p.evaluate(()=>{
      window.pad=document.querySelector('#steps .pad');window.turns=[];
      const el=document.querySelector('#p-seq');
      function sample(){
        if (window.stopWatch) return;
        const a=getComputedStyle(el).getPropertyValue('--turn');
        window.turns.push([parseFloat(a),el.getBoundingClientRect().width]);
        requestAnimationFrame(sample);
      }
      sample();
    });
    // Seek the actual CSS transition to its edge-on frame. A loaded GPU may
    // miss that one frame entirely; the gesture must reverse there too.
    await p.evaluate(()=>{
      const el=document.querySelector('#p-seq');
      document.querySelector('#inspect').dispatchEvent(new MouseEvent('click',{detail:1}));
      const turn=el.getAnimations().find(a=>a.transitionProperty==='--turn');
      turn.pause();turn.currentTime=turn.effect.getTiming().duration*.445;
    });
    await frames(2);
    await p.click('#inspect');await settled();assert.deepEqual(await rect('#p-seq'),first);
    assert.equal(await p.getAttribute('#inspect','aria-pressed'),'false');
    await inspect();await shot('blueprints');
    const turns=await p.evaluate(()=>{window.stopWatch=true;return window.turns;});
    assert(turns.some(([angle,w])=>angle>1 && angle<179 && w<first.width/2),'expected an edge-on frame');
    assert.equal(await p.locator('.blueprint:not([inert])').count(),5);
    assert.equal(await p.locator('.panel > section:not([inert])').count(),0);
    assert.equal(await p.getAttribute('#play','aria-label'),'Pause loop');
    const seq='#p-seq .blueprint ', width=seq+'[data-axis=w]', height=seq+'[data-axis=h]';
    const set=async(s,v)=>p.locator(s).evaluate((input,v)=>{input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}));},v);
    await p.selectOption('#p-wave .blue-title select','phase');
    await p.locator('#p-wave [data-axis=w]').press('ArrowRight');
    await p.selectOption('#p-wave .blue-title select','wave');
    assert.equal(await p.inputValue('#p-wave [data-axis=w]'),'620');
    await p.selectOption('#p-wave .blue-title select','phase');
    assert.equal(await p.inputValue('#p-wave [data-axis=w]'),'390');
    await p.click('#p-wave .factory');
    assert.equal(await p.inputValue('#p-wave [data-axis=w]'),'380');
    await set(width,420);await set(height,340);
    assert.deepEqual(await rect('#p-seq'),first,'a setting must not resize an existing seat');
    const [x,y]=await grab('#seam1');
    await m.move(x,y+first.height-345,{steps:6});await frames(3);
    assert.equal((await rect('#p-seq')).height,340,'guide should catch five pixels away');
    assert.match(await p.textContent(seq+'.actual'),/× 340/);
    await k.down('Shift');await frames(3);assert.equal((await rect('#p-seq')).height,345);
    await k.up('Shift');await frames(3);assert.equal((await rect('#p-seq')).height,340);
    await m.move(x,y+first.height-390);await frames(3);assert.equal((await rect('#p-seq')).height,390,'pull through');
    await cancel();assert.equal(await p.getAttribute('#inspect','aria-pressed'),'true');
    assert.deepEqual(await rect('#p-seq'),first);
    await k.press('Escape');assert.equal(await p.getAttribute('#inspect','aria-pressed'),'false');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'inspect');
    await p.click('#p-seq [data-act=float]');await settled();
    const floater=await rect('.floating');assert.equal(floater.width,420);assert.equal(floater.height,340);
    await p.click('.floating [data-act=dock]');await settled();assert.deepEqual(await rect('#p-seq'),first);
    const left=await point('#p-wave',.13);
    await grab('#tab-seq');await m.move(...left,{steps:6});await p.waitForSelector('#preview[data-zone=west]');
    assert.equal((await rect('#preview')).width,420);
    await k.press('2');await frames(2);const half=await rect('#preview');assert(half.width<400);
    await m.up();await settled();assert.deepEqual(await rect('#p-seq'),half);await shot('vertical-time');
    assert.equal(await p.locator('#steps .pad').count(),64);
    assert(await p.evaluate(()=>{
      const a=window.pad, b=a.nextElementSibling, steps=document.querySelector('#steps');
      return a===steps.querySelector('.pad') && steps.classList.contains('playing') && a.offsetTop<b.offsetTop && a.offsetLeft===b.offsetLeft;
    }),'same live pads, time now runs vertically');
    const previous=await p.getAttribute('#steps .pad','aria-pressed');await p.locator('#steps .pad').first().click();
    assert.notEqual(await p.getAttribute('#steps .pad','aria-pressed'),previous);
    await k.press('Control+z');await settled();
    await k.press('i');assert.equal(await p.inputValue(width),'420');await p.click(seq+'[role=switch]');
    await k.press('Escape');await grab('#tab-seq');await m.move(...left);await p.waitForSelector('#preview[data-zone=west]');
    assert.deepEqual(await rect('#preview'),half,'free sizing restores the normal half split');
    await cancel();
    await p.click('#tab-phase');await k.press('i');
    assert.equal(await p.inputValue('#p-wave .blue-title select'),'phase');
    await k.press('Escape');await p.click('#tab-wave');await k.press('i');
    assert.equal(await p.inputValue('#p-wave .blue-title select'),'wave');
    await k.press('Escape');await p.click('#help');await k.press('Escape');
    await p.click('#stop');
    await p.emulateMedia({reducedMotion:'reduce'});
    for (const w of [1024,390,320]) {
      await p.setViewportSize({width:w,height:844});await start();await inspect();
      assert(await p.evaluate(()=>[...document.querySelectorAll('.blueprint')].every(b=>b.scrollWidth<=b.clientWidth+1 && getComputedStyle(b).opacity==='1')),'blueprint width '+w);
      await p.locator(width).press('ArrowRight');assert.equal(await p.inputValue(width),'810');
      await shot('inspect-'+w);await k.press('Escape');
      assert.equal(await p.locator('article>section[inert]').count(),0);
    }
    assert.deepEqual(errors,[]);assert(requests.every(u=>u.startsWith('file:')));
    if(process.env.DOCK_HTML) assert(requests.every(u=>u===url),'standalone loaded a sidecar');
    console.log('Edge: reversible flip, active and hidden tabs, sizing catch / bypass / pull-through, floats, undo, free sizing, vertical live pads and 320px reduced motion passed.');
  } finally {await browser.close();}
})();
