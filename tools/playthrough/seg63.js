window.seg63 = async (opts={}) => {
  const r=[]; const s=S();
  r.push(await goto(23,17)); await adv();
  r.push(await goto(18,19)); r.push(await goto(15,15)); await face("W"); await tap("R"); await run(200); await tap("E"); await run(300);
  r.push(await use("hide_outskirts_bush")); await run(300);
  const lured=await waitUntil(()=>s.monsters.every(m=>m.state==="EDGE_WAIT"), 20000); r.push("lured "+lured+" t="+Math.round(s.playTime));
  if(opts.delay) await run(opts.delay); await tap("ONE"); await run(300);
  r.push(await goto(22,10)); if(opts.place){ const a=mon("afterimage_outskirts_a").brain, b=mon("afterimage_outskirts_b").brain; a.x=15*16+8; a.y=12*16+8; b.x=16*16+8; b.y=8*16+8; a.enter("SEARCH"); b.enter("SEARCH"); } r.push(await goto(20,9)); await adv();
  r.push("chase t="+Math.round(s.playTime)+" "+st().mons.join(" ")+" | "+st().members.join(" "));
  const c0=caught();
  r.push(await goto(23,20,{run:true}));
  r.push("after run caught+"+(caught()-c0)+" "+st().pos);
  return r;
};
