(() => {
  if (parent===window || !new URLSearchParams(location.search).has('surface')) return;
  const root=document.documentElement;
  root.dataset.embedded='';
  document.querySelectorAll('a[href="../index.html"][target="_top"]').forEach(link=>link.remove());
  const sheet=document.createElement('link');
  sheet.rel='stylesheet';sheet.href='../dock/skin-shared.css';document.head.append(sheet);
  addEventListener('message',({source,data})=>{
    if (source!==parent || data?.type!=='dock-skin' || !/^[a-z]{1,16}$/.test(data.material)) return;
    root.dataset.dockFinish=data.material;
    if (!location.pathname.includes('/relief/')) root.dataset.finish=data.material;
  });
})();
