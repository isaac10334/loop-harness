import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(new URL('../../ui/package.json',import.meta.url))('playwright-core');
const url=new URL('../orbit/console.html',import.meta.url).href;
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',args:['--mute-audio']});
const errors=[];
async function page(width,height,extra={}) {
  const p=await browser.newPage({viewport:{width,height},offline:true,...extra});
  p.setDefaultTimeout(12000);
  p.on('pageerror',error=>errors.push(error.stack));
  p.on('requestfailed',r=>errors.push(r.url()));
  p.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url());});
  return p;
}
async function capture(p,name) {
  if(process.env.CAPTURE) await p.screenshot({path:fileURLToPath(new URL(`../exports/console/${name}.png`,import.meta.url))});
}
async function fits(p) {
  assert.deepEqual(await p.locator('#studio:visible, #arrival:visible, .orbit-panel:visible').evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>[n.dataset.panel||n.id,n.scrollWidth,n.clientWidth])),[]);
}
try {
  const p=await page(1440,900);
  const click=s=>p.locator(s).click();
  const step=()=>p.evaluate(()=>Orbit.state.step);
  const guide=async n=>{await click('#advance');assert.equal(await step(),n);await fits(p);};
  const bank=name=>p.locator('#banks').getByText(name,{exact:true}).click();
  const tab=id=>`#tab-${id}`;
  await p.addInitScript(()=>{
    if (!window.GPUQueue) return;
    const submit=GPUQueue.prototype.submit;
    window.submissions=0;
    GPUQueue.prototype.submit=function(...args) {
      window.submissions++;
      return submit.apply(this,args);
    };
  });
  await p.goto(url);
  await click('[data-sky=snow]');await click('[data-sky=rain]');
  await capture(p,'forecast');
  await click('[data-mob=peer-room]');
  await p.locator('[data-arrival-launch]').press('Enter');
  assert.equal(await p.locator('iframe').count(),0);
  assert.ok(await p.evaluate(async()=> (await dockAgent.act({steps:[{ref:'Instruments',action:'press'}]})).ok));
  await p.waitForSelector('#catalog:popover-open [data-instrument=scene]');
  await p.keyboard.press('Escape');
  await p.waitForSelector('html:is([data-renderer=gpu],[data-renderer=fallback])');
  const gpu=await p.evaluate(async()=>!!(await navigator.gpu?.requestAdapter()));
  if (gpu) await p.waitForFunction(()=>window.submissions && document.querySelector('html[data-renderer=gpu] #alloy[data-ready]'));
  else console.log('No WebGPU adapter. Skipping positive GPU submission checks.');
  await capture(p,'direction');
  assert.equal(await p.evaluate(()=>Orbit.forecast().minutes),53);
  await guide(0);await capture(p,'foundry');
  await click('[data-act=create]');await p.fill('[data-field=alias]','Fern');
  await guide(1);assert.equal(await p.evaluate(()=>Orbit.name('guest1')),'Fern');
  await guide(2);
  await p.selectOption('.cx-slips select[name=glacier]','guest1');
  assert.notEqual(await p.evaluate(()=>Orbit.forecast().minutes),53);
  await p.selectOption('.cx-slips select[name=glacier]','forge');
  await guide(3);
  const field=p.locator('[data-panel=room] textarea');
  await field.fill('Check the turn');
  await p.evaluate(()=>Orbit.emit('message'));
  assert.equal(await field.evaluate(el=>document.activeElement===el),true);
  await bank('Engineering');await bank('Conversation');
  assert.equal(await field.inputValue(),'Check the turn');await field.press('Enter');
  assert.ok(await p.evaluate(()=>Orbit.state.messages.some(m=>m.text==='Check the turn')));
  await guide(4);await guide(5);await guide(6);await guide(7);
  assert.equal(await p.evaluate(()=>Orbit.forecast().minutes),65);
  await capture(p,'incident');await guide(8);await guide(9);
  assert.equal(await p.evaluate(()=>Orbit.decide('amber')),false);
  await guide(10);await capture(p,'decision');
  await click('[data-mob=pick-glacier]');await click('[data-mob=save]');
  assert.equal(await step(),11);assert.match(await p.textContent('#estimate'),/glacier/i);
  await guide(11);
  assert.equal(await p.evaluate(()=>Orbit.calibration(Orbit.state,Orbit.state.tasks[2],true).samples.length),37);
  await capture(p,'learning');
  await click('#what');await click('[data-kind=early]');assert.equal(await p.evaluate(()=>Orbit.forecast().minutes),46);
  await click('#chapter');await p.getByText('Restore feedback',{exact:true}).click();assert.equal(await step(),11);
  await click('#again');await p.keyboard.press('Escape');assert.equal(await step(),11);
  await click('#again');await click('#replay-check [value=replay]');await click('#roll');assert.equal(await step(),0);
  assert.deepEqual(await p.evaluate(()=>[Orbit.state.decision,Orbit.state.messages.length,Orbit.state.paused]),[null,0,true]);
  await bank('Direction');await click(tab('dispatch'));
  const split=p.locator('#bench .seam'),start=(await split.boundingBox()).x;
  await split.press('ArrowLeft');const moved=(await split.boundingBox()).x;assert.ok(moved<start);
  await click('#arrange');await click('#duplicate');await p.fill('#naming input','Daily');await p.press('#naming input','Enter');
  await click('#finish');await click('#surfaces [data-material=jello]');await p.keyboard.press('Escape');
  await bank('Direction');assert.equal((await split.boundingBox()).x,moved);assert.equal(await p.textContent('#finish span'),'Liquid');
  await bank('Daily');assert.equal(await p.textContent('#finish span'),'Jello');
  await click('#finish');await click('#surfaces [data-material=sand]');await p.keyboard.press('Escape');
  assert.equal(await p.getAttribute('html','data-finish'),'sand');
  if (gpu) {
    const before=await p.evaluate(()=>window.submissions);
    await split.press('ArrowRight');
    await p.waitForFunction(n=>window.submissions>n && document.querySelector('html[data-renderer=gpu] #alloy[data-ready]'),before);
  }
  await capture(p,'sand');
  // The full-window compositor paints inside the isolated deck.
  assert.ok(await p.locator('.transport-bar').evaluate(bar=>
    getComputedStyle(document.querySelector('#deck')).isolation==='isolate' &&
    Number(getComputedStyle(bar).zIndex)>0),'transport must paint above the GPU field');
  await click('#instruments');await click('[data-instrument=materials]');
  assert.ok(await p.isChecked('.mt-themes input[value=sand]'));
  await p.check('.mt-themes input[value=pool]');
  assert.equal(await p.textContent('#finish span'),'Pool');
  await click('#finish');await click('#surfaces [data-material=sand]');await p.keyboard.press('Escape');
  assert.ok(await p.isChecked('.mt-themes input[value=sand]'));
  await click(tab('scene'));
  const settled=()=>p.waitForFunction(()=>!document.querySelector('#bench[data-settling]'));
  await p.locator('#bench [data-act=float]').first().click();await settled();
  await click('#bench .floating [data-act=dock]');await settled();
  assert.equal(await p.locator('#bench .floating').count(),0);
  const origin=await p.locator(tab('scene')).boundingBox(),dest=await p.locator('[data-panel=dispatch]').boundingBox();
  await p.mouse.move(origin.x+12,origin.y+10);await p.mouse.down();await p.mouse.move(dest.x+dest.width/2,dest.y+dest.height/2,{steps:12});await p.mouse.up();
  assert.equal(await p.locator('#bench .panel').filter({has:p.locator(tab('scene'))}).locator(tab('dispatch')).count(),1);
  await click('#home');await click('#new-world');await p.fill('#naming input','Proof');await p.press('#naming input','Enter');
  assert.equal(await p.evaluate(()=>!!Orbit.state.people.guest1),false);
  await click('#home');await click('#worlds [data-i="0"]');assert.equal(await p.evaluate(()=>Orbit.name('guest1')),'Fern');
  await click('#home');await click('#reset-world');await click('#or-confirm [value=reset]');
  assert.equal(await p.evaluate(()=>!!Orbit.state.people.guest1),false);
  await click('#inspect');await click('#phone');
  assert.equal(await p.getAttribute('#inspect','aria-pressed'),'false');
  assert.equal(await p.getAttribute('#tab-mobile','aria-selected'),'true');
  await click(tab('dispatch'));await split.press('ArrowLeft');
  await click('#home');await click('#intro');await p.keyboard.press('Control+z');
  assert.equal(await p.locator('#bench .panel').count(),0);
  await click('[data-arrival-launch]');
  for(const [width,height] of [[1920,1080],[1280,720],[1024,700],[768,960],[390,844],[320,568]]) {
    await p.setViewportSize({width,height});await p.waitForFunction(w=>document.querySelector('#bench').clientWidth<=w,width);
    await fits(p);await capture(p,`desk-${width}`);
  }
  await p.close();
  const touch=await page(390,844,{isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  await touch.addInitScript(()=>{
    Object.defineProperty(navigator,'gpu',{value:undefined});
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(key,...args){return key.startsWith('webgl')||key==='webgpu'?null:get.call(this,key,...args);};
  });
  await touch.route('**/finish/dist/*',route=>route.fulfill({
    contentType:route.request().resourceType()==='stylesheet'?'text/css':'application/javascript',body:'',
  }));
  await touch.goto(url);await touch.tap('[data-arrival-phone]');await fits(touch);await capture(touch,'commute');
  await touch.tap('[data-return]');await touch.tap('[data-arrival-launch]');await touch.tap('#chapter');await touch.tap('#chapters [data-i="10"]');
  await fits(touch);await capture(touch,'phone');await touch.tap('[data-mob=pick-amber]');await touch.tap('[data-mob=save]');
  assert.equal(await touch.evaluate(()=>Orbit.state.decision),'amber');
  await touch.tap('#finish');await touch.tap('#surfaces [data-material=sand]');await touch.keyboard.press('Escape');
  assert.equal(await touch.getAttribute('html','data-renderer'),'fallback');
  assert.equal(await touch.getAttribute('html','data-finish'),'sand');
  assert.equal(await touch.locator('#alloy[data-ready]').count(),0);
  await touch.tap('#instruments');await touch.tap('#catalog [data-instrument=tape]');await fits(touch);
  await touch.waitForSelector('#bench [data-panel=tape]');
  await touch.close();
  for(const [width,height] of [[375,760],[844,390],[320,568]]) {
    const small=await page(width,height,{reducedMotion:'reduce'});
    await small.goto(url);
    await small.evaluate(()=>location.hash='mobile');
    await small.waitForSelector('[data-mob=results]');
    if(width<560) {
      for(const i of [3,0]) {
        await small.click('#arrange');await small.click(`#desks [data-i="${i}"]`);
      }
      assert.equal(await small.locator('#bench #tab-mobile').getAttribute('aria-selected'),'true');
    }
    for(const selector of ['[data-mob=results]','.mob-nav [data-mob=activity]']) {
      assert.ok(await small.locator(selector).evaluate(el=>{
        const r=el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }),`${selector} obscured at ${width}`);
    }
    await small.click('[data-mob=results]');await small.click('[data-mob=pick-amber]');
    await small.click('[data-mob=save]');await small.press('[data-mob=learn]','Enter');
    assert.equal(await small.evaluate(()=>document.activeElement.dataset.tab),'learning');
    await small.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Offline prologue, cast, assignment, forecast, decision, restore, replay, desk geometry, touch and fallback passed');
} finally {await browser.close();}
