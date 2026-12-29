// Run with Node 24 and ui's Playwright Core. No localhost or production adapters.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(new URL('../../ui/package.json',import.meta.url))('playwright-core');
const url=new URL('../orbit/index.html',import.meta.url).href;
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge',args:['--mute-audio']});
const errors=[];
const desktop={width:1440,height:900};
async function page(options={}) {
  const p=await browser.newPage({offline:true,viewport:desktop,...options});
  p.setDefaultTimeout(6000);
  p.on('pageerror',e=>errors.push(e.stack));
  p.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url());});
  p.on('requestfailed',r=>errors.push(`${r.url()}: ${r.failure()?.errorText}`));
  return p;
}
async function capture(p,name) {
  if(process.env.CAPTURE) await p.screenshot({path:fileURLToPath(new URL(`../exports/orbit/${name}.png`,import.meta.url))});
}
async function fits(p,id) {
  assert.equal(await p.locator('#work').getAttribute('data-panel'),id);
  const overflow=await p.locator('#work').evaluate(el=>el.scrollWidth-el.clientWidth);
  assert.ok(overflow<=1,`${id} spills ${overflow}px beyond work area`);
}
try {
  const p=await page();
  await p.goto(url);
  await capture(p,'workday');
  const open=id=>p.evaluate(id=>Orbit.open(id),id);
  const guide=async(id,step)=>{
    await p.click('#or-guide');
    await fits(p,id);
    assert.equal(await p.evaluate(()=>Orbit.state.step),step);
  };
  async function skip(id) {
    await p.locator('.or-skip').press('Enter');
    assert.equal(await p.evaluate(()=>document.activeElement.id),'work');
    assert.equal(new URL(p.url()).hash,'#'+id);
    await fits(p,id);
  }
  const forecast=()=>p.evaluate(()=>Orbit.forecast().minutes);
  const initial=await forecast();
  await p.click('.or-mode');
  await p.locator('path-lens .proof input').press('Home');
  assert.equal(await p.locator('path-lens .proof input').inputValue(),'0');
  await p.locator('path-lens .providers button').nth(1).click();
  assert.equal(await p.locator('path-lens').getAttribute('data-provider'),'Glacier');
  await guide('foundry',0);
  await capture(p,'foundry');
  const intro=await p.textContent('.fd-dialogue p');
  await p.click('[data-act=reply1]');
  assert.notEqual(await p.textContent('.fd-dialogue p'),intro);
  await p.click('[data-key=mode][data-index="1"]');
  await p.click('[data-key=body][data-index="1"]');
  assert.equal(await p.evaluate(()=>Orbit.state.people.pip.body),'bloom');
  await p.click('[data-act=edit]');
  await p.fill('[data-field=alias]','Isaac');
  assert.equal(await p.evaluate(()=>Orbit.name('pip')),'Isaac (Pip)');
  await p.fill('[data-field=alias]','Pip <II>');
  await p.keyboard.press('Tab');
  assert.equal(await p.evaluate(()=>Orbit.name('pip')),'Pip <II>');
  await guide('org',1);
  assert.equal(await p.locator('[data-person=pip]').textContent().then(t=>t.includes('Pip <II>')),true);
  const grants=await p.evaluate(()=>Orbit.state.people.pip.grants);
  await p.locator('[data-person=pip]').dragTo(p.locator('[data-person=atlas]'));
  assert.equal(await p.evaluate(()=>Orbit.state.people.pip.manager),'atlas');
  assert.equal(await p.evaluate(()=>Orbit.report('atlas','pip')),false,'cycle rejected');
  assert.equal(await p.evaluate(()=>Orbit.report('isaac','atlas')),false,'agents cannot manage humans');
  assert.deepEqual(await p.evaluate(()=>Orbit.state.people.pip.grants),grants);
  await p.locator('[data-person=pip]').press('m');
  await p.selectOption('#org-manager','mira');
  await p.locator('.org-move button').press('Enter');
  assert.equal(await p.evaluate(()=>Orbit.state.people.pip.manager),'mira');
  await guide('scene',2);
  await guide('room',3);
  await p.selectOption('#or-watch','mobile');
  await p.click('[data-rm=hold]');
  assert.ok(await p.evaluate(()=>Orbit.roomBudget().held));
  assert.equal(await p.getAttribute('#or-side [data-mob=interrupt]','aria-label'),'Resume team');
  await p.click('#or-play');
  await p.click('#or-side [data-mob=run]');
  assert.ok(await p.evaluate(()=>Orbit.state.paused && Orbit.roomBudget().held),'Interrupt must not release replies');
  await p.fill('.rm-entry textarea','Where is the first miss?');
  await p.click('[data-rm=send]');
  assert.deepEqual(await p.evaluate(()=>Orbit.state.messages.map(m=>m.from)),['isaac','isaac'],'interrupt receipt and note only');
  await p.click('[data-rm=hold]');
  await capture(p,'paired-room');
  await p.evaluate(()=>Orbit.say('isaac','forge','Direct only'));
  await p.selectOption('[data-field=as]','alex');
  assert.ok(!(await p.textContent('#work')).includes('Direct only'));
  await p.click('#or-side .or-caption button');
  await guide('plan',4);
  await skip('plan');
  assert.ok(grants.includes('Run assigned sandbox trials'));
  await p.click('[data-do=row-glacier]');
  await p.click('[data-do=tier3]');
  assert.ok(await forecast()<initial);
  await p.selectOption('[data-do=owner]','mira');
  const rows=await p.evaluate(()=>Orbit.forecast().rows);
  const row=id=>rows.find(r=>r.id===id);
  assert.ok(row('amber').start>=row('glacier').end,'one agent cannot do both simultaneously');
  await p.click('[data-do=cut]');
  assert.ok(await p.evaluate(()=>Orbit.state.tasks.find(t=>t.id==='compare').deps.includes('glacier-b')));
  for(let i=0;i<3;i++) await p.click('[data-do=undo]');
  assert.equal(await forecast(),initial);
  await guide('plan',5);
  await guide('room',6);
  await guide('xray',7);
  assert.equal(await forecast(),initial+12);
  await p.click('[data-filter=inputs]');
  await p.click('[data-pick=mask]');
  assert.match(await p.textContent('.ox-detail'),/missing/i);
  await p.click('[data-filter=all]');
  await capture(p,'xray');
  await guide('learning',8);
  for(const [kind,delta] of [['failure',12],['early',-7],['revised',14],['blocked',12]]) {
    await p.click(`.lr-console [data-event=${kind}]`);
    assert.equal(await forecast(),initial+delta,kind);
    const status=await p.evaluate(()=>Orbit.status(Orbit.state.tasks.find(t=>t.id==='glacier')));
    assert.equal(status,kind==='early'?'verified':kind==='revised'?'active':'blocked');
  }
  await guide('xray',7);
  await guide('learning',8);
  await guide('scene',9);
  assert.equal(await p.evaluate(()=>Orbit.decide('amber')),false,'no early preference');
  assert.equal(await p.evaluate(()=>document.querySelector('path-lens').frame.step),6);
  await guide('mobile',10);
  await skip('mobile');
  await p.locator('[data-mob=compare]').click();
  await p.click('[data-mob=pick-neither]');
  await p.click('[data-mob=save]');
  assert.equal(await p.evaluate(()=>Orbit.state.decision),'neither');
  await guide('learning',11);
  assert.equal(await p.evaluate(()=>Orbit.calibration(Orbit.state,Orbit.state.tasks[2],true).samples.length),37);
  await capture(p,'learning');
  await open('foundry');
  await p.click('[data-act=edit]');
  assert.ok(await p.isDisabled('[data-key=provider]'));
  await p.click('#or-event');
  await p.click('[data-index="9"]');
  await p.click('#or-event');
  await p.click('#or-restore');
  assert.equal(await p.evaluate(()=>Orbit.state.decision),'neither');
  assert.equal(await forecast(),initial+12);
  console.log('Guided run, shared edits, forecast, incidents, preference and learning passed');

  await p.click('#or-reset');
  await p.keyboard.press('Escape');
  assert.equal(await p.evaluate(()=>Orbit.state.step),11);
  await p.click('#or-reset');
  await p.click('#or-confirm [value=reset]');
  await p.waitForFunction(()=>Orbit.state.step===0);
  assert.ok(await p.evaluate(()=>Orbit.name('pip')==='Pip' && !Orbit.state.messages.length));
  await open('plan');
  await p.click('[data-do=row-amber]');
  await p.click('[data-do=cut]');
  await p.click('[data-do=row-amber-b]');
  await p.selectOption('[data-do=owner]','forge');
  await p.click('[data-do=row-glacier]');
  await p.click('[data-do=tier3]');
  await p.evaluate(()=>Orbit.seek(7));
  await p.selectOption('#or-watch','room');
  await p.click('[data-rm="pin:handoff"]');
  assert.match(await p.textContent('.rm-receipt'),/Amber: active/);
  await open('learning');
  await p.click('[data-task=amber]');
  assert.match(await p.textContent('.lr-bottom'),/Waiting for the other part/);
  await p.evaluate(()=>Orbit.seek(9));
  assert.match(await p.textContent('.rm-receipt'),/Amber: verified/);
  await p.evaluate(()=>Orbit.reset());
  await open('bodies');
  for (const shape of ['machine','bloom','glyph','character']) {
    await p.click(`button[data-form=${shape}]`);
    for(const pose of ['idle','speaking','listening','working','waiting','blocked','attention']) {
      await p.click(`button[data-pose=${pose}]`);
      assert.ok(await p.locator(`svg.ob-body[data-form=${shape}][data-pose=${pose}]`).count());
    }
  }
  await open('icons');
  assert.ok(await p.locator('[data-glyph]').count()>=24);
  await p.click('[data-glyph=handoff]');
  await p.click('.oi-svg');
  assert.match(await p.inputValue('.oi-source textarea'),/<svg/);
  await p.keyboard.press('Escape');
  await open('materials');
  await p.click('[data-coat=copper]');
  await p.click('[data-seat="2"]');
  await capture(p,'verdigris');
  await p.evaluate(()=>{
    window.audioStarts=0;
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){window.audioStarts++;return start.apply(this,args);};
  });
  await open('sound');
  assert.equal(await p.getAttribute('[data-material=copper]','aria-pressed'),'true');
  await p.click('.osd-silent');
  await p.click('[data-cue=dock]');
  assert.equal(await p.evaluate(()=>window.audioStarts),0);
  await p.click('.osd-silent');
  await p.click('.osd-hear');
  await p.waitForFunction(()=>window.audioStarts===1);
  await p.click('.osd-mute');
  await p.click('.osd-hear');
  assert.equal(await p.evaluate(()=>window.audioStarts),1);
  await open('scene');
  await p.evaluate(()=>document.querySelector('path-lens').seek(10));
  await open('xray');
  await p.evaluate(()=>Orbit.seek(9));
  await open('scene');
  assert.equal(await p.evaluate(()=>document.querySelector('path-lens').frame.step),6,'remount comparison on the pinned frame');
  await open('xray');
  await p.click('[data-pick=source]');
  await p.click('[data-act=open]');
  assert.equal(await p.getAttribute('.or-mode','aria-pressed'),'false');
  await p.click('.or-mode');
  await p.locator('path-lens .proof input').press('End');
  await p.locator('path-lens .providers button').nth(1).click();
  assert.equal(await p.inputValue('path-lens .proof input'),'38');
  await p.locator('[data-member=pip]').focus();
  await p.evaluate(()=>Orbit.seek(8));
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.member),'pip');
  await p.clock.install();
  await p.click('#or-replay');
  await p.clock.fastForward(4300);
  await p.click('#or-play');
  const paused=await p.evaluate(()=>Orbit.state.step);
  await p.clock.fastForward(8000);
  assert.equal(await p.evaluate(()=>Orbit.state.step),paused);
  await p.click('#or-play');
  await p.clock.runFor(42000);
  assert.deepEqual(await p.evaluate(()=>[Orbit.state.step,Orbit.state.paused,Orbit.state.decision]),[10,true,null]);
  await p.close();

  const touch=await page({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  await touch.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(key,...args){return key.includes('webgl')?null:original.call(this,key,...args);};
  });
  await touch.goto(url+'#mobile');
  await touch.evaluate(()=>Orbit.seek(10));
  await touch.tap('[data-mob=compare]');
  await capture(touch,'companion');
  await touch.tap('[data-mob=pick-amber]');
  await touch.tap('[data-mob=save]');
  assert.equal(await touch.evaluate(()=>Orbit.state.decision),'amber');
  await touch.tap('#or-menu');
  await touch.tap('#or-picker [data-tool=materials]');
  await touch.waitForSelector('.mt-engine');
  assert.match(await touch.textContent('.mt-engine'),/CSS/);
  await touch.tap('[data-coat=copper]');
  await touch.tap('[data-seat="2"]');
  const ids=await touch.evaluate(()=>[...Orbit.panels.keys()]);
  assert.equal(ids.length,12);
  for(const id of ids) {
    await touch.evaluate(id=>Orbit.open(id),id);
    await fits(touch,id);
  }
  assert.deepEqual(errors,[]);
  console.log('Reset, clock, mobile touch, reduced motion, offline resources and no-WebGL path passed');
} finally {
  if(errors.length) console.error(errors.slice(0,10));
  await browser.close();
}
