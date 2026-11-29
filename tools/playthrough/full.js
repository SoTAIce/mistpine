// 第一章完整通关脚本（生产构建 + ?testkit；需要先注入 helpers.js）。每段返回一行日志。
window.full = {
  async title() { S().godMode=false; await tap("E"); await run(1000); await adv(); return st(); },
  async prologue() { await use("inspect_darkroom_enlarger"); await adv(); await use("inspect_darkroom_trays"); await adv(); await use("door_school_darkroom"); await adv(); await run(1500); await adv(); return st(); },
  async seg1() { await tap("TWO"); await run(300); await use("door_backroom_back"); await adv(); await exitTo("exit_backroom_to_main_street"); return st(); },
  async seg2() {
    await exitTo("exit_main_street_to_photo_shop"); await use("npc_harvey_pike"); await adv();
    await exitTo("exit_photo_shop_to_main_street"); await exitTo("exit_main_street_to_hardware"); await use("npc_marlene"); await adv();
    await exitTo("exit_hardware_to_main_street"); await use("npc_sheriff_caldwell"); await adv(); await run(500); await adv(); return st(); },
  async seg3() {
    await exitTo("exit_main_street_to_gray_house"); await goto(20,19); await adv();
    await use("npc_ruth_gray"); await adv();
    await use("inspect_ezra_desk"); await adv(); await use("inspect_ezra_desk"); await adv();
    await use("inspect_ezra_drawer"); await adv(); await use("inspect_ezra_wall_photo"); await adv();
    await use("npc_ruth_gray"); await adv();
    await use("obj_dad_camera_broken",{hold:3400}); await adv();
    await use("inspect_ezra_desk"); await adv(); await face("W"); await tap("Q"); await run(200); await tap("E"); await run(300); await tap("Q");
    await use("inspect_gray_garage_cellophane"); await adv(); await use("pickup_gray_garage_battery"); await adv();
    await exitTo("exit_gray_house_to_main_street");
    await goto(27,9); await adv(); await goto(27,9); await face("W"); await tap("Q"); await run(200); await tap("E"); await run(300); await tap("Q");
    return [st(), S().state.d.film.exposures]; },
  async seg4() {
    await exitTo("exit_main_street_to_school"); await use("npc_otis_miller"); await adv(); await use("npc_otis_miller"); await adv();
    await goto(26,22); await adv(); await use("door_school_darkroom"); await adv(); await goto(23,17); await adv(); await run(4500); await adv();
    await goto(23,16); await run(500); await adv(); await run(500); await adv();
    await use("gate_school_darkroom",{hold:3400}); await adv(); await run(2000); await adv();
    // 4.3
    await goto(24,21); await adv(); await goto(17,21); await adv(); await mossOpen("A"); await goto(10,21); await mossOpen("A"); await goto(5,16); await adv(); await lightOff();
    await use("hide_school_locker_2"); for(let i=0;i<25;i++){ await run(1000); if(busy()) await adv(); if(S().state.d.flags.flag_saw_afterimage) break; }
    await tap("E"); await run(500); await goto(5,9);
    const m=()=>mon("afterimage_school_hall");
    for(let i=0;i<300;i++){ const d=await monDir("afterimage_school_hall"); if(d>0 && m().x/16>20) break; }
    await goto(16,8); await goto(16,11); await goto(26,11);
    for(let i=0;i<300;i++){ const d=await monDir("afterimage_school_hall"); if(d<0 && m().x/16<22) break; }
    await goto(27,8); await goto(41,7); await goto(45,4); await adv();
    await use("inspect_school_dark_blackboard"); await adv(); await use("inspect_school_dark_hanging_film"); await adv();
    // 4.4 冲刺解法
    await goto(45,14,{run:true}); await goto(28,16,{run:true}); await goto(25,16,{run:true}); await use("gate_school_darkroom"); await run(1800); await adv();
    return st(); },
  async seg5() {
    await exitTo("exit_school_to_main_street"); await exitTo("exit_main_street_to_photo_shop"); await use("npc_harvey_pike"); await adv({choice:0});
    await exitTo("exit_photo_shop_to_main_street"); await exitTo("exit_main_street_to_backroom");
    await deduce(["符号：塔","符号：水滴","符号：向下箭头","主持人笔记"]); await adv(); while(S().modals.open){ await tap("ESC"); await run(100);} 
    await deduce(["我在塔下的水里","丹尼尔的工作证"]); await run(300);
    for(let i=0;i<5;i++){ const t=S().modals.top; if(t&&t.el.textContent.startsWith("线索板")){await tap("ESC");await run(200);} else await adv({choice:0}); }
    return [st(), S().state.d.flags.flag_deduced_tower]; },
  async seg6() {
    await exitTo("exit_backroom_to_main_street"); await exitTo("exit_main_street_to_forest");
    await goto(23,29); await adv(); await use("npc_lydia_chen"); await adv({choice:0}); await goto(22,14); await adv();
    await use("pickup_forest_cabin_battery"); await adv(); await use("obj_cabin_hook"); await adv();
    await use("gate_forest_cabin"); await run(1800); await adv();
    await tap("I"); await run(200); for(let k=0;k<4;k++) await tap("DOWN"); await tap("E"); await run(100); await tap("ESC"); await run(100);
    await goto(14,17); await goto(30,17); await goto(33,7); await adv(); await face("W"); await holdRun(["F"],3800); await adv();
    const f=()=>mon("afterimage_forest"); await goto(30,3); await waitUntil(()=>f().y/16>=8.5 && f().x/16<24, 60000);
    await exitTo("exit_forest_to_outskirts");
    // 6.3：分头 → 菲利克斯打坏灯、躲灌木 → 两只到灯下后切西奥去池下 → 追逐跑回松林
    await goto(23,17); await adv(); await goto(18,19); await goto(13,16); await face("W"); await tap("R"); await run(50); await tap("R"); await run(400);
    await use("hide_outskirts_bush"); await waitUntil(()=>S().state.d.vars.ev_felix_lured, 20000); await adv();
    await tap("ONE"); await run(300); await goto(22,10); await goto(20,9); await adv();
    await goto(23,20,{run:true}); await goto(23,21,{run:true}); await run(1200); await adv();
    await use("gate_forest_cabin"); await run(1800); await adv(); await run(1500); await adv();
    return [st(), S().lastRun]; },
};
