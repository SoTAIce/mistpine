# 第一章收尾：特写、调查变体、结尾回顾（2026-12-03，剧情会话 Sonnet）

GDD §11 #63 的剧情部分。只写文字和数据，没有改代码逻辑、ID、flag。

## 1. 最后 7 个"!"点
`src/data/closeups.json` 新增 7 条（`once: true`），英文出图描述在 `closeup_art_list.md` §6。车库两件（红玻璃纸、显影盘）只写道具本身的质感和以斯拉的习惯，没有说破红光、包灯、关顶灯的解法；电线只写"有人一直在缠胶带"，不碰电闸；暗面三件（倒下的墙、池子、水泵房）只写感受，不剧透烧印、以斯拉所在。

## 2. 调查变体
`src/data/inspect_variants.json`：15 个调查点，全部是"第 2 次 / 第 3 次及以后"（`repeat`）和/或角色专属（`by_char`，只用 `char_theo`、`char_june`、`char_felix`，雷恩、以斯拉第一章不可操作）。口吻按人设：西奥爱列清单、琼挑错毒舌、菲利克斯用笑话躲开害怕；没有拿以斯拉失踪开玩笑，带伤感的几条（餐桌、床、电话）只让人轻轻点一句。

## 3. 第一章结尾回顾
`src/data/recap.json`：9 张幻灯片 + 一句 outro。3 张用 `requires_flag` 控制（车库显影 `flag_contact_sheet_developed`、莉迪亚 `flag_lydia_badge_shown`、电闸 `flag_breaker_repaired`），最少 6 张。图全部复用已有的 `cg_/cu_/card_`；唯二尚未画的是 `cu_forest_floodlight_wire`、`cu_outskirts_dark_pool`，它们本来就在第 1 节那 7 张里，没有为回顾另外新增出图。outro 引向第二章：门外女孩那句"那座桥，不是桥"。

## 4. 地图兜底文字
`inspect_forest_floodlight_wire` 的 text 在 `forest_edge.mjs` 和 `map_forest_edge.json` 里统一改成和 `dlg_ch1_forest_floodlight_wire` 同一意思的简短版。

## 5. 验证
`npx vitest run`（126 个）、`npm run build` 通过。`validateData` 当前不检查 `inspect_variants.json`、`recap.json`（读取逻辑在程序会话），需要程序合入后再确认格式被认。
