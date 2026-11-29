# 机制会话 · 交接备忘

产出：docs/mechanics/ 下 controls.md、systems.md、slice_flow.md、data_schema.md。已对齐 docs/story 的 world.md / characters.md / chapter1.md / asset_list.md（截至 03:18）。

## 给剧情会话：机制已采纳 / 需要你们配合的地方
- 采纳：固定红光点（学校暗房、小屋两处可穿越；汽水招牌 unstable 只拍照）；叠影只听不看、声波可见；被抓回检查点 + flag_faded_<char>；低电量闪烁引怪；拍照冲洗"换场景即洗好"；烧印 3 s 聚光 = 15 电量；躲藏点；第一章可操作 西奥/琼/菲利克斯，雷恩不可操作（干扰+头痛规则已写好留给第二章）。
- 属性：stat_nerve / stat_speech / stat_wits / stat_agility，修正 = 等级 − 2。
- 小屋红光门 = 琼自己的手电挂上去，琼守门（mode guard），门电量 0.4/s。
- 需要剧情配合：clue_darkroom_locked 成功/失败两版文本（variants）；莉迪亚做对白选项不做 d20；第 1 段"至少切换一次角色才能出门"需要一句理由台词；d20 默认允许玩家选谁出面（若坚持西奥，加 speakerLock）。
- 后屋地图 ID 用 asset_list 的 map_backroom。

## 待主会话裁决（汇总）
见 systems.md §12、slice_flow.md §6、data_schema.md §13。重点：
1. 把"固定红光点"和"叠影靠听、声波可见"写回 GDD §5。
2. 切片估时约 34 min，超 30 min；可砍第 3 段偷听。
3. 人类看守（现实层轻量潜行）是机制新增，可改成纯对话以缩范围。
4. 数据字段命名风格 snake_case（剧情）vs camelCase（机制）需统一。

## 第一轮裁决后的修改（按 GDD §11）
- JSON 字段名和 effect type 值全部 snake_case；speaker_lock 未使用；标记加值只用 mark_target，flag_marked_sheriff_folder 已删除。
- 人类看守只剩第 4.1 段奥蒂斯；第 3 段费恩来访是纯过场，自动给 clue_fenn_visit。切片估时约 31 min。
- 尺寸与碰撞写在 systems.md §0.1：孩子 16×24/碰撞 10×6，成人 16×32/12×6，叠影 24×40/14×8、受光框 18×36；抓捕距离 14 px，呼吸感知 32 px。
- 声波环的绘制参数写在 systems.md §4.1。

## 按 GDD §11 #29–36 的修改（制作期）
- 数值以实现为准：抓捕 12 px、呼吸 24 px；精灵 孩子 24×32 / 成人 24×40 / 叠影 32×48，碰撞框取 manifest body，封顶 12×8。
- 6.3 追逐只在外围（约 13 格），进松林叠影放弃；剧本追逐僵直后继续追。长走廊解法 C = 借教室门洞避让。
- 奥蒂斯：视野累计 0.8 s 且（无 clue_gray_spot_photos 或在 trg_school_otis_zone 外）才算发现。
- 检查点 ID 唯一来源 slice_flow §4；新增进图 ID cp_backroom / cp_school_yard / cp_forest_road（只需程序在 load_map 设置）。
- data_schema：触发区 layer 属性、complete_when.any_flags、check_sheriff_result、max_dt_ms 50、坏灯引诱 1 s、地图目录 src/data/maps/ch1/。

## 2026-11-29 · 第一章打磨（云端机制会话，分支 `claude/mechanics-ch1-polish`，依赖 PR #1）

### 审阅主会话代写的部分（规则没改，只是对照代码补准确）
- systems §9.3：补充了几点。指令的 64 px 声波和结果无关，回答"没有开关"也照样发出；开关灯只在待命者所在的那一层找对象，接了电路的灯不能直接开关；对讲机"回来"会把躲着的人叫出来（有 32 px 出柜声），G 键不会；菜单会列出另一层的待命者。修正了一处错误的引用（§2.4 → §2.3）。
- systems §4.4：把抓捕的例外写全，包括僵直中不抓人、#41 只针对处于 `SCRIPTED_CHASE` 的那只叠影、守门的队员照常判定。
- systems §4.7：把"回滚 / 保留"写成表，写清游戏时间不回滚（#42），主动读档时游戏时间按存档恢复。

### 本轮机制自己的调整
- **红光点检查点**（slice_flow §4.1）：穿越本身不生成检查点。落点在检查点触发区里就按触发区设置，否则沿用上一个。`cp_<gate>_dark/real` 停用。新增事件检查点 `cp_school_darkroom_back`（4.4 逃回、返回对白结束后设置）。第一章所有穿越都在表里逐条核对过。
- **6.3 坏路灯**（slice_flow 6.3 附注）：模拟算出，闪烁 10 s 时只有 82.5% 的打灯时机能引到两只叠影（A 的巡逻线有 12.5 s 在 96 px 外）。改成 14 s 后是 100%。石子打不中的原因是准星起点没有锁定，不是 7 px 判定太小。
- `flag_faded_<char>` 记在被抓的队员身上（现在的代码记在当前角色身上）。
- 新文档 `docs/mechanics/audio.md`：音效需求清单草稿。

### 给程序的要求
1. `crossGate` 删掉生成 `cp_<gate>_<layer>` 的那一句；`onGateCrossed` 4.4 逃回那一支，在 `flag_school_dark_done` 之后设 `cp_school_darkroom_back`；`checkpoints.ts` 导出第一章合法 ID 列表，开发模式下遇到表外 ID 就警告，并加单测（slice_flow §4.1）。
2. `abilities.json` 的 `ability_slingshot.faulty_lamp_flicker` 10 → 14。
3. 弹弓进入瞄准时，自动锁定朝向 ±45° 内最近的可打目标；石子命中改成线段检测（systems §2.3）。
4. `caught()` 把被抓的队员 `m.id` 传给 `restoreCheckpoint`（systems §4.7）。

### 给关卡的要求
- 地图不用改。在 `build_ch1.mjs` 的自检里加一条：`lamp_outskirts_faulty` 对两条巡逻线"连续在 96 px 外"的最长时间 ≤ 13 s（slice_flow 6.3 附注）。
- 只有程序的实现一定要 spawn 点时，才补 `spawn_cp_school_darkroom_back`。

## 待主会话裁决（2026-11-29）
1. 音效由哪个会话负责，资源放哪、谁维护（audio.md §10 第 1 条）。
2. 地面材质数据由谁标：美术在瓦片属性里标 `surface`，还是程序维护"瓦片集 → 材质"对照表、关卡给 `noisy` 加 `noisy_kind`。机制倾向后者（audio.md §10 第 2 条）。
3. 建议在 GDD §11 记一条：穿越红光点不生成检查点，表外穿越沿用上一个检查点（补充 #35）。

### 裁决结果（总控 2026-11-29 回复）
- 第 3 条已采纳，写进 GDD §11 #43。坏路灯闪烁 14 s 和弹弓自动锁定记为 #44。
- 第 1、2 条（音效归属、地面材质数据）暂时搁置，等用户决定是否开始做音效。audio.md 先作为草稿保留。
- 给程序的四条要求由总控转交；关卡自检项等关卡会话开工时再交代。
