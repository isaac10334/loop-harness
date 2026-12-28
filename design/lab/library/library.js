(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const grid = $('#grid'), popup = $('#popup'), search = $('input'), peek = $('#peek'), body = document.body;
  Object.assign(paths, {
    back: 'M4 12H20M10 6L4 12L10 18', left: 'M15 6L9 12L15 18',
    table: 'M4 4H20Q21 4 21 5V19Q21 20 20 20H4Q3 20 3 19V5Q3 4 4 4ZM3 9H21M3 14.5H21M10 9V20',
    gallery: 'M3 4H11V13H3ZM14 4H21V9H14ZM3 16H11V20H3ZM14 12H21V20H14Z',
    filter: 'M3 6H21M6 12H18M10 18H14', tune: 'M3 7H6M10 7H21M3 17H14M18 17H21 M10 7a2 2 0 1 1-4 0a2 2 0 1 1 4 0 M18 17a2 2 0 1 1-4 0a2 2 0 1 1 4 0',
    pin: 'M15 3L21 9L18 10L14 15V19L5 10H9L14 6ZM9.5 14.5L3 21',
    tag: 'M3 4H13L22 13L13 22L3 12ZM8 8h.4', status: 'M21 12A9 9 0 1 1 12 3M16 4L17 4.5M20 7L20.5 8M8 12L11 15L16 10',
    palette: 'M12 3A9 9 0 0 0 12 21Q15 21 14 18Q12 14 17 14C24 14 22 3 12 3ZM7 12h.4M10 8h.4M15 8h.4',
    more: 'M5 12h.4M12 12h.4M19 12h.4', keyboard: 'M2 5H22V19H2ZM6 9h.4M10 9h.4M14 9h.4M18 9h.4M6 12h.4M10 12h.4M14 12h.4M18 12h.4M8 15H16',
    modal: 'M3 4H21V20H3ZM8 9H16V15H8Z', full: 'M4 10V4H10M14 4H20V10M20 14V20H14M10 20H4V14',
    tab: 'M3 5H12V8H21V20H3ZM15 5H20', save: 'M12 3V15M7 10L12 15L17 10M4 15V20H20V15',
    mouse: 'M5 11V9a7 7 0 1 1 14 0v6a7 7 0 1 1-14 0ZM12 6V10',
  });
  $$('[data-icon]').forEach(i => i.outerHTML = icon(i.dataset.icon));
  const button = (attr, glyph, title, text = '') => `<button ${attr} aria-label="${title}" title="${title}">${icon(glyph)}${text}</button>`;
  const views = ['table','gallery','list'], modes = {side:'Side peek', modal:'Modal', full:'Full page', tab:'Tab'};
  const states = ['Approved','In review','Draft'], artists = ['Rue Vega','Mina Lee','Jun Seo','Kit Ellis'];
  const labels = ['Landscape','Portrait','Level','Key art','Dusk','Coast','Study','Lighting','City','Forest'];
  const people = [1,7,11,15], coats = ['#ec5435','#6548bd','#413758','#367497','#ae474d'];
  const assets = [
    ['Fire lookout',0,'04',0,0], ['The cartographer',6,'13',1,1], ['Sunset pass',1,'07',0,2],
    ['Wizard tower',11,'29',1,3], ['Midnight line',3,'87',2,1], ['Saltwater point',2,'05',0,0],
    ['North ridge',4,'06',1,3], ['Ember courier',7,'16',2,2], ['Rose district',5,'84',0,2],
    ['Hidden trail',12,'27',1,3], ['Storm signal',2,'57',0,0], ['The wayfinder',8,'13',0,1],
    ['Beacon at dawn',0,'09',2,3], ['Ochre valley',1,'03',1,2], ['Glacier run',4,'56',0,1],
    ['Keeper of the gate',9,'17',1,0], ['Tower approach',13,'23',0,3], ['East crossing',5,'86',2,1],
    ['Stillwater',2,'05',0,3], ['Night dispatch',3,'83',0,2], ['Signal keeper',10,'16',1,0],
    ['Volcanic road',1,'07',0,2], ['Forest edge',0,'94',2,1], ['Snowmelt',4,'03',0,0],
  ].map(([name, scene, tags, status, artist], i) => ({ id:String(i), name, scene, tags:[...tags].map(Number), status, artist,
    edited:['2m','12m','28m','46m','1h','2h','3h','4h','6h','8h','11h','14h'][i] || `${Math.floor(i/2)-5}d`,
    star:[0,4,7,13,18].includes(i), pinned:i<6 }));
  // contact.webp: draw(a, scratch) for each asset in ID order, 4 × 6 tiles at 330 × 220,
  // high-quality canvas smoothing, WebP quality .8. Keep full-resolution painting off the startup path.
  const scratch = document.createElement('canvas');
  function draw(a, c) {
    const n = a.scene, seed = 32 + a.id * 27, p = prints[n % 6];
    if (n >= 11) {
      a.palette = ['#252849','#33475b','#58908b','#a3ba87','#ffbc77'];
      if (c) {
        c.width = 900; c.height = 600;
        paintLakeshore(c,{seed, look:n-11, water:3+n%3, forest:24+n%3*14});
      }
    } else {
      const coat = coats[n-6], sky = ['#88d9c6','#ffb958','#e384a3','#9cbcf3','#bd98d6'][n-6];
      const skin = ['#c07551','#8f483d','#f3aa75','#af5840','#f1b18c'][n-6], hair = p[6];
      if (c) paint(c,{seed,scene:n%6,portrait:!!coat,style:n%2,coat,sky,skin,hair});
      a.palette = coat ? [hair,coat,skin,'#ffe293',sky] : [p[6],p[4],p[3],p[1],p[0]];
    }
    return c;
  }
  assets.forEach(a=>draw(a));
  const image = a => `<i class="art" style="--x:${a.id%4*100/3}%;--y:${Math.floor(a.id/4)*20}%"></i>`;
  const tags = a => a.tags.map(t => `<span class="tag t${t}">${labels[t]}</span>`).join('');
  const status = a => `<span class="status s${a.status}">${states[a.status]}</span>`;
  const palette = a => `<span class="colors">${a.palette.map(c => `<b style="background:${c}" title="${c}"></b>`).join('')}</span>`;
  const owner = a => `${image(assets[people[a.artist]])}${artists[a.artist]}`;

  const pins = {table:true, gallery:false, list:true};
  let view = 'table', group = '', sort = 'Recent first', filter = '', starred = false, folded = new Set();
  let selected = new Set(), visible = [], focus = '0', anchor, base = [], current, sequence, mode = 'side', previous;
  const rows = () => $$('[data-row]'), row = id => $(`[data-row="${id}"]`);
  const on = (el, active) => el.setAttribute('aria-pressed', active);
  function item(a) {
    const action = `tabindex="-1"`, title = a.name;
    return `<div role="row" data-row="${a.id}" tabindex="-1" aria-label="${title}">
      <div role="gridcell" class="name"><span data-check>${icon('check')}</span>${image(a)}<strong>${title}</strong>
        <div class="actions">${button(`data-open ${action}`,'panel',`Open ${title}`,'Open')}
          ${button(`data-star ${action} aria-pressed="${a.star}"`,'star',`${a.star?'Unstar':'Star'} ${title}`)}
          ${button(`data-popup="more" ${action}`,'more',`Actions for ${title}`)}</div></div>
      <div role="gridcell" class="tags">${tags(a)}</div><div role="gridcell" class="state">${status(a)}</div>
      <div role="gridcell" class="palette">${palette(a)}</div><div role="gridcell" class="artist">${owner(a)}</div>
      <div role="gridcell" class="time">${a.edited} ago</div></div>`;
  }
  const columns = [['name','image','Asset name'],['tags','tag','Tags'],['state','status','Status'],['palette','palette','Palette'],['artist','person','Artist'],['time','clock','Edited']];
  function render() {
    const q = search.value.trim().toLowerCase();
    const list = assets.filter(a => {
      const terms = [states[a.status], ...a.tags.map(t => labels[t])];
      return (!starred || a.star) && (!filter || terms.includes(filter)) &&
        [...terms,a.name,artists[a.artist]].join(' ').toLowerCase().includes(q);
    });
    if (sort==='Oldest first') list.reverse();
    if (sort==='Name') list.sort((a,b) => a.name.localeCompare(b.name));
    const groups = Object.groupBy(list,a => group==='Status' ? states[a.status] : group==='Artist' ? artists[a.artist] : 'all');
    visible = []; grid.dataset.kind = view;
    const head = columns.map(([c,g,t],i) => `<div role="columnheader" class="${c}">${i?'':'<input type="checkbox" aria-label="Select all visible">'}${icon(g)}${t}</div>`).join('');
    grid.innerHTML = `<div class="head" role="row">${head}</div>` + Object.entries(groups).map(([key, items]) => {
      const closed = folded.has(key);
      if (!closed) visible.push(...items.map(a=>a.id));
      return (group ? `<button data-fold="${key}" aria-expanded="${!closed}">${icon(closed?'right':'down')}${key} <small>${items.length}</small></button>` : '') +
        (closed ? '' : `<div class="items" role="rowgroup">${items.map(item).join('')}</div>`);
    }).join('') + (list.length ? '' : '<div class="empty">No matching assets<button data-reset>Clear filters</button></div>');
    if (!visible.includes(focus)) focus = visible[0];
    $('#total').textContent = list.length;
    $('#summary').textContent = `${list.length} of ${assets.length} assets`;
    on($('#favorites'),starred);
    $$('[data-switch]').forEach(b => on(b,b.dataset.switch===view));
    for (const [name,value] of Object.entries({group,filter,sort:sort==='Recent first'?'':sort})) {
      const b = $(`[data-popup="${name}"]`); on(b,!!value); b.title = value || b.ariaLabel;
      b.lastElementChild.textContent = value || b.ariaLabel;
    }
    sync();
  }
  function shelf() {
    const pinned = assets.filter(a=>a.pinned);
    $('#pins').hidden = !pins[view] || !pinned.length;
    $('#pins').innerHTML = pinned.map(a => `<button data-pin="${a.id}" aria-label="Open pinned ${a.name}">${image(a)}<span>${icon('pin')}${a.name}</span></button>`).join('');
  }
  function sync() {
    for (const el of rows()) {
      const id = el.dataset.row;
      el.setAttribute('aria-selected',selected.has(id)); el.tabIndex = focus===id ? 0 : -1;
      el.querySelectorAll('button').forEach(b => b.tabIndex = el.tabIndex);
    }
    const check = $('.head input'), n = visible.filter(id=>selected.has(id)).length;
    check.checked = n>0 && n===visible.length; check.indeterminate = n>0 && !check.checked; check.disabled = !visible.length;
    $('#tips').hidden = !!selected.size; $('#bulk').hidden = !selected.size;
    $('#count').textContent = `${selected.size} selected` + (n!==selected.size ? ` (${selected.size-n} hidden)` : '');
    const all = selected.size>0 && [...selected].every(id=>assets[id].star);
    $('[data-batch] span').textContent = all?'Unstar':'Star'; on($('[data-batch]'),all);
    $('[data-batch]').ariaLabel = (all?'Unstar':'Star') + ' selected';
  }
  function select(id, range, add) {
    if (range && visible.includes(anchor)) {
      const [lo,hi] = [visible.indexOf(id),visible.indexOf(anchor)].sort((a,b)=>a-b);
      selected = new Set([...base,...visible.slice(lo,hi+1)]);
    } else {
      anchor=id; base = add ? [...selected] : [];
      if (!add) selected.clear();
      selected.has(id) ? selected.delete(id) : selected.add(id);
    }
    focus=id; sync(); row(id).focus({preventScroll:true});
  }
  function clear() { selected.clear(); anchor=null; sync(); row(focus)?.focus(); }
  const choices = (values,key,chosen) => values.map(v => `<button data-${key}="${v}" aria-pressed="${chosen===v}">${v||'None'}${chosen===v?icon('check'):''}</button>`).join('');
  function menu(name,id) {
    const a=assets[id];
    switch(name) {
      case 'layout': return `<h3>Layout</h3><div class="options">${views.map(v => button(`data-view="${v}" aria-pressed="${v===view}"`,v,v,v)).join('')}</div>
        <h3>Open in</h3><div class="placements">${Object.entries(modes).map(([m,t])=>button(`data-default="${m}" aria-pressed="${mode===m}"`,m==='side'?'panel':m,t,t)).join('')}</div>
        <button data-shelf aria-pressed="${pins[view]}">${icon('pin')}Show pinned assets${pins[view]?icon('check'):''}</button>`;
      case 'filter': return `<h3>Filter by status</h3>${choices(states,'filter',filter)}<h3>Or by tag</h3><div class="tagset">${labels.map((t,i)=>`<button class="tag t${i}" data-filter="${t}" aria-pressed="${t===filter}">${t}</button>`).join('')}</div><button data-reset>${icon('close')}Clear filters</button>`;
      case 'group': return '<h3>Group by</h3>'+choices(['','Status','Artist'],'group',group);
      case 'sort': return '<h3>Sort by</h3>'+choices(['Recent first','Oldest first','Name'],'sort',sort);
      case 'status': return '<h3>Set status</h3>'+choices(states,'status',null);
      case 'more': return `<h3>${a.name}</h3>${button('data-open','panel','Open','Open')}${button('data-star','star','Toggle star',a.star?'Unstar':'Star')}
        ${button('data-toggle','pin','Toggle pin',a.pinned?'Unpin':'Pin to library')}${button('data-save','save','Save PNG','Save PNG')}`;
      case 'keys': return '<h3>Keyboard shortcuts</h3>'+Object.entries({'/':'Search','Arrows':'Move focus','Shift + arrow':'Select range','Space':'Toggle selection','Ctrl / ⌘ A':'Select visible','Enter':'Open preview','← →':'Browse preview','Esc':'Dismiss or clear'}).map(([k,v])=>`<p>${v}<kbd>${k}</kbd></p>`).join('');
    }
  }
  let trigger;
  function dismiss(restore=false) {
    popup.inert = true;
    if (restore) trigger?.focus({preventScroll:true});
    trigger?.setAttribute('aria-expanded','false'); trigger=null;
  }
  function showMenu(b,point) {
    const same=trigger===b; dismiss(); if(same) return;
    trigger=b; b.setAttribute('aria-expanded','true');
    popup.dataset.id = b.closest('[data-row]')?.dataset.row || '';
    popup.innerHTML = menu(b.dataset.popup,popup.dataset.id); popup.inert=false;
    const r = point || b.getBoundingClientRect(), w=popup.offsetWidth, h=popup.offsetHeight;
    const x = Math.max(8,Math.min(innerWidth-w-8, point?r.x:r.right-w)), above = r.bottom+h+14>innerHeight;
    const y = Math.max(8,above ? r.top-h-5 : r.bottom+5);
    Object.assign(popup.style,{left:`${x}px`,top:`${y}px`,transformOrigin:`${Math.min(w,r.right-x)}px ${above?'bottom':'top'}`});
    popup.querySelector('button')?.focus({preventScroll:true});
  }
  function preview(id, ids=visible) {
    if (peek.inert) previous = document.activeElement;
    current = id; sequence = [...ids];
    if (!sequence.includes(id)) sequence.unshift(id);
    present(mode);
  }
  function present(next) {
    const a = assets[current], active=!!next, lock=['modal','full'].includes(next) || next==='side' && innerWidth<=780;
    if (next) peek.dataset.shape=mode=next;
    body.dataset.presentation=next||''; peek.inert=!active; $('main').inert=lock||next==='tab'; $('header').inert=lock;
    peek.setAttribute('aria-modal',lock); $('#tabs').hidden=!active || next!=='tab';
    if (!active) { (previous?.isConnected ? previous : row(focus))?.focus({preventScroll:true}); return; }
    $('[data-tab]').textContent=a.name;
    $$('[data-mode]').forEach(b => on(b,b.dataset.mode===mode));
    $('#peek small').textContent=`${sequence.indexOf(current)+1} / ${sequence.length}`;
    $$('[data-step]').forEach(b=>b.disabled=sequence.length===1);
    const c=$('.detail canvas');
    if (c.dataset.id !== current) { draw(a,c); c.dataset.id=current; }
    $('.detail section').innerHTML=`<h2 id="asset">${a.name}</h2><div class="tags">${tags(a)}</div>
      <dl><dt>Status</dt><dd>${status(a)}</dd><dt>Artist</dt><dd class="artist">${owner(a)}</dd><dt>Edited</dt><dd>${a.edited} ago</dd>
      <dt>Image</dt><dd>PNG &nbsp; ${c.width} × ${c.height}</dd><dt>Palette</dt><dd>${palette(a)}</dd></dl>
      <button data-save>${icon('save')}Save PNG</button>`;
    if (!peek.contains(document.activeElement)) $('[data-close]').focus({preventScroll:true});
  }
  function step(n) { current=sequence[(sequence.indexOf(current)+n+sequence.length)%sequence.length]; present(mode); }
  function openSelection() { const ids=[...selected]; preview(ids[0],ids); }
  $('.tools nav').innerHTML=views.map(v=>button(`data-switch="${v}"`,v,v,v)).join('');
  $('#peek nav').innerHTML=Object.entries(modes).map(([m,title])=>button(`data-mode="${m}"`,m==='side'?'panel':m,title)).join('');
  shelf(); render();
  search.oninput=render;
  document.addEventListener('pointerdown',e=> {
    body.classList.remove('keyboard');
    if (!popup.contains(e.target) && !trigger?.contains(e.target)) dismiss();
  });
  grid.oncontextmenu=e=>{
    const el=e.target.closest('[data-row]'); if(!el) return;
    e.preventDefault(); showMenu(el.querySelector('[data-popup]'),e.clientX ? new DOMRect(e.clientX,e.clientY,0,0):null);
  };
  document.onclick=e=>{
    const b=e.target.closest('button'), el=e.target.closest('[data-row]');
    if (e.target.id==='veil') return present(null);
    if (e.target.matches('.head input')) {
      visible.forEach(id=>e.target.checked ? selected.add(id):selected.delete(id)); anchor=null; return sync();
    }
    if (!b && el) {
      const id=el.dataset.row;
      if (e.detail===2 && !e.target.closest('[data-check]')) return preview(id);
      return select(id,e.shiftKey,e.ctrlKey||e.metaKey||!!e.target.closest('[data-check]'));
    }
    if (!b) return;
    const d=b.dataset, id=el?.dataset.row ?? (popup.contains(b)?popup.dataset.id:current), a=assets[id];
    if ('popup' in d) return showMenu(b);
    if (popup.contains(b)) dismiss(true);
    if ('pin' in d) return preview(d.pin,assets.filter(a=>a.pinned).map(a=>a.id));
    if ('open' in d) return preview(id);
    if ('step' in d) return step(+d.step);
    if ('browse' in d) return openSelection();
    if ('mode' in d) return present(d.mode);
    if ('tab' in d) return present('tab');
    if ('library' in d) { present(null); $('#tabs').hidden=false; return; }
    if ('close' in d) return present(null);
    if ('clear' in d) return clear();
    if ('save' in d) {
      const link=document.createElement('a'); link.download=`${a.name}.png`; link.href=draw(a,scratch).toDataURL(); return link.click();
    }
    if ('default' in d) { mode=d.default; if(!peek.inert) present(mode); return; }
    if ('shelf' in d) { pins[view]=!pins[view]; return shelf(); }
    if ('toggle' in d) { a.pinned=!a.pinned; if(a.pinned) pins[view]=true; return shelf(); }
    if ('star' in d) a.star=!a.star;
    if ('batch' in d) { const add=[...selected].some(id=>!assets[id].star); selected.forEach(id=>assets[id].star=add); }
    if ('status' in d) selected.forEach(id=>assets[id].status=states.indexOf(d.status));
    if ('view' in d || 'switch' in d) { view=d.view || d.switch; shelf(); }
    if ('filter' in d) filter=filter===d.filter?'':d.filter;
    if ('sort' in d) sort=d.sort;
    if ('group' in d) { group=d.group; folded.clear(); }
    if ('fold' in d) folded.has(d.fold)?folded.delete(d.fold):folded.add(d.fold);
    if (b.id==='favorites') starred=!starred;
    if ('reset' in d) { search.value=filter=''; starred=false; }
    render();
    if ('star' in d) (row(id)||row(focus))?.focus({preventScroll:true});
    if ('fold' in d) $(`[data-fold="${d.fold}"]`).focus({preventScroll:true});
  };
  document.onkeydown=e=>{
    body.classList.add('keyboard');
    const k=e.key, el=e.target.closest('[data-row]'), dir={ArrowDown:[0,1],ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[k];
    if (trigger) {
      if (k==='Escape'||k==='Tab') { dismiss(true); if(k==='Escape') e.preventDefault(); }
      else if (dir) {
        e.preventDefault(); const btns=$$('#popup button'), i=btns.indexOf(document.activeElement);
        btns[(i+dir[0]+dir[1]+btns.length)%btns.length]?.focus();
      }
      return;
    }
    if (e.target===search) {
      if(k==='Escape') { e.preventDefault(); if(search.value) { search.value=''; render(); } else search.blur(); }
      if(k==='ArrowDown'||k==='Enter') row(focus)?.focus();
      return;
    }
    if(k==='Escape') return peek.inert ? clear() : present(null);
    if(peek.contains(e.target)) { if(dir) { e.preventDefault(); step(dir[0]+dir[1]); } return; }
    if(k==='/') { e.preventDefault(); return search.focus(); }
    if((e.metaKey||e.ctrlKey)&&k.toLowerCase()==='a') { e.preventDefault(); visible.forEach(id=>selected.add(id)); anchor=null; return sync(); }
    if(!el || e.target!==el) return;
    const id=el.dataset.row;
    if(k==='Enter') return preview(id);
    if(k===' ') { e.preventDefault(); return select(id,e.shiftKey,true); }
    if (!dir && k!=='Home' && k!=='End') return;
    e.preventDefault();
    const to=dir?nearestInDirection(el.getBoundingClientRect(),rows().map(r=>({key:r.dataset.row,rect:r.getBoundingClientRect()})),dir):visible.at(k==='Home'?0:-1);
    if(!to) return;
    if(e.shiftKey) {
      if(!visible.includes(anchor)) {anchor=id; base=[...selected];}
      select(to,true);
    } else { anchor=null; focus=to; sync(); row(to).focus({preventScroll:true}); }
    row(to).scrollIntoView({block:'nearest'});
  };
  grid.onpointerdown=e=>{
    if(e.button || e.pointerType==='touch' || e.target.closest('button,input,.head')) return;
    const rect=grid.getBoundingClientRect(), line=$('#marquee'), x=e.clientX, y=e.clientY, start=[...selected];
    const boxes=rows().map(r=>[r.dataset.row,r.getBoundingClientRect()]);
    grid.onpointermove=m=>{
      if (!m.buttons) return grid.onpointercancel();
      if(line.hidden && Math.hypot(m.clientX-x,m.clientY-y)<5) return;
      grid.setPointerCapture(e.pointerId); line.hidden=false;
      const end=Math.max(rect.top,Math.min(rect.bottom,m.clientY)), left=Math.min(x,m.clientX), right=Math.max(x,m.clientX), top=Math.min(y,end), bottom=Math.max(y,end);
      Object.assign(line.style,{left:`${left}px`,top:`${top}px`,width:`${right-left}px`,height:`${bottom-top}px`});
      selected=new Set(e.shiftKey||e.ctrlKey||e.metaKey?start:[]);
      for(const [id,r] of boxes) if(r.top<bottom && r.bottom>top && r.left<right && r.right>left) {
        if((e.ctrlKey||e.metaKey)&&selected.has(id)) selected.delete(id); else selected.add(id);
      }
      anchor=null; sync();
    };
    grid.onpointerup=grid.onpointercancel=()=>{line.hidden=true;grid.onpointermove=null;};
  };
  grid.onscroll=()=>{if (grid.contains(trigger)) dismiss();};
  window.onresize=()=>{dismiss(); if(!peek.inert) present(mode);};
})();
