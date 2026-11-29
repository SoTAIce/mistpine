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
