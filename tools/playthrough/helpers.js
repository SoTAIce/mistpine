window.objs = (filter) => { const s=S(); return [...s.world.objects.values()].filter(o=>!filter||o.def.id.includes(filter)||o.def.type.includes(filter)).map(o=>`${o.def.id}|${o.def.type}|${o.def.layer}|(${Math.floor(o.def.x/16)},${Math.floor(o.def.y/16)})|${JSON.stringify(o.s)}`); };
window.st = () => { const s=S(); return {map:s.world&&s.world.id, layer:s.active.layer, who:s.active.id, pos:[Math.floor(s.active.x/16),Math.floor(s.active.y/16)], busy:busy(), modal:s.modals.top&&s.modals.top.el.textContent.slice(0,80), obj:s.state.d.objectives.active, caught:caught(), t:Math.round(s.playTime), cp:s.checkpoint&&s.checkpoint.id, mons:s.monsters.map(m=>`${m.id}:${m.state}@${Math.floor(m.x/16)},${Math.floor(m.y/16)}`), members:s.members.map(m=>`${m.id}:${m.mode}${m.hidden?'(hid)':''}@${Math.floor(m.x/16)},${Math.floor(m.y/16)}`)}; };
window.trigs = () => S().world.parsed.triggers.map(t=>`${t.id}|${t.type}|(${Math.floor(t.left/16)},${Math.floor(t.top/16)}) ${t.w/16}x${t.h/16}`);
window.exits = () => objs('exit');
window.log=[];
window.adv = async (o={}) => { await advance({...o, log: window.log}); return st(); };
window.exitTo = async (id) => { const s=S(); const T=s.world.parsed.triggers; const t=T.find(t=>t.id===id) || T.find(t=>t.type==="exit"&&t.id.endsWith(id.slice(id.indexOf("_to_")))); const tx=Math.floor((t.left+t.w/2)/16), ty=Math.floor((t.top+t.h/2)/16); const r=await goto(tx,ty); await run(1200); await adv(); return [r, st()]; };
window.mossOpen = async (dir) => { const s=S(); await face(dir); if(!s.active.flashlightOn) await tap("F"); await run(1600); return s.active.flashlightOn; };
window.lightOff = async () => { if(S().active.flashlightOn) await tap("F"); };
window.mon = (id) => S().monsters.find(m=>m.id===id);
window.waitUntil = async (fn, maxMs=60000) => { let px=null; for(let t=0;t<maxMs;t+=100){ const r=fn(); if(r) return true; await run(100);} return false; };
window.monDir = async (id) => { const a=mon(id).x; await run(200); return Math.sign(mon(id).x-a); };
window.deduce = async (labels) => { const s=S(); await tap("C"); await run(200);
  const items=()=>[...s.modals.top.el.querySelectorAll('.item')];
  const sel=()=>items().findIndex(e=>e.classList.contains('sel'));
  const moveTo=async(i)=>{ for(let k=0;k<60&&sel()!==i;k++){ await tap(sel()<i?"DOWN":"UP"); } };
  for(const lb of labels){ const i=items().findIndex(e=>e.querySelector('span').textContent===lb); if(i<0) return 'missing '+lb; await moveTo(i); await tap("E"); }
  await moveTo(0); await tap("E"); await run(300); return s.modals.top&&s.modals.top.el.textContent.slice(0,100); };
window.mapview = (L, y0, y1, x0, x1) => { const s=S(), w=s.world; L=L||s.active.layer; let out=[]; for(let y=y0;y<y1;y++){let row=""; for(let x=x0;x<x1;x++){ const i=y*w.w+x; const moss=w.parsed.tiles.dark_moss&&w.parsed.tiles.dark_moss[i]>=0; const mo=s.monsters.find(m=>Math.floor(m.x/16)==x&&Math.floor(m.y/16)==y); const o=[...w.objects.values()].find(o=>w.existsIn(o,L)&&Math.floor(o.def.x/16)==x&&Math.floor(o.def.y/16)==y&&o.def.type!=="spawn"); row += (Math.floor(s.active.x/16)==x&&Math.floor(s.active.y/16)==y)?"@":mo?"X":o?o.def.type[0].toUpperCase():w.tileSolid(L,x,y)?(moss?"m":"#"):"."; } out.push(String(y).padStart(2)+" "+row);} return out; };
window.paths = () => Object.fromEntries(Object.entries(S().world.parsed.paths).map(([k,v])=>[k, v.pts.map(q=>[Math.floor(q.x/16),Math.floor(q.y/16)])]));
window.catchLog = window.catchLog || [];
if (!S().__wrapped) { const s=S(); const orig=s.caught.bind(s); s.caught = (m) => { if(!s.catching) catchLog.push({who:m.id, active:s.active.id, at:[Math.round(m.x),Math.round(m.y)], t:Math.round(s.playTime), mons:s.monsters.map(x=>`${x.id}:${x.state}@${Math.round(x.x)},${Math.round(x.y)}`)}); return orig(m); }; s.__wrapped=true; }
