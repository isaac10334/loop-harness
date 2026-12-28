// The field can track the divider perfectly while other rims flash. Compare
// the final lit pixels, including reflections and bloom, on every resize.
const {chromium}=require('../../../ui/node_modules/playwright-core');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const root=process.env.LAB_ROOT ? path.resolve(process.env.LAB_ROOT,'dock') : __dirname;
const url=pathToFileURL(path.join(root,'index.html')).href;

function observe(vertical) {
  const canvas=document.querySelector('#alloy');
  const scale=canvas.width/innerWidth;
  const probe=document.createElement('canvas');
  probe.width=canvas.width;probe.height=canvas.height;
  const ctx=probe.getContext('2d',{willReadFrequently:true});
  // The opposite column includes the untouched Tone / Master join. The
  // second patch sits inside the panel whose origin moves under the cut.
  const regions= [[875,95,180,575],vertical?[460,175,300,225]:[220,560,420,100],
    vertical?[245,175,95,225]:[220,440,420,95]].map(r=>r.map(v=>Math.round(v*scale)));
  const peaks=[0,0,0];
  let last,frames=0;
  const flush=window.dockFlush;
  window.dockFlush=()=>{
    flush();
    // WebGPU's presentation texture is only available in the submitting frame.
    ctx.drawImage(canvas,0,0);
    const patches=regions.map(r=>ctx.getImageData(...r).data);
    if (last) patches.forEach((pixels,i)=>{
      const before=last[i];
      let changed=0;
      for(let k=0;k<pixels.length;k+=4) {
        const delta=.3*(pixels[k]-before[k])+.6*(pixels[k+1]-before[k+1])+.1*(pixels[k+2]-before[k+2]);
        if(Math.abs(delta)>8) changed++;
      }
      peaks[i]=Math.max(peaks[i],changed);
    });
    frames++;last=patches;
  };
  window.finishProbe=()=>{window.dockFlush=flush;return {frames,peaks};};
}

(async()=>{
  // Use real fractional layout rounding, not just a larger canvas backing store.
  const browser=await chromium.launch({channel:'msedge',args:['--force-device-scale-factor=1.1']});
  try {
    const p=await browser.newPage({offline:true,viewport:{width:1112,height:757},deviceScaleFactor:1.1});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(10000);
    for(const style of ['liquid','prism','jello','mica']) {
      await p.goto(`${url}?case=${style}#${style}`);
      await p.waitForSelector(`html[data-finish=${style}][data-renderer=gpu]:not([data-boot]) #alloy[data-ready]`);
      for (const vertical of [true,false]) {
        const seam=await p.locator(vertical?'#seam2':'#seam1').boundingBox();
        const move=n=>p.mouse.move(seam.x+seam.width/2+(vertical?n:0),seam.y+seam.height/2+(vertical?0:n));
        await move(0);await p.mouse.down();await p.keyboard.down('Shift');
        await p.evaluate(observe,vertical);
        for(let delta=10;delta<=25;delta++) {
          await move(delta);await p.evaluate(()=>new Promise(requestAnimationFrame));
        }
        await p.keyboard.press('Escape');await p.mouse.up();await p.keyboard.up('Shift');
        const {frames,peaks:[far,inside,cut]}=await p.evaluate(()=>finishProbe());
        console.log(`${style} ${vertical?'column':'row'}: ${frames} frames; peak changed pixels: far ${far}, interior ${inside}, cut ${cut}`);
        assert.ok(frames>=16 && cut>100,'positive control: the divider must move visibly');
        assert.equal(far,0,'a different column flashed');
        assert.equal(inside,0,'resize relit the entire instrument face');
      }
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})();
