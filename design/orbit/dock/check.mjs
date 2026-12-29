// Offline integration fixture. Nothing is served, saved or registered in the studio.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const {chromium} = createRequire(new URL('../../../ui/package.json', import.meta.url))('playwright-core');
const path = name => fileURLToPath(new URL(name, import.meta.url));
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'});
try {
  const p = await browser.newPage({viewport:{width:360,height:560}, offline:true, hasTouch:true, isMobile:true, reducedMotion:'reduce'});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(3000);
  await p.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><main></main>');
  for (const name of ['../desktop.css','../rims/style.css','style.css']) await p.addStyleTag({path:path(name)});
  await p.addStyleTag({content:'body{display:block} main{height:100%;padding:8px} .orbit-panel{padding:20px}'});
  await p.evaluate(() => {window.Orbit = {register(){}};});
  for (const name of ['../icons/lucide.js','../icons/index.js','../rims/index.js','index.js']) await p.addScriptTag({path:path(name)});
  await p.evaluate(() => {
    const tools = {scene:'Causeway',room:'Room',plan:'Plan',team:'Team',tape:'Memory Tape'};
    const layout = {axis:'x',ratio:.55,a:{tabs:['scene','room'],active:'scene'},b:{tabs:['plan','team'],active:'plan'}};
    window.counts = {panels:0, rims:0, changes:0};
    window.dock = OrbitDock(document.querySelector('main'), {
      tools, layout,
      mount(el,id) {
        if (!el.isConnected || !el.clientWidth || el.dataset.panel !== id) throw Error('Invalid mount');
        el.textContent = tools[id];
        counts.panels++;
        return () => {
          if (!el.isConnected) throw Error('Detached before disposal');
          counts.panels--;
        };
      },
      rim(host) {
        if (host.childNodes.length) throw Error('Occupied rim');
        counts.rims++;
        const art = OrbitRim(host,'reef');
        return {kick:art.kick,destroy(){counts.rims--; art.destroy();}};
      },
      change(){ counts.changes++; }
    });
  });
  const capture = async name => {
    if (process.env.CAPTURE) await p.screenshot({path:join(process.env.CAPTURE, `orbit-dock-${name}.png`)});
  };
  const check = async (...ids) => {
    const state = await p.evaluate(() => [dock.visible(), counts.panels, counts.rims]);
    assert.deepEqual(state,[ids,ids.length,ids.length]);
  };
  const tab = id => p.locator(`.od-tab[data-tool=${id}]`);
  const key = name => p.getByRole('button',{name,exact:true});
  const snapshot = () => p.evaluate(() => dock.snapshot());
  await check('scene');
  await key('Next panel').tap();
  await tab('room').waitFor();
  await check('room');
  await key('Previous panel').click();
  await p.setViewportSize({width:960,height:510});
  await p.getByRole('separator').waitFor();
  await check('scene','plan');
  await capture('desktop');
  await tab('scene').press('ArrowRight');
  await check('room','plan');
  await key('Focus panel').first().click();
  await check('room');
  await key('Restore layout').click();
  await check('room','plan');
  const divider = p.getByRole('separator');
  await divider.press('ArrowRight');
  assert.ok((await snapshot()).ratio > .55);
  await divider.press('Home');
  assert.equal((await p.locator('.od-group').filter({has:tab('room')}).boundingBox()).width,260);
  const bar = await divider.boundingBox();
  await p.mouse.move(bar.x+6,bar.y+100);
  await p.mouse.down();
  await p.mouse.move(500,150);
  await p.mouse.up();
  assert.ok((await snapshot()).ratio > .5);
  const beforeCancel = await snapshot();
  const inactive = await tab('scene').boundingBox();
  await p.mouse.move(inactive.x+20,inactive.y+15);
  await p.mouse.down();
  await p.mouse.move(705,210);
  await p.locator('.od-preview').waitFor();
  await p.keyboard.press('Escape');
  await p.mouse.up();
  assert.equal(await p.locator('.od-preview').count(),0);
  assert.deepEqual(await snapshot(),beforeCancel);
  const origin = await tab('room').boundingBox();
  await p.mouse.move(origin.x+15,origin.y+13);
  await p.mouse.down();
  await p.mouse.move(700,460,{steps:4});
  await p.locator('.od-preview').waitFor();
  await capture('preview');
  await p.mouse.up();
  await check('scene','plan','room');
  assert.equal((await snapshot()).b.axis,'y');
  await key('Arrange Room').click();
  await key('Swap').press('Enter');
  await check('room','plan','scene');
  await key('Arrange Causeway').click();
  await key('Collapse').click();
  await check('scene','plan');
  const cdp = await p.context().newCDPSession(p);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x ? [{x,y}] : []});
  const source = await tab('room').boundingBox();
  await touch('touchStart',source.x+16,source.y+12);
  await touch('touchMove',720,215);
  await p.locator('.od-preview').waitFor();
  await touch('touchEnd');
  await check('scene','room');
  const saved = await snapshot();
  await p.setViewportSize({width:320,height:500});
  await key('Next panel').waitFor();
  await capture('compact');
  await check('room');
  assert.deepEqual(await snapshot(),saved);
  await key('Next panel').click();
  await tab('scene').waitFor();
  await check('scene');
  await p.evaluate(() => dock.open('tape'));
  await check('tape');
  await p.setViewportSize({width:960,height:510});
  await divider.waitFor();
  await check('tape','room');
  await p.evaluate(() => {dock.destroy();dock.destroy();});
  await check();
  assert.ok(await p.evaluate(() => counts.changes > 8 && !document.querySelector('main').childNodes.length));
  assert.deepEqual(errors,[]);
  console.log('Orbit Dock: desktop, nested split, keyboard, touch, compact restore and disposal passed.');
} finally { await browser.close(); }
