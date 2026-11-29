window.lureTest = async (delay) => { const s=S(); catchLog.length=0; await jump("seg6o"); s.godMode=false;
  await goto(23,17); await adv(); await goto(18,19); await goto(13,16); if(delay) await run(delay);
  await face("W"); await tap("R"); await run(50); const snap=s.aim&&s.aim.snap&&s.aim.snap.id; await tap("R"); await run(600);
  const lamp=s.world.obj("lamp_outskirts_faulty"); const flick=lamp.flicker;
  await use("hide_outskirts_bush"); const t0=s.playTime;
  const ok=await waitUntil(()=>s.state.d.vars.ev_felix_lured, 20000);
  return {delay, snap, hit: flick>0, lured: !!ok, after: Math.round(s.playTime-t0), mons: st().mons, caught: catchLog.length};
};
