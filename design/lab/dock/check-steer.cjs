const { chromium } = require('../../../ui/node_modules/playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({channel:'msedge'});
  try {
    const page = await browser.newPage({offline:true,reducedMotion:'reduce'});
    for (const css of ['dock.css','steer.css']) await page.addStyleTag({path:path.join(__dirname,css)});
    await page.addScriptTag({path:path.join(__dirname,'steer.js')});
    for (const [width,height,size] of [[1200,760,252],[390,640,212],[410,196,180]]) {
      await page.setViewportSize({width,height});
      const result = await page.evaluate(() => {
        const d = steer.size(innerWidth,innerHeight), el = steer.create();
        el.style.width = el.style.height = `${d}px`;
        document.body.replaceChildren(el);
        const hidden = !el.getClientRects().length;
        el.hidden = false;
        const options = {top:{},east:{},west:{},bottom:{},stack:{}};
        const pick = (x,y,prior) => steer.pick(x*d,y*d,prior,{w:800,h:260},d);
        const centers = Array.from(el.querySelectorAll('.steer-face'),face => {
          const r = face.getBoundingClientRect();
          const zone = pick((r.x+r.width/2)/d-.5,(r.y+r.height/2)/d-.5);
          steer.paint(el,{zone,options,ratio:.35});
          return face.parentElement.classList.contains('lit') && Math.abs(r.width-d/4)<.1;
        });
        steer.paint(el,{zone:'swap',options:{swap:{}},locked:true});
        const swap = el.matches('[data-locked]') && !!el.querySelector('.lit[data-zone=swap]') && el.querySelectorAll('.disabled').length===4;
        steer.paint(el,{zone:'east',options,ratio:.35});
        const split = !el.matches('[data-locked]') && el.querySelector('.lit small').textContent==='35%' && !!el.querySelector('[data-zone=stack]');
        const radial = [pick(.18,0,'stack'),pick(.22,0,'stack'),pick(.18,0,'east'),pick(.14,0,'east')];
        const angular = [pick(.27,.28,'east'),pick(.28,.27,'bottom'),pick(.27,.33,'east'),pick(.85,.45,'east')];
        return {d,hidden,centers,swap,split,radial,angular};
      });
      assert.deepEqual(result,{d:size,hidden:true,centers:Array(5).fill(true),swap:true,split:true,
        radial:['stack','east','east','stack'],angular:['east','bottom','bottom','bottom']});
    }
    console.log('Edge: steering faces, hysteresis, aspect ratio, swap, lock and split readout passed.');
  } finally { await browser.close(); }
})();
