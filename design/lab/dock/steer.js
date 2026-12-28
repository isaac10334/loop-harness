// The reference frame never follows a displaced surface. Margins are in CSS px,
// not percentages of the frame, so small panels have the same tremor tolerance.
window.steer = (() => {
  function pick(dx, dy, prior, bandX, bandY, split) {
    const h = dx < 0 ? 'west' : 'east', v = dy < 0 ? 'top' : 'bottom';
    const x = Math.abs(dx) - bandX + (prior === h ? 10 : 0);
    const y = Math.abs(dy) - bandY + (prior === v ? 10 : 0);
    if (!split && Math.max(x,y) < (prior === 'stack' ? 5 : 0)) return 'stack';
    return x > y ? h : v;
  }
  function edge(x,y,r,prior,split) {
    return pick(x-r.x-r.w/2, y-r.y-r.h/2, prior, .205*r.w, .205*r.h, split);
  }
  function pull(dx,dy,prior,split) {
    return pick(dx,dy,prior,28,28,split);
  }
  function tension(distance) {
    const share = Math.min(.8,Math.max(.2,.2 + (distance-24)/256));
    for (const notch of [.33,.5,.67]) if (Math.abs(share-notch)<.035) return notch;
    return Math.round(share*100)/100;
  }
  return {edge,pull,tension};
})();
