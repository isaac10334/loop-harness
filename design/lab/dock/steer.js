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
  // Split bands are measured from the body, not from behind the tab strip.
  // Reserve the geometric center even on a minimum-height two-row stack.
  function bands(r, header=0, split=false) {
    if (split) return {west:r.w/2,east:r.w/2,top:r.h/2,bottom:r.h/2};
    const side=Math.min(208,r.w*.265);
    return {west:side,east:side,top:Math.min((r.h/2-header)*.6,r.h*.22,130),bottom:Math.min(130,r.h*.245)};
  }
  function edge(x,y,r,prior,split,header=0) {
    const widths=bands(r,header,split);
    const distances={west:x-r.x,east:r.x+r.w-x,top:y-r.y-header,bottom:r.y+r.h-y};
    // Compare normalized penetration: a long, shallow panel still has usable
    // diagonals. Hysteresis is small in screen pixels, even on a wide desk.
    let best=split ? Infinity : 1, zone='stack';
    for (const side of Object.keys(widths)) {
      const width=widths[side];
      const bias=prior===side ? -Math.min(7,width*.25) : prior==='stack' ? Math.min(4,width*.2) : 0;
      const score=(Math.max(0,distances[side])+bias)/width;
      if (score<=best) {best=score;zone=side;}
    }
    return zone;
  }
  // Keep the middle of a tab strip available for insertion on the top row.
  const rim={west:32,east:32,top:18,bottom:32};
  function perimeter(x,y,{w,h},prior,bands=rim) {
    const distances={west:x,east:w-x,top:y,bottom:h-y};
    let side, best=Infinity;
    for (const [key,value] of Object.entries(distances)) {
      const distance=value-(prior===key?8:0);
      if (distance<=bands[key] && distance<best) {best=distance;side=key;}
    }
    return side;
  }
  function windowEdge({clientX:x,clientY:y},b) {
    // Do not carry the inner band's hysteresis through the fold/float rails.
    const top=Math.min(18,b.top*.28),bottom=Math.min(12,(innerHeight-b.bottom)*.28);
    return perimeter(x,y,{w:innerWidth,h:innerHeight},null,{west:12,east:12,top,bottom});
  }
  function pull(dx,dy,prior,split) {
    return pick(dx,dy,prior,28,28,split);
  }
  function tension(distance) {
    const share = Math.min(.8,Math.max(.2,.2 + (distance-24)/256));
    for (const notch of [.33,.5,.67]) if (Math.abs(share-notch)<.035) return notch;
    return Math.round(share*100)/100;
  }
  return {edge,pull,tension,bands,rim,perimeter,windowEdge};
})();
