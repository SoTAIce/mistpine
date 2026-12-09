# 第二章实机走查（2026-12-09 PST，分支 `claude/ch2-playtest`，基于 `claude/ch2-build` 6c69d6e）

调试面板"第二章"跳段，用 `installPlaytestKit`（`src/story/ch2_segments.ts`）手动推帧、按键推进对白。截图是 800×600 画布。

| 段 | 状态 | 走到的关键事件 | 截图 |
|---|---|---|---|
| 1 后屋 | 通 | 开场四连对白按 E 推进；古斯拉椅子 | `seg1_backroom_opening.jpg` |
| 3 修招牌 | 通（修后） | 玛琳撬配电箱 → 琼换变压器 → 雷恩确认对白 → 读条 → 招牌亮、汽水红光点 open、`dlg_ch2_sign_lit` | `seg3_soda_sign_lit.jpg` |
| 4 暗面主街 | 通（修后） | 进入对白；木板第一次撬棍教学、撬开换图；推开示范叠影出现、玛琳推开（僵直）；电话亭响铃、接听 | `seg4_dark_street_booth_headache.jpg`（含雷恩头痛 HUD 红针、边缘雪花） |
| 5 河湾桥 | 通（修后） | 到达对白；队伍四人暗面、菲利克斯现实层支援点；暗面背景已加载 | `seg5_bridge_dark_start.jpg` |
| 5 断口 | 通 | 合唱启动；桥上大团 + "桥"叠影；（合唱全程、应答、信号灯在上一轮已实测） | `seg5_bridge_mass.jpg` |
| 6 图书馆 | 通 | 琼的母亲对白、挂历、缩微胶片两帧线索 | `seg6_library_microfilm.jpg` |
| 7B 后屋 | 通（修后） | 费恩到达 → 搜查（随行到扫视位、暴露计数）→ 暗语 → 没握住 → check_fenn → 名片 → 西奥的手 | `seg7b_fenn_search.jpg` |
| 8 暗房 | 通（修后） | 窥视看见追踪叠影 → 对白 + 目标 → 琼修灯座 → 装底片 → 雷恩确认 → 过曝烧掉（70+35 透支一次） | `seg8_darkroom_after_burn.jpg` |

给用户看的 5 张：`seg5_bridge_mass.jpg`、`seg3_soda_sign_lit.jpg`、`seg4_dark_street_booth_headache.jpg`、`seg7b_fenn_search.jpg`、`seg6_library_microfilm.jpg`。

## 代码侧修了什么
1. 第 4、5 段跳段队伍：菲利克斯留在现实层（第 5 段在 `support_spawn`），暗面四人；进图时跟随者散到出生点周围相邻格（以前同一格叠成一个人，看起来只有两个）。
2. 河湾桥暗面太黑：暗面遮罩浓度改读地图属性 `dark_alpha`，河湾桥默认 0.8（原 0.93，没有灯时只剩手电圈）。背景 `bg_map_river_bridge_dark` 确认已加载（1024×416）。桥上大团画在暗面遮罩之上、半透明。
3. 跳段后清掉 `ch2_init` 发道具的一串"获得…"提示。第 3 段预设补第 2 段完成 flag（之前会重播周日计划）和修招牌目标；第 8 段预设补 `flag_ch2_fenn_visited`。
4. 换变压器：`repair_requires_item` 的设备（`device_soda_transformer` 状态 `burnt`）之前不能互动；现在琼带着道具按住 `repair_s` 秒装上，用掉道具、设 `flag_soda_transformer_fitted`。
5. 地图的 `on_success`（汽水氖管点亮后设 `flag_ch2_gate_soda_open`）之前没被读，现在和 `on_emp` 都认。
6. 暗面门框 `st_door_frame_dark`、木板 `st_door_pry_main_dark_boards_nailed/_pried` 接上（美术 art-ch2-fix 的锚点）。
7. 带 `requires_flag` 的叠影在 flag 刚满足时就生成（推开教学叠影）。
8. 费恩随行：搜查期间关视野、直接站到扫视位（之前被看守逻辑拉回原位）；视野关掉的看守也按 pos 画。第二章里只有 B 线格雷家的邻居看守用视野。费恩和两名随行只在第 7 段出现（之前第二章全程都在后屋）。
9. flag 触发的对白排队到当前对白结束后再播、看过的不重播（之前名片 / 西奥的手叠在 check_fenn 对白上面）。
10. 放大机：地图写的是 `power_on → overbright`，之前只改状态不计时，烧不掉；现在按过曝处理。

## 交给关卡（地图）
1. （已在 level-ch2-fix2）河湾桥入口出生点 (5,2) 在左上角窄处，被 HUD 盖住，四人只能挤在一格。
2. 河湾桥暗面要更亮或更暗可以写地图属性 `dark_alpha`（程序默认 0.8）。
3. `npc_fenn_aide_a/b` 的 `npc: npc_fenn_aide` 没有对应精灵，显示成灰色占位方块 → 转美术（或换成已有 NPC 精灵）。
4. 放大机的 `emp` 建议直接写 `effect: overbright`（现在程序兼容 `power_on → overbright`）。

## 其他发现（没修）
- 调试强制显形叠影（"全部显形"）时，屏幕上会出现一条横贯的黄线，止于叠影脚下；正常游戏没见到，第一章叠影渲染的问题，待查。
- 连续跳段后右上角地名 / 目标有一次没刷新（停在上一段的图书馆），疑似只在调试跳段时出现。
- 缩微胶片弹窗打开时，右侧的 toast 仍压在弹窗上面。
- "过桥小叠影" `spr_afterimage_small` 还没用上：河湾桥三只叠影现在用普通叠影图。要不要换，请美术 / 机制定。
