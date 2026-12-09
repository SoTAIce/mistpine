# 第一章 flag 清单（剧情 → 程序）

> 剧情会话维护。`docs/story/tools/validate_story.mjs` 会读这张表：表里第三列写"程序"的 flag，视为由代码设置。

## 1. 需要新注册的 flag

**无。** 第一章正式对白用到的 45 个 flag 全部已在 `src/data/flags.json` 里注册。剧情这边没有新增 flag，阶段判断都用程序已有的 flag。

## 2. 对白读取、但需要程序来设置的 flag

对白的选项条件和检定加值会读下面这些 flag。剧情数据里没有地方设置它们，需要程序设置。

| flag | 说明 | 谁来设 |
|---|---|---|
| `flag_showed_gray_spot_photos` | 警长检定 +2。director.ts 已在和警长说话时按"有没有灰斑照片"自动设置 | 程序 |
| `flag_has_gray_spot_photos` | 奥蒂斯的"出示照片"选项。拿到 `clue_gray_spot_photos` 时自动设（flags.json 已写明） | 程序 |
| `flag_has_father_badge` | 莉迪亚的"出示照片"选项。拿到 `clue_father_badge` 时自动设 | 程序 |
| `flag_photo_darkroom` | 后屋看照片时多出"凑近看暗房那张"的选项（黄雨衣人影） | 程序 |

## 3. 剧情对白负责设置的 flag

下面这些 flag 由对白的 `set_flags` 设置。director.ts 里也设了其中几个（如 `flag_first_cross`、`flag_reply_key_sent`、`flag_met_wren`），两边都设不会出错。

`flag_prologue_done` `flag_backroom_open_done` `flag_clueboard_unlocked` `flag_ezra_missing_known` `flag_theo_resolve` `flag_theo_guilt_hint` `flag_theo_mentions_school` `flag_first_dest_main_street` `flag_first_dest_gray_house` `flag_sheriff_check_pass` `flag_sheriff_check_fail` `flag_gray_house_unlocked` `flag_met_pike` `flag_film_handed` `flag_met_marlene` `flag_met_ruth` `flag_ruth_camera_offered` `flag_otis_let_in` `flag_first_cross` `flag_saw_afterimage` `flag_school_dark_done` `flag_ch1_trust_adults` `flag_ch1_keep_secret` `flag_lydia_badge_shown` `flag_made_red_gate` `flag_reply_key_sent` `flag_found_ezra` `flag_saw_guardian` `flag_met_wren` `flag_ch1_complete`

以后调剧情时机时，请以对白里设置的位置为准。

## 5. 第二章新增（2026-12-09，剧情大纲）

第二章的 flag、变量、道具、线索、目标、检查点的完整清单见 `docs/story/chapter2.md` §9（含机制侧和关卡侧 ✎ 的新增项）。正式对白写出来时，再把第二章实际用到的 flag 逐条补进本表。目前都是**待程序注册**。

### 5.1 第二章 flag 表（对白数据实际用到、`flags.json` 还没有的，待程序注册）

| flag | 说明 | 谁来设 |
|---|---|---|
| `flag_afterimage_follower_gone` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_backroom_chair_wren` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_booth_call` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_bridge_lead` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_bridge_revealed` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_chair_placed` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_complete` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_cover_30` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_cover_90` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_dads_called` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_dark_shove_done` | 第二章（见 chapter2.md §9.1） | 程序 |
| `flag_ch2_darkroom_rest_taught` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_electroscope_built` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_enlarger_fixed` | 第二章（见 chapter2.md §9.1） | 程序 |
| `flag_ch2_epilogue_radio` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_fenn_visited` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_follower_seen` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_gate_soda_open` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_gus_blocks_door` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_has_badge` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_june_theo_talked` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_library_mother_talked` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_lydia_ally` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_prologue_done` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_prologue_emp_done` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_ruth_met` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_sheriff_cold` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_sheriff_met` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_start` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_sunday_a` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_sunday_b` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_terms_june` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_tuesday_clock` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_wren_held_by_char_felix` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_wren_switched` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_ch2_wren_terms` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_check_fenn_fail` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_check_fenn_pass` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_check_marlene_fail` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_check_marlene_pass` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_dark_main_street_done` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_deduced_bridge_people` | 第二章（见 chapter2.md §9.1） | 程序 |
| `flag_deduced_wednesday` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_fenn_saw_fingers` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_gate_river_signal_open` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_has_daniel_plates` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_has_marlene_photo` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_library_microfilm_read` | 第二章（见 chapter2.md §9.1） | 程序 |
| `flag_marlene_joined` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_marlene_reluctant` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_negative_burned` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_river_chorus_started` | 第二章（见 chapter2.md §9.1） | 程序 |
| `flag_river_film_seen` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_soda_box_open` | 第二章（见 chapter2.md §9.1） | 程序 |
| `flag_soda_sign_fixed` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_soda_transformer_fitted` | 第二章（见 chapter2.md §9.1） | 程序 |
| `flag_theo_shows_fingers` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_wren_character_card` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_wren_in_party` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_wren_joined` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_wren_pulled_to_seat` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
| `flag_wren_refused_trade` | 第二章（见 chapter2.md §9.1） | 剧情对白 |
