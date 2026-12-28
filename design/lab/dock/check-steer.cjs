const assert = require('node:assert/strict');
global.window = {};
require('./steer.js');
const {edge,pull,tension} = window.steer;

for (const [w,h] of [[800,260],[260,800],[156,165],[1320,720]]) {
  const r={x:27,y:138,w,h};
  const at=(x,y,prior,split)=>edge(r.x+x*w,r.y+y*h,r,prior,split);
  assert.equal(at(.5,.5),'stack');
  assert.notEqual(at(.5,.5,null,true),'stack');
  for (const [x,y,side] of [[.08,.5,'west'],[.92,.5,'east'],[.5,.1,'top'],[.5,.9,'bottom']]) {
    assert.equal(at(x,y),side);
  }
  const cut=1-Math.min(208,w*.265)/w;
  assert.equal(at(cut+3/w,.5,'stack'),'stack');
  assert.equal(at(cut+6/w,.5,'stack'),'east');
  assert.equal(at(cut-6/w,.5,'east'),'east');
  assert.equal(at(cut-9/w,.5,'east'),'stack');
  for(const prior of ['east','west','top','bottom']) {
    assert.equal(edge(r.x+w/2,r.y+h/2,r,prior,false,64),'stack');
  }
}
assert.equal(pull(31,0,'stack'),'stack');
assert.equal(pull(35,0,'stack'),'east');
assert.equal(pull(20,0,'east'),'east');
assert.equal(pull(15,0,'east'),'stack');
assert.equal(pull(76,80,'east'),'east');
assert.equal(pull(76,88,'east'),'bottom');
assert.deepEqual([8,54,60,96,103,140,149,2000].map(tension),[.2,.33,.33,.5,.5,.67,.67,.8]);
for (let n=1;n<600;n++) assert(tension(n)>=tension(n-1));
console.log('Stable edge, return band, diagonal steering, tension and detents passed.');
