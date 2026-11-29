# 关卡会话 · 交接

- 产出：`src/data/maps/ch1/` 8 张 Tiled JSON + `README.md`（清单、ID 约定、验证、程序配合、待裁决）+ `missing_tiles.md`。
- 生成：`node src/tools/levels/build_ch1.mjs`（可重复运行，带自检；`--preview` 打 ASCII）。脚本在 `src/tools/levels/`。
- 地图：map_backroom、map_main_street、map_photo_shop、map_hardware_store、map_gray_house、map_school、map_forest_edge、map_northridge_outskirts。
- 程序配合（详见 README §4）：触发区按 `layer` 过滤；叠影 `requires_flag`；`door_locked` 的 `event_open` + 交互文本；注册 flag_gray_house_unlocked / flag_school_chase_started / flag_reply_key_sent；6.3 追逐跨图（在 spawn_forest_chase_a/b 生成追兵）；吊钩候选被红光点抢占。
- 待裁决（README §5）：6.3 追逐约 35 格（slice 写 25）；长走廊不能在走廊内擦肩、要借教室门洞；systems 与 tuning 的抓捕/呼吸距离不一致；奥蒂斯视野会误判走说服路线的玩家；没做街机厅大堂。

## 暂停记录（2026-11-29，云端关卡会话，分支 `claude/level-ch1-polish`）

总控通知用户用量接近限额，按要求暂停。本分支基于 `claude/art-ch1-polish`（PR #4），并合并了 `origin/claude/p0-ch1-wrapup`（PR #1，带 GDD #43、#44）。

### 已完成（`npm run maps:ch1` 自检 8 张图 + 盲区检查全部 OK）
1. **地面过渡瓦片接入**：`lib.mjs` 的 `SET_KEYS` 末尾追加 `tiles_ground_trans`（firstgid 235，前面图集的 gid 不变）。新增 `GROUND_MAT`、`pickTrans()`（照 `gen_polish.pick_trans` 翻译）、`transIssues()`；`buildMap` 的地面层按规则自动选帧（地图定义可用 `noTrans: true` 关掉）。过渡格数：学校 172、格雷家 82、松林 69/67、主街 68、外围 36；室内三张图为 0。
   - 已核对：和改动前相比，8 张图只有 `real_ground` / `dark_ground` 变了，碰撞、noisy、苔、对象、路线、触发区逐字节一致。
   - 自检新增警告：一格挨着两种高材质（mixed）、一格宽的低材质（narrow）。现在 0 条。
2. **外围 `northridge_outskirts.mjs` 两处地面修正**（只改地面字符，不影响碰撞）：南来的土路原来被后铺的草地盖掉，只剩 y18、y21 两条一格宽的土，改成先铺草地再铺土路；硬地南缘 y16 x10–30 改成路缘石 `c`，把柏油和草地、土路隔开（否则土路和草地的交界处会出现一格挨两种高材质）。叠影 B 的端点 (20,16) 现在在路缘石上，可走性不变。
3. **备注**：`trg_main_street_soda_peek` 的 note 改成"窥视（X）"。
4. **自检新增引诱盲区检查**（GDD #44）：`build_ch1.mjs` 的 `LURE_CHECKS`，速度和节点停顿从 `monsters.json` 读（32 px/s、2 s），引诱半径读 `tuning.noise.lure_pulse`（96）。按 AfterimageBrain 的实际巡逻方式（依次走节点、每个节点停 2 s）采样。结果：A 线 12.5 s、B 线 9.7 s，都 ≤ 13 s，和机制会话 slice_flow 6.3 附注的数字一致。故意把 A 线拉长到 x34 时报 16.5 s 并退出码 1，确认能拦住。

### 进行到一半
- **截图验收（任务 4）**：生产构建已在后台跑过（结果见下面"没验证"）；离线整图渲染脚本写了一半（在 scratchpad 的 `render.py`，用 Pillow 按 manifest 拼两层地面 + deco），卡在 `_dark` 图集路径的查找上：应该按 manifest 的 `path` 字段找图，不要按 key 拼文件名（`tiles_dark_chalk_symbols` 没有 `_dark` 版）。scratchpad 会被清掉，下次重写即可。

### 下一步
1. 修好离线渲染，逐张看现实层和暗面层的过渡有没有错帧、接缝（重点：学校前院、格雷家草坪、主街人行道 / 草地、松林土路、外围南端路缘石）。
2. `npm run build` → `npx vite preview` → Playwright 打开 `?testkit`，`jump('seg2' / 'seg3' / 'seg4d' / 'seg6' / 'seg6o')` 截游戏内截图。
3. 关掉无敌重走第 4 段暗面学校和第 6 段（6.1 → 6.3），记被抓次数。`goto` 不会自己从躲藏点出来，要先按 E。
4. 更新 `src/data/maps/ch1/README.md`（自检内容加上过渡警告和盲区检查；外围地面改动）和 `missing_tiles.md`（"草地 / 土路 / 柏油的转角过渡"移到"已替换"）。
5. 对 main 开 PR，写明依赖 PR #1 和 #4。

### 没验证过
- 过渡瓦片在游戏里的实际显示（现实层 + 暗面 `_dark` 图集），一张截图都还没看。
- 生产构建是否通过（暂停前构建还在后台跑，没看结果）。
- 改地面后的重走（第 4 段暗面、第 6 段）。地面改动不碰碰撞和吵地面，理论上不影响，但没实测。
- 草地字符只算 `. , ' ;`。密林 `Y`、灌木 `y` 底下也是草地，但没有算进过渡，土路贴着树林的地方仍是硬边，要看截图再定要不要算进去。
