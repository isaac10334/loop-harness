// A host supplies trusted local instruments. Lab studies keep their own frame.
window.dockWorkspace = function(names, open, host) {
  const frames = host ? {} : studies;
  const glyph = host?.icon ?? icon;
  const query=new URLSearchParams(location.search), level=host ? 0 : Number(query.get('level')) || 0;
  const root=document.documentElement, catalog=$('catalog'), inset=$('inset');
  const nested=level>0, local=new Map(), margins=new Map();
  let parentSkin={material:root.dataset.finish || 'liquid',inset:6}, follow=nested;
  const instruments=Object.keys(names);
  for (const [id,[title]] of Object.entries(frames)) {
    if (id==='dock' && level>=2) continue;
    names[id]=id==='dock'?'Sub-dock':title;
    paths[id] ??= paths.arrange;
    const section=document.createElement('section');
    section.id=id;section.className='subsurface';$('rack').append(section);
  }
  /** @type {Record<string,string[]>} */
  const groups=host ? {Instruments:instruments} : {'Surfaces':['dock','pixels','swarm','foil','filament','relief','liquid'],
    'Studies':['workday','widget','library','pulse','patch','relay','forecast'], 'Sound':instruments};
  $('catalog-items').innerHTML=Object.entries(groups).map(([label,keys])=>`<h3>${label}</h3><div>${keys.filter(k=>names[k]).map(k=>
    `<ui-button><button data-instrument="${k}" style="--ink:${frames[k]?.[2] || 'var(--dock-accent)'}" title="Open ${names[k]}">${frames[k]?plate(k):glyph(k)}${names[k]}</button></ui-button>`).join('')}</div>`).join('');
  catalog.onclick=e=>{
    const item=e.target instanceof Element && e.target.closest('button');
    if (item && item.dataset.instrument) {catalog.hidePopover();open(item.dataset.instrument);}
  };
  catalog.addEventListener('beforetoggle',()=>{
    const r=$('instruments').getBoundingClientRect();
    catalog.style.top=r.bottom+8+'px';
    catalog.style.left=clamp(r.left-100,8,innerWidth-420)+'px';
  });
  if (nested) root.dataset.nested='';
  /** @param {Element|null} frame */
  function skin(frame) {
    if (!(frame instanceof HTMLIFrameElement) || !frame.parentElement) return;
    const material=local.get(frame.parentElement.id) || root.dataset.finish;
    frame.contentWindow?.postMessage({type:'dock-skin',material,inset:inset.valueAsNumber},'*');
  }
  function sync() {
    inset.valueAsNumber=margins.get(root.dataset.finish) ?? (follow ? parentSkin.inset : host?.inset ?? window.dockThemes[root.dataset.finish ?? "liquid"].inset ?? 6);
    if (inset.nextElementSibling) inset.nextElementSibling.textContent=inset.value+' px';
    root.style.setProperty('--panel-inset',inset.value+'px');
    document.querySelectorAll('.subsurface iframe').forEach(skin);
  }
  inset.oninput=()=>{
    margins.set(root.dataset.finish,inset.valueAsNumber);
    if (nested) $('inherit').hidden=false;
    sync();
  };
  addEventListener('dockfinishchange',sync);
  if (nested) {
    $('surfaces').addEventListener('click',e=>{
      if (e.target instanceof Element && e.target.closest('[data-material]')) {follow=false;$('inherit').hidden=false;}
    },true);
    $('inherit').onclick=()=>{follow=true;$('inherit').hidden=true;margins.clear();setDockFinish(parentSkin.material);sync();};
    addEventListener('message',({source,data})=>{
      if (source!==parent || parent===window || data?.type!=='dock-skin' || !Number.isFinite(data.inset) || data.inset<0 || data.inset>22) return;
      parentSkin=data;
      if (follow) {setDockFinish(data.material);sync();}
    });
  }
  sync();
  /** @type {Workspace['attach']} */
  const attach=(panel, key)=>{
    const surface=$(key);
    if (local.has(key)) panel.dataset.finish=local.get(key); else delete panel.dataset.finish;
    if (host) return host.attach(surface,key);
    if (!frames[key]) return;
    if (!surface.firstChild) {
      const frame=document.createElement('iframe');frame.title=names[key];
      frame.onload=()=>skin(frame);
      const folder=key==='workday'?'../../orbit':`../${key}`;
      frame.src=key==='dock'?`index.html?level=${level+1}`:`${folder}/index.html?surface`;
      surface.append(frame);
    } else skin(surface.firstElementChild);
  };
  /** @type {Workspace['park']} */
  const park=keys=>{
    for (const key in names) {
      const node=$(key);
      if (frames[key] && !keys.has(key)) node.replaceChildren();
      if (node.parentElement!==$('rack')) dockMove($('rack'),node);
      const item=catalog.querySelector(`[data-instrument="${key}"]`);
      if (!(item instanceof HTMLButtonElement)) continue;
      item.toggleAttribute('data-present',keys.has(key));
      item.title=keys.has(key)?'Show '+names[key]:'Open or drag '+names[key]+' into place';
    }
  };
  function restore(/** @type {Map<string,number>} */ saved) {
    margins.clear();
    saved?.forEach((value,key)=>margins.set(key,value));
    sync();
  }
  return {attach,park,local,nested,glyph,margins,restore,description:key=>frames[key]?.[1] ?? names[key],lab:query.has('lab')};
};
// append() navigates an iframe again, destroying a live child desk on every split.
/** @param {HTMLElement} host @param {HTMLElement} node */
function dockMove(host, node) {
  if (host.moveBefore && node.isConnected && host.isConnected) host.moveBefore(node,null);
  else host.append(node);
}
