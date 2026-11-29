# 关卡会话 · 交接

- 产出：`src/data/maps/ch1/` 8 张 Tiled JSON + `README.md`（清单、ID 约定、验证、程序配合、待裁决）+ `missing_tiles.md`。
- 生成：`node src/tools/levels/build_ch1.mjs`（可重复运行，带自检；`--preview` 打 ASCII）。脚本在 `src/tools/levels/`。
- 地图：map_backroom、map_main_street、map_photo_shop、map_hardware_store、map_gray_house、map_school、map_forest_edge、map_northridge_outskirts。
- 程序配合（详见 README §4）：触发区按 `layer` 过滤；叠影 `requires_flag`；`door_locked` 的 `event_open` + 交互文本；注册 flag_gray_house_unlocked / flag_school_chase_started / flag_reply_key_sent；6.3 追逐跨图（在 spawn_forest_chase_a/b 生成追兵）；吊钩候选被红光点抢占。
- 待裁决（README §5）：6.3 追逐约 35 格（slice 写 25）；长走廊不能在走廊内擦肩、要借教室门洞；systems 与 tuning 的抓捕/呼吸距离不一致；奥蒂斯视野会误判走说服路线的玩家；没做街机厅大堂。
