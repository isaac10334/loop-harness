// Run with the same offline Edge + ui Playwright Core setup as check-orbit.mjs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';

const {chromium}=createRequire(new URL('../../ui/package.json',import.meta.url))('playwright-core');
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'});
try {
  const p=await browser.newPage({offline:true,viewport:{width:1280,height:800}});
  const errors=[];
  p.setDefaultTimeout(5000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url());});
  await p.goto(new URL('../orbit/index.html#icons',import.meta.url).href);
  await p.waitForSelector('[data-glyph=handoff]');
  const stats=await p.evaluate(()=>{
    const {icon,lucide:{icons,aliases}}=Orbit;
    const collisions=[];
    for(const [name,id] of Object.entries({...Object.fromEntries(Object.keys(icons).map(n=>[n,n])),...aliases})) {
      if(!icon('lucide:'+name).includes(icons[id][0])) throw Error(name);
      if(icon(name)!==icon('lucide:'+name)) collisions.push(name);
    }
    if(icon('constructor',-2)!==icon('icons') || icon('delegation')!==icon('delegate')) throw Error('Resolution');
    return [Object.keys(icons).length,Object.keys(aliases).length,collisions.sort()];
  });
  assert.deepEqual(stats,[2212,325,['inspect','merge','phone','split']]);
  await p.click('[data-glyph=handoff]');
  await p.waitForFunction(()=>Orbit.state.local.icons.t>0 && Orbit.state.local.icons.t<1);
  await p.click('.oi-run');
  await p.click('.oi-phases button:last-child');
  assert.equal(await p.inputValue('.oi-playback input'),'1000');
  const search=p.getByLabel('Search icons');
  const category=p.getByLabel('Icon category');
  await category.selectOption('Motion');
  assert.equal(await p.locator('[data-glyph]').count(),12);
  await p.emulateMedia({reducedMotion:'reduce'});
  for(const button of await p.locator('[data-glyph]').all()) {
    await button.click();
    assert.equal(await p.inputValue('.oi-playback input'),'1000');
    await p.getByRole('button',{name:'Step transition'}).click();
    assert.equal(await p.inputValue('.oi-playback input'),'0');
  }
  await category.selectOption('Lucide');
  await p.getByLabel('Next page').click();
  assert.match(await p.innerText('.oi-nav'),/43–84 of 2212/);
  await search.fill('nonexistent-glyph');
  assert.equal(await p.locator('[data-glyph]').count(),0);
  await search.fill('arrow');
  await category.selectOption('Arrows');
  await p.locator('[data-glyph]').first().press('ArrowRight');
  assert.equal(await p.locator('[data-glyph]').nth(1).getAttribute('aria-pressed'),'true');
  await category.selectOption('All');
  await search.fill('delegation');
  await p.click('[data-glyph=delegate]');
  await search.fill('zoom-out');
  await p.click('[data-glyph=zoom-out]');
  await p.getByLabel('Stroke width').press('Home');
  await p.getByLabel('Ink color').fill('#ab1234');
  await p.click('[data-oi-size="32"]');
  await p.click('.oi-svg');
  const text=await p.inputValue('.oi-source textarea');
  for(const part of ['width="32"','stroke-width="1"','color="#ab1234"','Cole Bemis','Lucide Icons']) assert.ok(text.includes(part),part);
  const [download]=await Promise.all([p.waitForEvent('download'),p.click('.oi-source a')]);
  assert.equal(download.suggestedFilename(),'zoom-out.svg');
  assert.equal(readFileSync(await download.path(),'utf8'),text);
  await p.keyboard.press('Escape');
  await p.setViewportSize({width:320,height:720});
  await search.fill('');
  assert.ok(await p.locator('#work').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await p.evaluate(()=>{ Orbit.open('team'); Orbit.open('icons'); });
  assert.equal(await p.getByLabel('Ink color').inputValue(),'#ab1234');
  assert.deepEqual(errors,[]);
  console.log('Orbit icons passed: 2,212 originals, 325 aliases, motion, filters, keyboard, export and narrow layout.');
} finally { await browser.close(); }
