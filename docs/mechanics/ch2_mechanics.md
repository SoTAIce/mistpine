# 第二章机制规格（ch2_mechanics）

> 机制会话产出，2026-12-09（PST）。依据：`docs/story/chapter2.md`（§1、§3、§8.1、§9、§10）、GDD §2、§9–11（#65–68）、`systems.md`、`controls.md`、`data_schema.md`、`interactions_design.md`。
> 目标：把第二章大纲里的机制需求写成**程序可以直接实现**的规格。数值都是**建议值**，最终进 `src/data/tuning.json`（见 §9）。
> 2026-12-09 同步：用户裁决"全部照推荐"，并按关卡会话（`docs/levels/ch2_levels.md` §9）、美术会话的推荐把规则合并进来（见 §10 末尾的合并记录）。
> 本文只改 `docs/mechanics/`。和大纲冲突、需要别的会话配合的地方统一收在 §10"待主会话裁决"，不改大纲。
> 致敬边界：沿用已采纳设定（头痛、雪花、静电竖发、耳鸣；没有流鼻血、没有念力）；"桥"的合唱只做叫名字，不用原著的任何台词、符号或表现。

目录：§1 雷恩 · §2 玛琳 · §3 队伍 · §4 新机关 · §5 d20 · §6 第一章分支与默认值 · §7 脚本头痛基线 · §8 新增 ID 汇总 · §9 实现清单（字段、schema、单测）· §10 待裁决

---

## 1. 雷恩（`char_wren`，`ability_emp`，`strain`）

雷恩序章起可操作（序章单人，第 1 段末加入花名册）。她有手电（电量 100，独立），能走、能交互、能躲，**没有其他角色的专属动作**：她的能力是干扰（R）、窥视（按住 X，任意位置）、休息、喝汽水。

### 1.1 干扰（R）：怎么选目标

| 项目 | 规则 |
|---|---|
| 射程 / 视线 | 80 px（5 格），不需要视线，**只作用于当前所在层**的对象（`shared` 对象会同步到另一层） |
| 瞄准 | 按 R 进入瞄准（原地不能移动，同弹弓）。范围内每个**有效目标**画一圈提示；准星自动落在最近的一个；方向键左右切换到下一个；R / `interact` 确认；`cancel` 取消。范围内没有有效目标：不进入瞄准，头顶气泡"附近没有电器"，**不耗头痛、不进冷却** |
| 有效目标 | 带 `emp` 属性（§9.3）且当前满足 `emp.requires_flag` / `emp.requires_state`。不满足的物件**不画圈**，走近时给一句气泡（`emp.invalid_bark`，例："没有电，点不亮"），不报错 |
| 伪目标"对讲机" | 瞄准列表最后一项永远是"对讲机"（小型，全频静音 20 s）。只有范围内没有别的有效目标时，它才是默认项 |
| 冷却 | 2 s（确认后开始计）。取消、无效不进冷却 |
| 并发限制 | 窥视中不能干扰；干扰瞄准中不能窥视；`ability_lock` 期间两者都不能用（§1.2） |
| 声音（暗面） | 目标处 32 px "嗡"（沿用 §2.3）。她自己头痛 ≥ 50 时，8 格内的收音机每 3 s 发一次 64 px 尖叫（沿用） |

**小型 / 大型**由对象的 `emp.class` 决定，下表是各类对象的**默认值**（物件没写 `emp` 但 `type` 在表里时，用默认；写了就以物件为准）：

| 目标（`type` / `device_type`） | `emp.class` | 效果（`emp.effect`） | 头痛 |
|---|---|---|---|
| `lamp` | small | `toggle`：开 ↔ 关（现实灯 → 暗面白洞安全区照常同步，§1.2） | +20 |
| `lamp_faulty` | small | `flicker`：闪烁 10 s（引诱脉冲每 1 s，§4.5） | +20 |
| `device` radio / tv | small | `blast`：大声 6 s，设备处每 1 s 一圈 96 px 声波 | +20 |
| 伪目标"对讲机" | small | `mute`：全频静音 20 s（沿用 §2.3） | +20 |
| `door_electronic`（电子门禁 / keypad） | large | `unlock`：永久解锁 | +35 |
| `device` fusebox / generator | large | `power_on`：启动、电路通电 | +35 |
| `gate`（带 `emp`） | large | `repair_to`：`broken` → `emp.to_state` | +35 |
| 第二章专用 `device` neon_sign、enlarger | large | `power_on` / `overbright`（§4.4、§4.6） | +35 |

**标记减免**：西奥的标记（§2.3，30 s）仍在该目标上时，头痛 −10，下限 0（小型 10，大型 25）。标记**不改变**小型 / 大型的分类。
**超额**：`头痛 + 消耗 > 100` 时效果照常生效，然后立即透支（§1.2）。
**覆盖值**：对象可写 `emp.strain_override`（数字），剧本用（序章门禁、5.4 信号灯）。

**读条 `channel_s`（大型干扰，2026-12-09 采纳关卡 #8）**：大型干扰确认后（有 `consent` 的先走确认对白）进入**读条 2.0 s**（`emp.channel_s`，缺省：large = 2.0、small = 0 瞬发）。
- 读条期间雷恩不能移动、不能窥视；头顶进度圈，目标处"嗡"声预热（暗面 32 px 一次）。
- 被打断（被抓、透支、`cancel`、被剧本打断）= **只取消**：**不加头痛、不进冷却**，效果不生效；`consent` 记忆 60 s 内再次施放不重复问。
- 头痛、冷却和效果在读条**结束**那一刻才结算（预览指针照常显示）。
- 5.4 信号灯：读条的 2 s 里追兵逼近，玛琳那一下推开由**脚本**触发（`scripted_shove`，不吃 20 s 冷却，因为这时控制的是雷恩）。

### 1.2 头痛（`strain`，0–100）

增长、阈值和表现沿用 `systems.md §2.4`，下面是第二章**补全**的部分。

| 来源 | 头痛变化 |
|---|---|
| 干扰 | +20 / +35（§1.1），标记 −10 |
| 窥视 | +6 / s（按住期间持续加，§1.3） |
| 5.2–5.3 合唱（`call_zone` 激活期间，仅雷恩在该区内） | +2.5 / s（`strain.chorus_per_sec`），其他来源照常叠加；合唱 25 s 约 +62 |
| 5.2 应答惩罚 | +40（`call.response_strain`，一次性，§4.1） |
| 汽水 | −30（§1.5） |
| 休息 | −15 / s（§1.4） |
| 自然恢复 | 最后一次用干扰 / 窥视 / 合唱加压 **3 s 后**开始：现实层 −1.5 / s，暗面层 −0.5 / s。**只在雷恩在花名册内且游戏在运行时计算**，过场、段落切换、她不在队里时**不恢复**（这也是 §7 要用"脚本基线"的原因） |

**状态与表现**（阈值沿用，补充细节）：

| 头痛 | 状态 | 表现 | 影响 |
|---|---|---|---|
| 0–49 | 正常 | — | — |
| 50–79 | 轻度 | 边缘雪花 10%，低频耳鸣，头发静电竖起 | 8 格内收音机尖叫（暗面产生 64 px 声波）。HUD 指针越过 50 刻度，琥珀色 |
| 80–99 | 重度 | 画面抖动 1 px / 8 Hz，雪花 25%，耳鸣高频，手柄每 2 s 弱震 80 ms | 移速 48 px/s、不能奔跑；她自己出面的对话类 d20 −2；**`check_fenn` 另有一条场景惩罚**（§5.2）。HUD 指针红色 |
| 达到 100 | 透支 | 抱头蹲下 4 s，雪花闪满一下 | 见下 |

**透支（collapse）**：
1. 当次干扰 / 窥视的效果**先生效**，再进入透支。
2. 蹲下 4 s：不能操作（可以**切走**，这是 controls §5"禁止切换"的唯一例外）；暗面里原地一圈 96 px 声波（`noise.strain_collapse`）。
3. 4 s 后头痛设为 70，**`ability_lock` 10 s**：干扰和窥视都不能用（HUD 指针变灰 + 小锁，倒计时环）；汽水和休息仍可用。
4. 透支**不是失败**：没有检查点回滚、没有惩罚，只记 `var_ch2_wren_collapses += 1`。
5. 剧本可以抑制声波（`collapse_mode: "quiet"`）或把蹲下改成跪下并推迟到过红光点之后（`collapse_mode: "kneel_after_cross"`，§4.6 信号灯用）。

**检查点回滚**：被抓回检查点时，**每人 `strain` 和 `ability_lock` 回到快照值**（和电量一样回滚；`systems.md §4.7` 回滚表补一行）。5.4 追逐的检查点设在透支结束后，所以回滚后她是 70 + 剩余锁时间。

### 1.3 窥视：任意位置（第二章起，仅雷恩）

| 项目 | 规则 |
|---|---|
| 条件 | **无距离限制**，不需要红光点。其他角色仍是 ≤ 4 格 |
| 时长 / 冷却 | 沿用：按住最长 6 s，松开或到时后冷却 3 s。所以一次最多 +36 头痛 |
| 头痛 | +6 / s，按住期间持续加（`peek.wren_strain_per_sec`，已有）。加到 100 时窥视立即结束并透支 |
| 表现 | 沿用 §1.4：另一层调色板为主，本层 30% 叠加。叠影、光区、门状态可见；粉笔符号仍是灰斑 |
| 能看到的额外东西 | **追踪叠影** `peek_ghost`（第 1、7、8 段）：在现实层，只有雷恩窥视时才画出来（§4.4）。其他角色窥视看不到 |
| 中断 | 松开 / 到时 / 当前层有叠影进入 CHASE（沿用）；`ability_lock` 期间不能开始 |
| 不能用的地方 | 地图触发区属性 `peek_blocked: true`（关卡可选，第二章没有硬性需求） |

窥视**不算应答**（§4.1），合唱期间可以用，但会加压头痛。

### 1.4 休息点

休息 = 在合适的地方按住 `interact`，原地不能移动，头痛 −15 / s。

| 地点 | 对象 / 条件 | 速率 |
|---|---|---|
| 街机厅后屋 | `rest_spot_backroom`（长沙发 / 台球桌边长椅，关卡放 1 个；对象类型 `rest`，关卡里的 ID 前缀 `rest_`，两者等价） | 15 / s |
| 照相馆暗房（**新图 `map_photo_darkroom`**） | `rest_photo_darkroom`（行军床，红色安全灯 `lamp_photo_safe_red` 下，雷恩的落脚处）。红灯下 ×1.5（`strain.rest_red_light_mul`） | 22.5 / s |
| 暗面安全区 | 雷恩碰撞框中心在任意安全区（§3.3：暗面灯、红光点、现实灯投下的白洞）内，**不需要物件** | 15 / s |
| 其他地方 | 不能休息，只有自然恢复 | — |

- 触发：头痛 > 0、满足上表之一、**附近没有其他可交互对象**（`interact` 优先给对象）时，头顶出现"按住 E 休息"；按住 0.5 s 进入休息。休息中再按任意方向键 / `cancel` 结束。头痛归零自动结束。
- 休息中不产生声音（暗面里原地不发声）；不能休息的情况：剧本强制追逐中、`ability_lock` 以外**没有**别的限制（锁定期间可以休息）。
- 红灯休息是**纯演出加成**：红灯下蹲坐的小动画（`anim_wren_rest_red`），可选。

### 1.5 汽水（`item_soda`）

| 项目 | 规则 |
|---|---|
| 效果 | 雷恩头痛 −30，下限 0；不重置自然恢复的 3 s 延迟 |
| 用法 | 背包"使用"，或雷恩是当前角色时**快捷键**（`quick_item`，键盘 Z，手柄 LB 长按 0.5 s）。喝 1.0 s，不能移动；头痛为 0、`collapse` 蹲下中不能喝（"不渴" / 不响应） |
| 谁能给 | 任何队员都可从背包"使用"，条件：雷恩在花名册内且**同一层**；不同层提示"雷恩不在这一层" |
| 声音（暗面） | 16 px（开瓶），一次 |
| 上限 | 3（`inventory.soda`，已有） |
| 来源 | ① 第 1 段：菲利克斯递给她的第一瓶是**剧情喝掉**（不进背包）；演出结束时背包里 `item_soda` = 2（古斯一瓶 + 菲利克斯一瓶）。② 后屋冰柜 `restock_soda_backroom`（`pickup` 类，无限次，补到上限 3）；照相馆暗房小冰箱 `pickup_photo_soda_fridge`（每次进图补 1 瓶，总数上限 3，关卡 §4）。只在现实层。③ 暗面散落 2 瓶（`pickup_soda_dark_main` 暗面主街 1 瓶、`pickup_soda_bridge_approach` 河湾路入口 1 瓶，关卡放）。④ 段落保底：第 7 段 B 线开场、第 8 段开场 `ensure_item item_soda ≥ 1`（§9.4） |
| 教学 | 第一次头痛 ≥ 50 时弹一次性提示 `tip_wren_soda`（"背包里有汽水，雷恩可以喝"） |

### 1.6 琼的验电器 HUD（`hud_electroscope`）

- 第 1 段琼做出头痛计（剧情设 `flag_ch2_electroscope_built`）之后才出现。**序章和第 1 段做出之前不显示指针**，只有雪花和耳鸣（序章教学靠表现，不靠 HUD）。
- 位置：屏幕左上、头像下方，表盘约 24×24 px。表盘一条弧线，指针角度 = `-70° + 140° × strain / 100`。
- 刻度：50 画琥珀色短刻线，80 画红色短刻线；指针 ≥ 50 时每 0.25 s 轻抖 ±1 px，≥ 80 时抖幅 ±2 px。
- 显示时机：雷恩是当前角色时**总是显示**；雷恩在队里、但不是当前角色时，头痛 ≥ 30 才显示（缩小版，不挡视线）；雷恩不在花名册时不显示。
- **预览**：瞄准干扰时，在当前指针外再画一根半透明"预览指针"，指向 `strain + 消耗`（已含标记减免）；预览 ≥ 100 时预览指针变红并画小闪电，提示"这一下会透支"。窥视按住时不画预览。
- 透支：指针顶到右端抖动；`ability_lock` 期间指针变灰 + 小锁 + 10 s 倒计时环。
- 不显示数字（可在设置里加"显示头痛数值"，默认关；不是第二章必需）。
- 美术：`ui_electroscope_frame`、`ui_electroscope_needle`、`ui_electroscope_preview`、`ui_electroscope_lock`（见 §8、给美术会话）。

### 1.7 关键大型干扰前的"可以吗？"确认对白

不做弹窗，用**对白**（对白暂停全局逻辑，沿用现有对白系统）。

| 项目 | 规则 |
|---|---|
| 生效条件 | 目标 `emp.consent` 有对白 ID，**且** `flag_ch2_wren_terms` 已设（第 1 段的约定生效），**且**雷恩同层有其他队员（没有人问就跳过，直接施放）。序章、第 1 段教学的干扰不带 `consent` |
| 谁来问 | `asker`：同层最近的队员；优先级西奥 > 琼 > 菲利克斯 > 玛琳（同距离按此顺序）。对白节点写 `speaker: "asker"`，剧情为每个问话人各写一句（`by_speaker` 变体，格式见 §9.3） |
| 流程 | 瞄准确认 → **不立即施放** → 播 `emp.consent` 对白（问话 + 选项）→ 选"可以"才施放（头痛、冷却、效果在这时才结算）；选"等一下"= 取消，不耗头痛、不进冷却 |
| "等一下" | 只有 `emp.consent_decline: true` 的目标才有（第 3 段招牌、第 8 段放大机）；记 `var_ch2_consent_declined += 1`；玩家可以先休息 / 喝汽水再来 |
| 单选版 | `consent_decline: false`：只有一个选项"……可以。"（第 5 段信号灯，追逐的最后时刻，没有退路；对白里不出现"等一下"） |
| 记忆 | 同一目标 60 s 内（`emp.consent_memory_s`）再次施放不重复问（例如被打断后重来） |
| 头痛提示 | 问话对白的开头由程序在 `predicted_strain ≥ 100` 时插入一条 `asker` 的变体行 `consent_warn`（"你的指针……"之类，文本剧情写）；不阻止选择 |
| 关键点 | 第 3 段 `device_soda_neon`、第 5 段 `gate_river_signal`、第 8 段 `device_enlarger` 三处（大纲 §8.1）。其余大型 / 小型干扰**没有**确认 |
| "收到" vs "可以" | 剧情口径：未带 `consent` 的干扰，雷恩的台词是"收到"（气泡，非必须）；带 `consent` 且选"可以"时是"……可以。"（大纲弧线节点 2、5）。机制只负责选项，不管台词 |

---

## 2. 玛琳（`char_marlene`，`ability_crowbar`）

- 第 3 段 `check_marlene` 之后设 `flag_marlene_joined` 入花名册（花名册 ≤ 5）。体型 `adult`（精灵 24×40，碰撞 12×6，GDD §8"高中生"）；属性沿用 `stat_nerve 5 / stat_speech 1 / stat_wits 2 / stat_agility 4`；有手电（电量独立 100）；`can_repair: false`。
- 能力是撬棍：R 推开叠影；按住 `interact` 撬 `door_pry`。撬棍是能力用物件 `item_crowbar_marlene`（`hidden_in_ui: true`，不进背包，入队时随 `flag_marlene_joined` 设 `grants_ability`）。

### 2.1 撬（`door_pry`）

| 项目 | 规则 |
|---|---|
| 对象 | 物件 `type: door_pry`，`variant`：`door`（焊死 / 锁死的门，如汽水配电箱）/ `board`（木板封路）/ `bars`（铁条）。**同一类行为，只有美术不同**。`sync: shared`（撬开后两层同步） |
| 操作 | 玛琳当前操控，面对对象按住 `interact` **2.0 s**（`ability_crowbar.pry_time`），进度圈沿用修理的 `hold`；松手清零 |
| 声音（暗面） | **完成瞬间**一圈 64 px（`pry_noise`），开始和过程中无声。（大纲写"有声音"；声音在结尾，玩家可以看着巡逻线算时机）|
| 其他角色 | 交互提示："撬不开。也许玛琳有办法。" |
| 效果 | 对象变 `open`（门）或消失（木板 / 铁条），设 `on_pry` effects。撬开后不可逆 |
| 标记协同 | 默认**无**（`ability_crowbar.pry_mark_mul = 1.0`，需要的话可调成 0.5 与琼的修理一致） |
| 现实层 | 同样可撬，无声音意义（现实层没有叠影） |
| 数据（2026-12-09 采纳关卡 #6） | `door_pry` 属性 `pry_s`（缺省 2）、`noise_radius`（缺省 64）、`sync`（可 `shared`：暗面撬开，现实同时开）、`open`、`variant`、`on_pry`；已写进 `data_schema` §10 / §15 |

### 2.2 推开（R，冷却 20 s）

| 项目 | 规则 |
|---|---|
| 条件 | 玛琳**是当前角色**；碰撞框中心距目标 ≤ 20 px（"1 格内"留 4 px 余量）；目标是叠影，状态为 `CHASE` 或 `SCRIPTED_CHASE`（`ALERT`、`PATROL`、`STUNNED`、`RETREAT` 无效） |
| 结果（普通 `CHASE`） | 叠影被推后 24 px（0.25 s），`STUNNED` 2 s（`shove_stun`），然后进入 `RETREAT`（沿用 §4.3，之后"对焦"时间加倍） |
| 结果（`SCRIPTED_CHASE`） | 同样推后 24 px + 僵直 2 s，**然后继续追**（和聚光规则一致，不进 RETREAT；剧本追逐不放弃目标） |
| 冷却 | 20 s，显示在能力冷却环上；没有目标时按 R 不触发、不进冷却 |
| 声音（暗面） | 推开瞬间 32 px（`shove_noise`，建议值）。大纲没写声音；推人是扭打，给一个小声更公平 |
| 伤害 | 无。对 `shovable: false` 的对象（`monster_bridge_mass`）无效 |
| **强制教学**（采纳关卡 #7） | 第 4 段撬开第一块木板后，导演生成一只剧本叠影（`afterimage_main_dark_pushdemo`，`SCRIPTED_CHASE`）冲向队伍，**强制切到玛琳**（`force_active`），出现提示"R 推开"，直到推开一次才解除（`flag_ch2_dark_shove_done`）；4 人单列走廊里叠影起追距离 ≥ 6 格，保证来得及 |
| 玛琳不是当前角色时 | **不会自动推**（跟随者位置由 AI 决定，玩家控制不了）。剧本追逐里用 `force_active`（§9.4）把控制权交给玛琳（5.4） |

### 2.3 四向动作需求（给美术，补 `docs/story` 之外的动作清单）

| 角色 | 动作（每项 ×4 向） | 备注 |
|---|---|---|
| 玛琳 24×40 | 站立、走、跑；**撬**（按住 2 s：双手压棍，2–3 帧循环，结尾 1 帧"崩开"）；**推**（出手 1 帧 + 收 1 帧，0.25 s）；躲藏进出（沿用通用） | 撬棍握在手里，所有帧都带 |
| 雷恩 24×32 | 站立、走、跑；**头痛轻度**（走路带静电，头发竖起，可作覆盖层）；**重度**（走路更慢、一手按太阳穴）；**透支蹲下**（抱头，1 向即可）；**窥视**（闭眼站立，1 向）；**施放**（抬手，2 帧）；**休息**（坐 / 蹲，1 向）；**喝汽水**（仰头，1 向）；**红灯休息**（可选） | 静电竖发、雪花是**覆盖层**，不需要每向重画 |

---

## 3. 队伍规则（第二章起）

### 3.1 花名册与层上限

| 项目 | 规则 |
|---|---|
| 花名册 | 西奥、琼、菲利克斯、雷恩（第 1 段末入）、玛琳（第 3 段入），最多 **5** 人。`party.max_size` 改 5（第一章实际只有 ≤ 3 人，行为不变） |
| 层上限 | 现实层 5 人，暗面层 **4 人**（`party.layer_cap`）。统计"在某层的人数"= 所有该层的花名册成员（跟随、待命、守门、躲着的都算） |
| 切换键 | `switch_1..5`（键 1–5）；`switch_next` / `switch_prev` 不变。顺序：西奥、琼、菲利克斯、雷恩、玛琳。花名册里没入队的人不出现在列表里 |
| 跟随队列 | 最多 4 个跟随者，间隔 20 px（沿用）。自动躲藏要找 3 格内空躲藏点，不够就原地待命（UI 闪红，沿用 §4.6） |
| 跟随者抓捕 | 任一队员被抓都整队回检查点（沿用）；人多 = 风险高，这是上限 4 人的原因 |

### 3.2 穿红光点时的"分队"

- 从**现实层进暗面**时，若 `现实层同组人数（当前角色 + 同层跟随者）+ 暗面已有人数 > 4`，穿红光点前弹出**分队面板**：5 个头像，当前角色固定勾选，其余可勾选，最多勾到暗面总数 4 人；`interact` 确认，`cancel` 取消（不穿）。
- 没被勾选的人自动设 `mode: wait`，留在现实层原位（标签"留守"），**可用对讲机支援**（§3.4）。
- 默认勾选：按跟随队列顺序取前几位；剧本可锁定（`force_roster`，§9.4）。第 4、5 段：暗面 = 西奥、雷恩、玛琳、琼；菲利克斯锁定"留守"，面板只显示不让改，一句提示"菲利克斯：我守着招牌。"
- 暗面已满 4 人时，现实层任何人走到红光点：提示 🚫"暗面里已经有 4 个人了"，不能穿。
- 暗面 → 现实：不限制（现实 5 人 ≥ 花名册）。穿过时**同层所有跟随者**一起过（沿用 §1.1）。

### 3.3 §1.7"自动收回"和换图的补充（第二章起）

两条规则会和人数上限冲突，所以补充：

1. **自动收回**（当前图没有 `open` 红光点时，另一层的队员回到当前角色身边）：
   - 当前角色在**现实层**：暗面里的人照旧收回到现实层（现实 5 人，无冲突）。
   - 当前角色在**暗面**：现实层的人**只在暗面人数 < 4 时才收回**，且收一个人检查一次；超过上限的人留在现实层，不算被"留下"（他们是安全的）。
2. **换图**（`systems.md §0`"全队一起走"）：新图属性 `support_spawn`（现实层出生点 ID）存在时，**留在当前角色另一层的人**不跟着去新图的暗面，而是**自动出现在新图现实层的 `support_spawn`**，`mode: wait`，对讲机里"X：我跟上了。"；没有 `support_spawn` 的图（第一章所有图）保持第一章行为。
   - 用在第 4 → 5 段：菲利克斯从主街现实层"到"河湾桥现实层桥头（剧情说他骑车赶去，机制就是这条规则）。
   - 切换角色对在**别的地图**上的队员无效（头像灰，提示"不在这里"），除非剧本放开（`remote_switch`，第二章不用）。
   - 第 2 段雷恩留在照相馆暗房：用同一规则的特例 `member.map = map_photo_darkroom` + `switchable: false`（头像灰"雷恩在暗房休息"）。见 §10 #6。

### 3.4 对讲机支援（留守队员，扩充 `systems.md §9.3`）

菜单里每个"待命 / 守门 / 留守"的队员除了开灯、关灯、回来，再加**技能指令**（现实层留守者才有）：

| 指令 | 条件 | 效果 | 代价 |
|---|---|---|---|
| `叫 菲利克斯：打 <目标名>` | 他在 8 格（128 px）内有 `radio_ok: true` 的 `noise_target` / `lamp_faulty` / `switch_target`；背包里有石子 | 他打一发，**必中**（无视线要求以外的限制），效果等同弹弓命中该对象；`noise_target` 的声波照常发（`shared` 对象在暗面同时发 80 px） | 呼叫者位置 64 px（沿用指令声波）；弹弓冷却 1 s；耗 1 颗石子 |
| `叫 琼：调频` | 她在现实层且调频冷却完毕 | 她做一次调频扫描，**结果对全队可见**（同一层的叠影幽灵标记）| 呼叫者 64 px；调频 10 s 冷却；琼自己 32 px 杂音（现实层无意义） |

- 目标列表只列"当前可用"的目标，名称来自对象的 `radio_label`（例"桥头西岸信号杆上的铃"）。没有可用目标则灰，下方说明"他够不着。"
- 静音、合唱期间（§4.1 `radio_lock`）整个菜单灰。
- 第二章只**要求**菲利克斯这一条（第 5.4 段）；琼的是通用接口，实现便宜就做，不做不影响通关。

**现实层 `shared` 噪声对象（采纳关卡 #9）**：`noise_target` 带 `sync: shared` 时，现实层被弹弓（含对讲机指令）命中，**在暗面同位置发出 80 px 声波**（和 §4.1 已有的"shared 对象本身的动作两层同时产生声波"一致；现实层本身的声音仍不过暗面）。暗面一侧被命中（石子无法从暗面打现实物件）不适用。例：`noise_river_rail_bell`。

### 3.5 地图与切换的其他约束

- 暗面里没有 NPC 对话，所以分队、确认对白只在现实层 / 红光点前发生；**例外**：雷恩的 `consent` 对白（§1.7）可以在暗面里弹出（对白暂停全局逻辑，不会被抓）。
- `party_wait`（G）作用对象不变：最近一次被切走的角色；留守者靠面板和对讲机管理。

---

## 4. 新机关

### 4.1 【不要应答】（第 5 段专用，`call_zone`，不泛化）

只存在于 `map_river_bridge` 暗面。用地图对象 `type: call_zone` 配置（校验：只允许 `map_river_bridge`）。**规则以关卡 §2.6 为准**（用户 2026-12-09 采纳关卡 #10），和 §1.2 的合唱加压合并成同一套：

**区域与触发**：区域 `trg_river_no_reply_zone`（暗面层，关卡 §2.6 的 x17–27,y9–17）；`trg_river_gap_view`（需 `flag_river_film_seen`）触发剧本"叠影躺在断口上"，之后合唱开始（`flag_river_chorus_started`）。

**时间轴**（t0 = 进入 `trg_river_gap_view`）：

| 时间 | 事件 |
|---|---|
| t0–t0+5 | 5 s 演出：镜头平移，"桥"的轮廓揭晓（`monster_bridge_mass` 是剧本道具，不可击败、不可推开、没有 AI） |
| t0+5 / +11 / +17 / +23 | 依次叫 4 个名字：西奥、琼、玛琳、**"鹪鹩"**（间隔 6 s，约 25 s 合唱）。第 4 声是**脚本事件** `evt_wren_near_answer`：雷恩差点应答，玛琳拽住她（不算玩家应答） |
| 合唱期间 | **叠影继续巡逻**（关卡 A、B 不停）；对讲机静音（`radio_lock`，V 菜单全灰，消息排队，结束后播放）；雷恩在区内每秒 +2.5 头痛 |
| t0+30（合唱结束） | **未应答**：雷恩头痛按剧本推到 100 → 透支（96 px 声波，"桥"转头，所有叠影对焦 1 s）→ 5.4 追逐 |

**应答的定义**（合唱期间，雷恩或任一队员在 `trg_river_no_reply_zone` 内）：
- 对话、`interact`（E）、对讲机回话（含给待命队员下指令，64 px 声波）——**都算**。
- **不算**：移动、奔跑（照常发声）、拍照、手电、能力 R、窥视、喝汽水。
- 区外的 E / 对讲机不受影响；合唱期间 V 菜单本身是灰的（`radio_lock`），所以实际能触发应答的是 E 和已在途的对讲机消息。
- 为了不让误按显得不公：区域边缘和第一声前画出**警示图标**（头顶小嘴 + 斜杠，`ui_no_reply_icon`），琼在演出里耳语一次"别出声"（教学，只此一次）。

**应答的后果**：合唱立刻停；"桥"转头，所有叠影对焦 1 s；雷恩头痛 **+40**（`call.response_strain`，在当前值上加，≥ 100 就透支）；进入 5.4 追逐。设 `flag_ch2_bridge_responded` 和 `var_bridge_responses += 1`。

**两条路都进追逐**：不应答的奖励是**多出约 20 s 的躲避 / 站位时间和较低的头痛**；应答则立刻追逐，雷恩多半没透支（头痛 = 当前 + 40）。程序实现 5.4 时**不假设雷恩已透支**：追逐起点统一为 `cp_bridge_chase`，雷恩头痛按实际值。

**检查点**：进入 `trg_river_gap_view` 之前 `cp_bridge_gap`；追逐开始处 `cp_bridge_chase`（关卡 `cp_river_escape` 是同一个点，ID 以 slice_flow §4 登记为准；被抓回这里，**不重播合唱**，flag 保留）。

数据格式见 §9.3 `call_zone`。

### 4.2 暗面电话亭一次性来电（复用 D8，加 `layer` 钩子）

- 物件仍是 `inspect_main_street_phone_booth`（现实 / 暗面同一个物件，暗面有 `_dark` 图）。`phone_incoming.json` 的条目新增 `layer`、`ring_seconds`、`ring_noise`、`ring_interval`、`trigger_radius_tiles`、`once`。
- **和刚合入的"暗面布景一律 idle、铃声只在现实层"的关系**：默认行为不变（`layer: "real"`）。只有 `layer: "dark"` 的来电，让**暗面一侧**进入响铃、可互动，**现实一侧保持不响**（大纲："现实层的电话亭不响"）。这是对 `10b6c6e` 的一处受控例外，见 §10 #7。

| 项目 | 规则 |
|---|---|
| 触发 | `when_flag: flag_ch2_dark_shove_done`（玛琳推开教学完成后），且当前角色在暗面、距电话亭 ≤ `trigger_radius_tiles`（8 格） |
| 响铃表现 | 暗面电话亭 `st_<id>_dark_ringing` 状态图（没有就抖动 1 px），暗面 K 级"!"亮；铃声循环 |
| 声音 | 响铃期间每 2.0 s 一圈 **64 px** 声波（`ring_noise`，铃是引怪的，沿用对讲机来电 64 px）。64 px = 4 格，关卡要保证 10 格（公园巡逻线）内没有巡逻线，或电话亭在霓虹光圈（安全区）里 |
| 接听 | 1 格内按 `interact`；接听即停铃、停脉冲。播一次**不可重播**的对白 `dlg_ch2_booth_call`，不暂停以外没有别的特殊处理（对白暂停全局逻辑） |
| 超时 | 响铃 **20 s**（`ring_seconds`）不接则停，flag 保留，玩家下次走近 8 格内再响（最多 3 次，之后自动当作"没接到"，由剧情补一条对讲机让关键信息不丢——这是第 4 段的主线信息：别回答） |
| 完成 | 设 `flag_ch2_booth_call`，`give_clue clue_dark_booth_call`。暗面电话亭恢复 idle 布景，不能再互动；现实层电话亭**一直是 G 级拨号**，全程不受影响 |
| 不做 | 暗面里自由拨号；任何其他暗面来电 |

### 4.3 现实潜行（第 7 段 B 线，简化版）

**只用一次，一次性演出。** 地图 `map_backroom` 现实层。A 线（警长上门）**不做潜行**（§4.3.3）。**采纳关卡 #15：以关卡 §5.3 的较简版本为准**（扫视位 + 躲藏点 + `check_fenn` + 一次性握手 QTE），本文原来的"随行视野累计 / 换位"规则作废。

#### 4.3.1 对象

| 对象 | 说明 |
|---|---|
| 5 个躲藏点（关卡 ID：`crates`、`pool_w`、`pool_e`、`cabinet`、`vent`，各容 1 人） | 规则同 §4.6，现实层没有声音；总容量 5 = 花名册人数 |
| 费恩 `npc_dr_fenn`（站在入口和古斯说话，不动）、两名随行 `npc_fenn_aide_a/b` | 随行**不用视野判定**，只做"扫视" |
| 4 个扫视位 `P1 (14,8) 查 crates`、`P2 (10,8) 查 pool_w + pool_e`、`P3 (6,4) 查 cabinet`、`P4 (14,3) 查 vent` | 每个位置停 3 s（`fenn_search.scan_dwell`），检查对应躲藏点 |

#### 4.3.2 流程

| 时间 | 事件 |
|---|---|
| 0–18 s | 费恩在门口和古斯说话（脚本）。玩家有 18 s 切换队员、把人放进躲藏点；**至少留 1 人不躲**（出面的人） |
| 18–38 s | 随行依次扫 P1→P4，每位 3 s，位置间走动约 2 s，全程约 20 s 一个来回。**扫视停留时占着被检查躲藏点的人 = 暴露**（计数 `var_ch2_fenn_exposed`，头顶"！"，不抓、不放回）。玩家可在扫视位之间换躲藏点（出入躲藏点沿用 §4.6 的 0.5 s 动画） |
| 30 s | **条件反射事件** `evt_fenn_codeword`：费恩说暗语（"雷恩，请回到座位"）。雷恩（不管躲在哪）自己走出来朝 `chair_backroom_seat`（关卡 (12,8)）走，**3 s**（`wren_walk_s`）到达。**菲利克斯**在 3 s 内到她身边按一次 `interact`（"握住手"，**一次性 QTE**）即可让她停下，回到原来的躲藏点；失败（没人握住）也通过，雷恩坐下，**只是对白不同**（`flag_wren_pulled_to_seat`），不加暴露 |
| 40 s | 搜查结束，费恩走进后屋中间，触发 `check_fenn`（§5.2） |

- 出面的人：`check_fenn` 的出面角色玩家选（§5.2），**选中谁谁走出躲藏点**，其余保持原状。
- **站着没躲的人什么时候算暴露**（2026-12-17 Q-8 落地，程序会话代改）：躲藏窗口（18 s）结束时只**记下**谁还站在外面（两个以上会提示"只能留一个应付他"）；搜查结束、玩家在 `check_fenn` 面板里**选完出面的人**才结算——窗口结束时站着的人里，除了出面的那个，每人暴露一次（已经被扫视发现的不重复算）。所以选一个躲着的人出面，站着的人全部算暴露。面板上每个候选的成功率按"他出面时的暴露数"算；选中的人记在 `ch2_fenn_face`，掷完后播他的应付台词，没过时费恩按出面的人换回话。
- 握住成功设 `flag_ch2_wren_held_by_char_felix`（菲利克斯是大纲弧线节点 6）。QTE 的 3 s 内，若菲利克斯不在场（被选去出面、离得太远），直接按"失败"处理。
- 全员站着不躲：暴露 = 花名册其他人数，`check_fenn` 惩罚封顶 −3（§5.2），仍可过。**不卡关、不放回**。
- 头痛：本段开场 `set_strain 82`（§7）。雷恩 ≥ 80 时 `check_fenn` 再 −2；她可在躲藏点里喝汽水降到 80 以下（现实层无声音；段首保底 ≥ 1 瓶）——本段唯一的资源决策。
- **搜查期间头痛不回落**（2026-12-19 用户裁决 Q-12，程序会话代改）：从搜查开始（躲藏窗口第 0 s）到 `check_fenn` 掷骰结算，雷恩的头痛**不自然回落、休息也不降**（"耳鸣一直没停"）；喝汽水照常 −30，其他加压来源照常涨。掷完骰恢复正常回落。以前现实层每秒回落 1.5，开场 82 约 5 s 就掉到 80 以下，上面这条 −2 和"躲着喝汽水"在连续玩时基本碰不到（12-18 走查）。
- 成功 / 失败后果见 §5.2，**失败不 game over**。

#### 4.3.3 A 线（不做潜行）

警长走进来，把费恩请到前厅（脚本）。机制只有：一句暗语，雷恩站起来，菲利克斯握住她的手（`evt_fenn_codeword_light`：脚本演出，不需要按键）；费恩看到西奥的手指（`flag_fenn_saw_fingers` 由脚本设）。**没有 `check_fenn`**。

#### 4.3.4 数据

`tuning.fenn_search`（§9.1）；扫视路径与躲藏点由关卡会话放，ID 以关卡 §5.3 为准。

### 4.4 底片曝光谜题（第 8 段，`map_photo_darkroom`）

**复用第一章的光规则**（`systems.md §8.3`：白光毁底片）：这次是**故意用白光毁掉一卷底片**。全程现实层，没有危险；场地是第 4 张新图 `map_photo_darkroom`（12×8，所有物件 8 格内，不用跑图）。对象 ID 以关卡 §4 为准：

| 步骤 | 对象 / 条件 | 效果 |
|---|---|---|
| ① 看见 | `peek_ghost_follower`（追踪叠影，类型 `peek_ghost`，`follow: char_theo`，现实层，**只在雷恩窥视时画出来**）。雷恩距西奥 ≤ 6 格窥视累计 ≥ 2 s | 设 `flag_ch2_follower_seen`，完成 `obj_ch2_see_follower`（K 级），解锁哈维对白；这次窥视照常 +6/s。`map_photo_darkroom` 是 `dark_unplayable`，窥视时画的是现实图 + 暗面滤镜（§9.3） |
| ② 拿底片 | 哈维对白 `give_item item_negative_registered`（key，"最后一格的底片"；关卡暂名 `item_final_roll`，以本文为准）。没有第一章存档也能拿 | |
| ③ 装底片 | 对 `inspect_photo_enlarger`（`device`，K 级）"使用" `item_negative_registered` → `loaded: true`（不消耗） | |
| ④ 修灯座 | `inspect_photo_enlarger` 初始 `lamp_dead`。琼按住 `interact` 3 s（标记减半）→ `lamp_weak`，设 `flag_ch2_enlarger_fixed` | |
| ⑤ 烧到最亮 | **条件**：`lamp_weak` 且 `loaded`。雷恩干扰：大型 +35（标记 −10），**确认对白（带"等一下"）→ 读条 2 s（§1.1）→ 生效**。`overbright` 6 s，`dose` 每秒 +1，≥ 4 视为完成 | 成功：`flag_negative_burned`，底片消耗，整卷变白，追踪叠影散开，`flag_afterimage_follower_gone`；放大机变 `lamp_burnt`（终态） |
| ⑥ 铁盒 | `inspect_photo_cabinet`（K，第 8 段，哈维"我没打开过"），⑤ 完成后才可开 | `give_item item_daniel_plates`，设 `flag_has_daniel_plates` |
| 汽水 | 段首头痛 70（§7）。+35 = 105 → 一次透支；喝一瓶（−30）= 40，+35 = 75；暗房小冰箱 `pickup_photo_soda_fridge` 就在 8 格内 | **不喝也能过**：效果已生效，蹲下 4 s 后继续，代价是 `var_ch2_wren_collapses += 1` 和哈维的一句不同台词 |

- **错误顺序不惩罚**：⑤ 在 ③④ 之前不满足条件 → 目标不画圈，气泡"（放大机里还没有底片 / 灯座是坏的）"，不耗头痛。
- 西奥手指的灰不变（`flag_theo_gray_fingers` 保持，由剧情读）。
- 三级提示挂 `obj_ch2_burn_negative`（§9.5）。

### 4.5 缩微胶片阅读器（G 级小互动，第 6 段，`map_library`）

做成 `Modal`（`MicrofilmModal`，沿用 `systems.md §14.1` 通用约定：打开暂停，关闭回原位，不给数值奖励）。物件 `inspect_library_microfilm`，`present: "play:microfilm"`。

| 项目 | 规则 |
|---|---|
| 进入 | 第一次先弹特写（"阅读器 + 一卷标着 1982 的胶片"），关掉后进玩法 |
| 画面 | 屏幕中央 4:3 取景窗显示当前帧，下方一个旋钮 + 帧计数 `07/12` |
| 操作 | `←/→`（或 `A/D`）转一格；按住连转（每 0.25 s 一格）；`interact` 阅读当前帧；`cancel` 离开。触屏：左右拖旋钮，点取景窗 = 阅读，点区域 ≥ 48 px |
| 内容 | 一卷 `reel_1982`，**12 帧**：10 帧是填充（虚构广告、天气、校运会等，每帧一行字），**2 帧是目标**：`f04`（十月，"北岭观测站发生设备事故，七名职员调往外州，一名摄影师车祸身亡"）→ `give_clue clue_microfilm_seven_staff`；`f09`（"周三例行试验"的通告）→ `give_clue clue_microfilm_wednesday_tests` |
| 提示 | 旋钮每次经过目标帧，帧计数旁亮一个小点（"这一帧有内容"）；空转 20 s 无进展，琼耳语"十月，1982。"（沿用 §9.2 说话人规则） |
| 声音 | 转格胶片声（音效会话补 `ui_microfilm_step`、`ui_microfilm_read`） |
| 目标指引 | 阅读器是附属目标 `obj_ch2_read_microfilm` 的对象，**必须是 `key`**（`systems.md §13.1`）；两条线索都拿到后降为 `play`（`tier_if`） |
| 单测 | 12 帧里恰好 2 个 `clue`；两个目标帧读完才完成目标；重复阅读不重复给线索 |

### 4.6 红光点：`gate_main_street_soda` 与 `gate_river_signal`

#### 4.6.1 `gate_main_street_soda`：`unstable` → `open`（第 3 段）

**三步机关，前两步顺序不限，干扰必须放最后**（采纳关卡 #17，弱约束）：

| 步 | 对象（建议 ID） | 能力 | 规则 |
|---|---|---|---|
| A | `door_pry_soda_box`（`door_pry`，`variant: bars`，后巷配电箱，焊了铁条） | 玛琳撬 2 s | 撬开设 `flag_soda_box_open` |
| B | `device_soda_transformer`（`device`，`burnt`，**与 A 互不依赖**，不设 `requires_flag`） | 琼修理 3 s（西奥标记 1.5 s） | **消耗 1 个 `item_transformer`**（`repair_requires_item`，修好才扣）；没有道具：琼说"缺变压器"，不计时。修好设 `flag_soda_transformer_fitted` |
| C | `device_soda_neon`（`device`，`neon_sign`，`half_dead`，`mark_bonus: true`） | 雷恩干扰，大型 +35，标记 −10 → 25；确认对白（带"等一下"）→ 读条 2 s | **`emp.requires_flag` 需要 A 和 B 都完成**（`flag_soda_box_open` 且 `flag_soda_transformer_fitted`，数据写成 `requires_flags_all`）；不满足时目标不画圈，气泡"没有电，点不亮" |

- 成功：`state: lit`，**同时把 `gate_main_street_soda` 设为 `open`**，设 `flag_soda_sign_fixed`、`flag_ch2_gate_soda_open`。标记 30 s 内有效，过期要重标。
- `item_transformer` 来源（数据一致，来源不同）：A 线 = 五金店玛琳的存货（`flag_marlene_joined` 时 `give_item`，成败检定都给）；B 线 = 琼父亲的修理铺（`flag_ch2_bridge_lead` 那段对白 `give_item`）。**保底**：进入 `obj_ch2_fix_sign` 时 `ensure_item item_transformer ≥ 1`。任何一步卡住，琼的提示按目标 3 级走。
- 修好后红光点两层都稳定；`echo_main_street_soda` / `photo_spot_soda_sign` 保持原样（不再需要，不报错）。
- 分队面板规则（§3.2）从此生效；第一次真正用它是第 4 段。

#### 4.6.2 `gate_river_signal`（河湾桥头信号灯，第 5 段）

**数据状态**三个：`broken → open → spent`。**美术图**三种：`broken` / `flicker` / `lit`，对应关系（采纳美术推荐）：

| 数据状态 | 现实层用图 | 暗面层用图 | 说明 |
|---|---|---|---|
| `broken`（初始） | `broken` | `broken`（一团不动的暗红雾，无安全区） | 不能穿，不算可用红光点 |
| 读条 / 点亮瞬间（**不是数据状态**，只是显示过渡，从读条开始到穿越转场结束） | `lit` | `flicker`（暗面独有，红雾忽明忽暗）| 对应雷恩的 2 s 读条和之后的自动穿越；暗面里 `flicker` 期间**不**产生引诱脉冲（避免和追逐叠加，演出用） |
| `open` | `lit`（稳定红光） | `lit`（雾变亮，半径 24 px 安全区） | 点亮后。穿越规则同 §1.1 |
| `spent` | `broken`（**复用 `broken` 的图**） | `broken`（复用） | 全队过完 3 s 后自动进入；状态机等同 `closed`：不可用、不允许窥视起点。第二章不再使用 |

- `flicker` 图只在暗面一侧使用，现实层没有这个状态；程序按 `state + transition` 选图：`state == open` → `lit`；`transition == powering`（暗面）→ `flicker`；其余 → `broken`。
- 点亮条件：`emp.requires_flag: flag_ch2_bridge_chase`（追逐开始时由脚本设；之前雷恩对它施放无效，气泡"（电不够）"）；`emp.consent: dlg_ch2_wren_consent_signal`，`consent_decline: false`；`emp.channel_s: 2.0`；`emp.ignore_lock: true`；`emp.collapse_mode: kneel_after_cross`。
- 点亮后触发**自动穿越**：全队过红光点（1.5 s 转场，不判定抓捕），到现实层桥头；若此时雷恩头痛 ≥ 100，她**跪下** 4 s（可切走），随后头痛设 70、`ability_lock` 10 s（从转场结束起算）；未透支（应答路线）则只是喘气，不跪。设 `flag_ch2_bridge_revealed`、`flag_gate_river_signal_open`。这一次**没有 96 px 声波**（现实层）。

#### 4.6.3 5.4 追逐脚本（以关卡 §2.7 为准，3 个节点）

| 节点 | 内容 | 机制 |
|---|---|---|
| 起点 | 透支结束（或应答）后 `cp_bridge_chase`；叠影 A、`afterimage_river_c` 等 `SCRIPTED_CHASE`（速度 72，目标 = 当前角色）；`force_active: char_marlene`；雷恩变跟随 | 玛琳拽着雷恩跑 |
| E1（桥面中段） | 最近一只叠影逼近 | 玛琳 R 推开（提示"R 推开"；僵直 2 s 后**继续追**）。冷却 20 s |
| E2（桥头西岸） | B 线挡在桥头 | 对讲机 `叫 菲利克斯：打 桥头西岸信号杆上的铃`：他在现实西岸 `spawn_river_felix_real`，打 `noise_river_rail_bell`（挂在桥头西岸北侧信号杆上，坐标以关卡 ch2_levels.md §2.7 为准；`shared`，暗面同位置 80 px，把 B 引到铃附近；V 菜单这一段放行，`radio_lock` 只在合唱期间） |
| 终点 (12,10) | 到 `trg_bridge_signal_zone`：`force_active: char_wren`；瞄准信号灯 → 确认对白（单选"……可以。"）→ **读条 2 s**（追兵逼近，**脚本推开**一次，不吃玛琳冷却）→ 点亮 → 自动穿越 | |
| 失败 | 被抓回 `cp_bridge_chase`；第 2 次失败起追逐速度降到 64（沿用 §4.7）；头痛回到快照 | |

---

## 5. d20 检定

沿用 `systems.md §5`、`data_schema.md §7`。新增 2 个检定，并给 `checks` 加两个**数据驱动**字段（§9.3）：`bonus_vars`（按变量值给加值）和 `penalties`（按条件给固定减值，**不占 +5 的加值上限**，同 §5.4"雷恩头痛 ≥ 80 −2"的处理）。

### 5.1 `check_marlene`（第 3 段，口才 DC 13）

| 项目 | 内容 |
|---|---|
| 内容 | 说服玛琳借撬棍和变压器零件 |
| 属性 / DC | `stat_speech` 13（普通偏难，基础成功率：菲利克斯 +2 修正约 50%） |
| 出面 | 玩家选（不锁定）。常见：菲利克斯（口才 4，+2）、西奥 / 雷恩（口才 3，+1） |
| 加值（上限 +5 的部分） | `bonus_flags`：`flag_met_marlene` +1（见过）、`flag_ch2_sheriff_met` +1（A 线：警长背书，"筹码"）；`bonus_items`：`clue_red_bulbs` +2（出示，她会顺口补"周三一整箱"）；`mark_target: npc_marlene`（西奥标记 + 队友出面）+2 |
| 成功 | 她松口：撬棍和变压器当场交出（`give_item item_transformer`），再多给 `item_battery ×2`（五金店存货）；`flag_check_marlene_pass` |
| 失败 | **仍然推进**：她拒绝，哈维的照片推她一把，"……就这一次"，撬棍和变压器照给；只少那 `item_battery ×2`，`flag_marlene_reluctant`（只影响台词）。主线不卡 |
| 重试 | `none` |
| 结果变量 | `check_marlene_result` |
| 示例 | 菲利克斯出面、带 `clue_red_bulbs`、西奥标记、见过她、A 线：修正 +2，加值 1+1+2+2=6 → 封顶 5，合计 +7，需要掷 6 以上，**75%** |

### 5.2 `check_fenn`（第 7 段 B 线，机灵 DC 14）

| 项目 | 内容 |
|---|---|
| 内容 | 费恩搜完后屋，出面的人替躲着的人打掩护 |
| 属性 / DC | `stat_wits` 14（困难偏上，基础成功率：琼 +3 修正约 50%） |
| 出面 | 玩家选，**选中谁谁就走出躲藏点**；候选是花名册里所有人（雷恩头痛 ≥ 80 时被选也行，只是难） |
| 加值 | `bonus_flags`：`flag_ch2_gus_blocks_door` +1（古斯挡在门口，共同开场自动设）；`mark_target: npc_dr_fenn`，西奥标记 + 队友出面 +2；`bonus_vars`：`var_ch2_fenn_exposed`：`0 → +2`、`1 → −1`、`2 → −2`、`≥3 → −3`（暴露计数，§4.3.2） |
| 固定减值（不占 +5） | `penalties`：`strain_wren_ge: 80 → −2`（见下） |
| 成功 | 费恩什么也没看出来，留下名片。`flag_check_fenn_pass` |
| 失败 | **不 game over**：费恩多看了一眼西奥的手，设 `flag_fenn_saw_fingers`。其余同成功。`flag_check_fenn_fail` |
| 重试 | `none` |
| 结果变量 | `check_fenn_result` |
| 示例 | 琼出面、西奥标记费恩、古斯挡门、0 暴露：修正 +3，加值 1+2+2=5，合计 +8，需要掷 6 以上，**75%**；暴露 2 人、没标记：加值 1−2=−1，合计 +2，需要 12，**45%**；再加雷恩 ≥ 80：−2，需要 14，**35%** |

**雷恩头痛 ≥ 80 的 −2 在 `check_fenn` 里怎么算**（大纲写"雷恩头痛 ≥ 80 时 −2"，没说谁出面）：本文按**场景惩罚**——只要雷恩在花名册、在场（现实层同一地图）且头痛 ≥ 80，**不管谁出面**都 −2（她的耳鸣和仪器的"跳"会暴露全队）。她自己出面时不重复扣（`systems.md §2.4` 的"对话类 d20 −2"与此条合并为一次）。如果采用"只有她自己出面才扣"，这条会因为没人会选她出面而形同虚设，见 §10 #4。

**数据驱动字段**（`checks.json` / 对白内联 `check` 都支持，可选）：

```json
"bonus_vars":  { "var_ch2_fenn_exposed": { "0": 2, "1": -1, "2": -2, "3+": -3 } },
"penalties":   [ { "when": "strain_wren_ge", "value": 80, "delta": -2, "scope": "scene" } ]
```

---

## 6. 第一章选项的分支：机制层要的 flag 和数据结构

### 6.1 总原则

- 路线由 `flag_ch1_trust_adults`（A）/ `flag_ch1_keep_secret`（B）决定。**第二章启动时 `ch2_init` 保证两者恰有一个为真**：都没有（没有第一章存档）→ 设 A；都有（脏档）→ 保留 A，清 B；只有 B → 保持 B。
- 因为恰有一个为真，**关卡和数据只需要写正向 `requires_flag`**，不需要"不满足某 flag"这种条件（`requires_flag` 仍是单 flag 字符串，不新增 `requires_not_flag`）。
- 路线只做 2 处场景级分支（第 2 段、第 7 段）+ 台词和道具来源，和 GDD #68 一致。第 7 段之后两条线汇合。
- **不做倒计时系统**：A 线的"周二早上八点"只是 `flag_ch2_tuesday_clock`（对白和目标文字用），没有时钟、没有超时失败；警长的掩护时间存变量 `var_ch2_cover_minutes`（A = 90、B = 30，交给第三章读）。

### 6.2 路线门控表（给关卡 / 程序）

| 内容 | A（`flag_ch1_trust_adults`） | B（`flag_ch1_keep_secret`） | 共同 |
|---|---|---|---|
| 第 2 段场景 | `map_police_station`（出口 `exit` `requires_flag: flag_ch1_trust_adults`），警长、露丝、卷宗副本 | 主街触发区 `trg_street_sheriff_stop`（`requires_flag: flag_ch1_keep_secret`）：被警长拦下；电话亭"打给父亲" | `map_main_street` 本体 |
| 设置的 flag | `flag_ch2_sheriff_met`、`flag_ch2_tuesday_clock` | `flag_ch2_sheriff_cold` | `flag_ch2_bridge_lead` |
| `item_daniel_badge` | 对白 `give_item`（露丝在警局） | `pickup_daniel_badge_garage`（`requires_flag: flag_ch1_keep_secret`）：`map_gray_house` 车库，复用 §4.8 人类看守，加一名 `npc_neighbor_watcher`（`watcher: true`，被发现放回街口，可无限重试）。**菲利克斯**拾取更自然，但不强制（`requires_char` 可选） | |
| `clue_1982_accident` | 卷宗（对白 `give_clue`） | 电话亭打给父亲（对白 `give_clue`；电话亭 `tier_if` 在 `obj_ch2_call_dad` 激活时升 `key`） | |
| `item_transformer` | 玛琳（§5.1，`flag_marlene_joined`） | 琼父亲（`flag_ch2_bridge_lead`） | 保底 `ensure_item` |
| `check_marlene` | 多 1 个加值（`flag_ch2_sheriff_met` +1） | — | 检定本身相同 |
| 第 7 段 | `trg_ch2_seg7_a`：警长上门；脚本演出，无潜行、无 `check_fenn` | `trg_ch2_seg7_b`：现实潜行 + `check_fenn`；警长事后塞卷宗（B 的 `clue_1982_accident` 保底在此再 `ensure_clue`） | 费恩名片 `clue_fenn_card`、`flag_theo_shows_fingers` |
| 警长掩护 | `var_ch2_cover_minutes = 90` | `= 30` | |
| 尾声 | 窗外警车（`requires_flag` 门控的布景） | 门缝字条（门控的 `inspect`） | 空椅子 |

### 6.3 台词级继承（程序只负责把 flag 暴露给对白）

`flag_sheriff_check_pass` / `_fail`、`flag_theo_guilt_hint`、`flag_met_marlene`、`flag_lydia_badge_shown`、`flag_met_pike`、`flag_breaker_repaired`、`flag_contact_sheet_developed` 都**不改机制**。对白用 `requires_flag` / 变体读取，未设就走默认文本。

### 6.4 没有第一章存档时的默认值（`ch2_init`，幂等，只补缺）

触发：开始菜单"第二章（无存档）"或调试入口；也在加载第一章结束存档、`flag_ch2_start` 之前执行一次。

| 类别 | 默认补齐 |
|---|---|
| flag | `flag_ch1_trust_adults`；`flag_ch1_complete`；`flag_has_camera`；`flag_clueboard_unlocked`；`flag_met_wren`；`flag_found_ezra` |
| 道具 | `item_dad_camera`、`item_gm_notebook`、`item_walkie_talkie`、`item_clipboard`、`item_spell_cards`、`item_battery ×2`、`item_pebble ×15` |
| 线索 | `clue_ezra_warning`（主线必需）。**可选线索不补**（和跳过可选内容的第一章玩家一致）：`clue_red_bulbs`、`clue_lydia_warning`、`clue_keycard_exists` |
| 解锁地图 | `map_main_street`、`map_gray_house`、`map_school`、`map_forest_edge`、`map_backroom`、`map_hardware_store`、`map_photo_shop`、`map_photo_darkroom` |
| 变量 | `var_ch2_route` 不存，路线只看 flag |

**可选线索的保底**（关键！第 6 段的主线推论依赖两张第一章**可选**线索，缺了会卡）：

| 线索 | 保底 | 位置 |
|---|---|---|
| `clue_red_bulbs` | `ensure_clue`：缺则在 `flag_marlene_joined` 时由玛琳补（变体文本："周三，一整箱。上周是两箱。"，不依赖出示） | 第 3 段 |
| `clue_lydia_warning` | `ensure_clue`：缺则在读完 `f09` 或进入 `obj_ch2_read_microfilm` 时补一张同 ID 卡，变体文本"琼回忆：莉迪亚在松林警告过水塔。" | 第 6 段 |

这样 `deduce_wednesday_full_develop` 的 4 个输入在任何路径下都拿得到。见 §10 #5。

---

## 7. 脚本头痛基线（因为不做"离屏恢复"）

自然恢复只在雷恩在队且游戏运行时计算（§1.2），所以每个段落的**起始头痛由剧本设**（新 effect `set_strain`，`mode: set | add | at_least | at_most`，§9.4），保证叙事强度可控：

| 位置 | 起始 / 设定 | 目的 |
|---|---|---|
| 序章 | 0；门禁处 `strain_override: 55`（教学：让雪花和耳鸣可见，无 HUD） | 教学"干扰会头痛" |
| 第 1 段 | 0；做出验电器后显示 HUD，教学 R 小型 +20、窥视 +6/s、休息 | 可玩教学 |
| 第 2 段 | 雷恩 `member.map = map_photo_darkroom`、`switchable: false`（§3.3） | 不要求跨图切换 |
| 第 3 段 | 0 | 大型 +35 一次 |
| 第 4 段 | 0；窥视教学 | 能看到指针涨 |
| 第 5 段 | **20**（段首） | 合唱加压后接近 100 |
| 第 7 段 B | **82**（`set`） | 让 `check_fenn` 的 −2 有意义；剧情需要一句理由（"一夜没睡好，耳鸣一直没停"）|
| 第 7 段 A | 40 | 无检查，随意 |
| 第 8 段 | **70** | +35 会透支，汽水决策 |
| 第 9 段、尾声 | 0 | |

---

## 8. 新增 ID 汇总（给程序注册 `flags.json` / `items.json` 等）

**新增 flag**（在大纲 §9.1 之外）：`flag_ch2_electroscope_built`、`flag_ch2_dark_shove_done`、`flag_ch2_bridge_chase`、`flag_ch2_follower_seen`、`flag_negative_burned`、`flag_check_marlene_pass`、`flag_marlene_reluctant`、`flag_check_fenn_pass`、`flag_check_fenn_fail`、`flag_ch2_gus_blocks_door`、`flag_ch2_bridge_responded`、`flag_soda_box_open`、`flag_soda_transformer_fitted`、`flag_ch2_tuesday_clock`、`flag_ch2_wren_held_by_<char_id>`（每人一个）
**新增变量**：`var_ch2_wren_collapses`、`var_ch2_consent_declined`、`var_bridge_responses`、`var_ch2_fenn_exposed`、`var_ch2_cover_minutes`
**新增道具**：`item_negative_registered`（key）、`item_daniel_plates`（key，线索卡 `clue_daniel_plates_sketch` 可选）
**新增线索（建议 ID，待剧情确认，见 §10 #8）**：`clue_microfilm_seven_staff`、`clue_microfilm_wednesday_tests`、`clue_halloween_calendar`
**新增目标**：`obj_ch2_fix_sign`、`obj_ch2_read_microfilm`、`obj_ch2_see_follower`、`obj_ch2_burn_negative`、`obj_ch2_call_dad`（B 线）
**新增对象类型**：`rest_spot`（关卡里叫 `rest`）、`call_zone`、`peek_ghost`、`door_pry`（补 `variant`、`pry_s`、`noise_radius`）；**新增地图**：`map_photo_darkroom`（第 4 张新图）；**新增属性**：`dark_unplayable`、`skip_if_flag`、`channel_s`
**新增检查点**：`cp_bridge_gap`、`cp_bridge_chase`；进图 ID 按 slice_flow §4 约定（`cp_river_bridge` 等由关卡定）
**新增 UI**：`hud_electroscope`、分队面板、`MicrofilmModal`、合唱警示图标 `ui_no_reply_icon`
**新增输入**：`switch_4`、`switch_5`、`quick_item`

---

## 9. 实现清单（给程序）

### 9.1 `tuning.json` 新增 / 修改

```json
"party": { "max_size": 5, "roster_max": 5, "layer_cap": { "real": 5, "dark": 4 },
           "switch_cooldown": 1.0, "cross_layer_switch_radius_tiles": 8 },
"strain": { "chorus_per_sec": 2.5, "rest_red_light_mul": 1.5, "quick_drink_time": 1.0, "rest_start_hold": 0.5,
            "preview": true, "hud_show_threshold_when_follow": 30 },
"emp": { "consent_memory_s": 60, "aim_cycle": true, "channel_s_large": 2.0, "channel_s_small": 0 },
"crowbar_extra": { "shove_knockback_px": 24, "shove_noise": 32, "shove_range_px": 20, "pry_mark_mul": 1.0 },
"call": { "intro_s": 5.0, "first_call_at": 5.0, "interval": 6.0, "chorus_end_at": 30.0,
          "wren_event_at": 23.0, "response_strain": 40, "response_focus_s": 1.0 },
"booth_dark": { "ring_seconds": 20, "ring_noise": 64, "ring_interval": 2.0, "max_rings": 3, "trigger_radius_tiles": 8 },
"fenn_search": { "hide_window_s": 18, "scan_dwell": 3, "scan_count": 4, "scan_transit_s": 2,
                 "codeword_at_s": 30, "wren_walk_s": 3, "end_at_s": 40, "exposed_penalty_cap": 3 },
"enlarger": { "overbright_s": 6.0, "dose_needed_s": 4.0 },
"microfilm": { "frames": 12, "repeat_step_s": 0.25, "idle_hint_s": 20 }
```

### 9.2 `characters.json` / `abilities.json` / `items.json`

- `char_wren`：`playable` 改为**条件字段** `playable_from`（`{"chapter":2,"scene":"prologue"}`），或沿用 `playable: true`（第二章起存档）；`ability: ability_emp`；`resources: ["strain"]`；`body: child`；`has_flashlight: true`；新增 `switchable`（默认 true，第 2 段设 false）、`map`（运行时，默认 = 当前图）。
- **新增 `char_marlene`**（`src/data/characters.json` 目前没有）：`name: 玛琳`、`playable: false → true @ flag_marlene_joined`、`body: adult`、`stats`: nerve 5 / speech 1 / wits 2 / agility 4、`ability: ability_crowbar`、`can_repair: false`、`has_flashlight: true`。
- `abilities.json`：`ability_emp` 加 `aim_cycle`、`consent_memory_s`、`ignore_lock` 的默认值 false；`ability_crowbar` 补 `shove_knockback_px`、`shove_noise`、`shove_range_px`、`pry_mark_mul`（§9.1 的 `crowbar_extra` 并入这里即可）。
- `items.json`：`item_soda` 补 `quick_key: quick_item`、`needs_layer_match: true`；新增 `item_transformer`（consumable，`stack_max 1`，不占电池格）、`item_crowbar_marlene`（`hidden_in_ui: true`、`grants_ability`）、`item_negative_registered`、`item_daniel_plates`、`item_daniel_badge`（key，A/B 来源不同）、`item_daniel_badge_active`（key，第 9 段激活后替换）、`item_wren_camera_roll`（key，三格胶卷，与第 1 段获得）。

### 9.3 新数据格式

**对象 `emp` 属性**（Tiled 自定义属性，JSON 字符串，和 `on_interact` 一样存字符串）：

```json
{ "class": "large", "effect": "power_on", "to_state": "lit",
  "requires_flag": "flag_soda_transformer_fitted", "requires_state": null,
  "consent": "dlg_ch2_wren_consent_soda", "consent_decline": true,
  "ignore_lock": false, "strain_override": null, "collapse_mode": null,
  "invalid_bark": "没有电，点不亮" }
```

**对白 `consent` 节点**（剧情按此格式写，机制只要求这几个字段）：

```json
{ "id": "dlg_ch2_wren_consent_soda",
  "nodes": [ { "speaker": "asker", "by_speaker": { "char_theo": "…可以吗？", "char_june": "…", "char_felix": "…", "char_marlene": "…" },
               "choices": [ { "text": "……可以。", "action": "cast" }, { "text": "等一下。", "action": "cancel" } ],
               "warn_line": { "char_theo": "…" } } ] }
```

**`call_zone` 对象**：

```json
{ "type": "call_zone", "id": "trg_river_no_reply_zone", "layer": "dark", "enabled_flag": "flag_river_chorus_started",
  "calls": [ { "at": 5.0, "name": "char_theo" }, { "at": 11.0, "name": "char_june" },
             { "at": 17.0, "name": "char_marlene" }, { "at": 23.0, "name": "char_wren", "scripted": "evt_wren_near_answer" } ],
  "chorus_end_at": 30.0, "radio_lock": true, "response_strain": 40,
  "counts_as_response": ["dialogue", "interact", "radio_reply", "radio_command"],
  "on_finish": "[{\"type\":\"set_strain\",\"char\":\"char_wren\",\"value\":100,\"mode\":\"set\"},{\"type\":\"set_flag\",\"flag\":\"flag_ch2_bridge_chase\"},{\"type\":\"scripted_chase\",\"monsters\":[\"afterimage_river_a\",\"afterimage_river_c\"],\"checkpoint\":\"cp_bridge_chase\"}]",
  "on_response": "[{\"type\":\"set_strain\",\"char\":\"char_wren\",\"value\":40,\"mode\":\"add\"},{\"type\":\"set_flag\",\"flag\":\"flag_ch2_bridge_responded\"},{\"type\":\"set_flag\",\"flag\":\"flag_ch2_bridge_chase\"},{\"type\":\"scripted_chase\",\"monsters\":[\"afterimage_river_a\",\"afterimage_river_c\"],\"checkpoint\":\"cp_bridge_chase\"}]" }
```

**`phone_incoming.json`（扩充）**：

```json
"incoming_dark_booth": {
  "object": "inspect_main_street_phone_booth", "layer": "dark",
  "when_flag": "flag_ch2_dark_shove_done", "trigger_radius_tiles": 8,
  "dialogue": "dlg_ch2_booth_call", "max_rings": 3, "ring_seconds": 20,
  "ring_noise": 64, "ring_interval": 2.0, "once": true,
  "set_flags": ["flag_ch2_booth_call"], "give": ["clue_dark_booth_call"]
}
```

**`checks.json`**：`check_marlene` / `check_fenn` 的完整条目见 §5，新增字段 `bonus_vars`、`penalties`。

**`microfilm.json`**：

```json
{ "reel_1982": { "frames": [
  { "id": "f01", "image": "cu_mf_f01", "text": "一行填充文字", "clue": null },
  { "id": "f04", "image": "cu_mf_f04", "text": "…", "clue": "clue_microfilm_seven_staff" },
  { "id": "f09", "image": "cu_mf_f09", "text": "…", "clue": "clue_microfilm_wednesday_tests" } ] } }
```
（共 12 帧，其余 `clue: null`。图里**不放可读文字**，美术约定同其他特写；文字由程序叠上。）

**其他对象字段**：`door_pry`（`variant`、`pry_s`、`noise_radius`、`sync`、`open`、`on_pry`）、`emp.channel_s`、`emp.requires_flags_all`（数组，全部满足）、**任何对象**支持 `requires_flag`（满足才出现 / 可交互）和 `skip_if_flag`（满足就隐藏 / 跳过，两个方向对称，采纳关卡 #11；序章状态覆盖、货车、NPC 站位用）、**地图属性 `dark_unplayable`**（警局 `map_police_station`、图书馆 `map_library`、暗房 `map_photo_darkroom` 为 true：数据层保留暗面克隆，**没有红光点、没有叠影、玩家不能进入暗面**；暗面背景 = 现实图 + 程序暗面滤镜；雷恩窥视这些图时显示滤镜后的现实图，用于第 8 段看追踪叠影）、`device`（`repair_requires_item`、`neon_sign`、`enlarger` 的 `state` 机：`lamp_dead → lamp_weak → lamp_burnt`、`loaded`、`dose`）、`rest_spot`（`rate_mul`）、`peek_ghost`（`follow`、`visible_to: "wren_peek"`）、`noise_target` / `lamp_faulty` / `switch_target`（`radio_ok`、`radio_label`）、地图属性 `support_spawn`、触发区 `peek_blocked`。

### 9.4 新 effect（`data_schema §12` 的补充）

```json
{ "type": "set_strain", "char": "char_wren", "value": 82, "mode": "set" },
{ "type": "ensure_item", "item": "item_soda", "count": 1 },
{ "type": "ensure_clue", "clue": "clue_red_bulbs", "variant": "flag_ch2_default" },
{ "type": "force_active", "char": "char_marlene" },
{ "type": "force_roster", "dark": ["char_theo","char_wren","char_marlene","char_june"], "stay": ["char_felix"] },
{ "type": "ch2_init" },
{ "type": "relocate_member", "char": "char_felix", "map": "map_river_bridge", "spawn": "support_spawn" }
```

`ensure_*` 幂等（已有就不动）；`relocate_member` 只用于脚本，不在玩家面前换图时用（§3.3 默认规则够用）。

### 9.5 目标与提示（`objectives.json` 新增，每个 3 级提示）

`obj_ch2_fix_sign`（撬 → 修 → 点亮）、`obj_ch2_read_microfilm`、`obj_ch2_see_follower`、`obj_ch2_burn_negative`（装底片、修灯座、点亮）、`obj_ch2_call_dad`（B 线）。提示文本剧情写；机制只要求"目标对象必须是 `key`"。

### 9.6 要改的现有文件（本文件之外，已同步在三份文档里补了"第二章起"）

- `systems.md`：§0.1 加玛琳体型；§1.1 红光点表加两行；§1.7 / §0 的换图与收回规则加第二章补充；§2.3 / §2.4 指向本文；§4.7 回滚表加 `strain`；§9.3 加技能指令；§12.4 记录。
- `controls.md`：`switch_4/5`、`quick_item`、雷恩窥视无距离限制、可休息提示。
- `data_schema.md`：新增 §15（本节第二章全部字段）。

### 9.7 单元测试点（必须有）

1. **头痛增量**：小型 +20、大型 +35；标记后 10 / 25；标记过期不减免；`strain_override` 覆盖。
2. **阈值**：49→50 进入轻度，79→80 进入重度，移速 48；≥ 80 d20 −2。
3. **透支**：`strain + cost > 100` 时效果先生效再蹲下；4 s 不能操作但可切走；暗面 96 px 声波；设 70；`ability_lock` 10 s 内干扰和窥视都拒绝；`ignore_lock: true` 的目标除外。
4. **窥视**：雷恩任意位置可开始；+6/s；6 s 上限 / 3 s 冷却；加到 100 立即结束并透支；其他角色仍需 ≤ 4 格红光点。
5. **恢复**：最后一次加压 3 s 后才恢复；现实 −1.5 / 暗面 −0.5；雷恩不在花名册或游戏暂停时不恢复。
6. **休息**：只在 `rest_spot` 和暗面安全区触发；附近有其他对象时 `interact` 先给对象；红灯 ×1.5；头痛 0 自动结束。
7. **汽水**：−30 下限 0；不同层拒绝；头痛 0 不消耗；透支蹲下时拒绝；上限 3；冰柜补满。
8. **确认对白**：`consent` 存在 + `flag_ch2_wren_terms` + 同层有人 → 弹对白；选"等一下"不耗头痛不进冷却；单选版无"等一下"；60 s 记忆不重复；`flag_ch2_wren_terms` 未设 / 雷恩独自一人 → 跳过。
9. **干扰目标**：范围外 / 条件不满足的物件不画圈；范围内没有有效目标时 R 不进冷却；"对讲机"伪目标只在没有别的目标时默认；`emp.requires_flag` 门控。
10. **撬**：只有玛琳能撬；2 s；进度松手清零；暗面 64 px 在完成瞬间；`door_pry` 撬开后两层同步。
11. **推开**：只对 `CHASE` / `SCRIPTED_CHASE`；普通进 `RETREAT`，剧本追逐僵直后继续追；20 s 冷却；无目标不进冷却；`shovable: false` 无效；非当前角色不触发。
12. **队伍上限**：暗面 4 人；穿红光点时超员弹分队面板；`force_roster` 锁定；暗面满员时红光点拒绝第 5 人；暗面 → 现实不限。
13. **自动收回与换图**：暗面当前角色、暗面 4 人时不收回现实层成员；有 `support_spawn` 的新图把另一层的人放到现实层出生点；没有 `support_spawn` 的图保持第一章行为；跨图成员不可切换。
14. **`call_zone`**：只在 `map_river_bridge` 生效；区内合唱期间对话 / E / 对讲机回话 = 应答：合唱停、头痛 +40（≥ 100 透支）、进追逐；移动 / 拍照 / R / 窥视 / 喝汽水不算；区外 E 不算；未应答：结束时头痛置 100、透支、进追逐；两条路追逐起点都是 `cp_bridge_chase`，被抓回不重播合唱；`radio_lock` 排队并在结束后播放。
15. **暗面来电**：`layer: dark` 只让暗面响铃，现实电话亭全程不响；20 s 超时停铃、flag 保留、最多 3 次；接听后 `once`、恢复 idle、给 `clue_dark_booth_call`；默认 `layer: real` 的来电行为不变（回归）。
16. **现实潜行**：5 个躲藏点各容 1 人；扫视停留 3 s 时占着被查躲藏点 = 暴露，`var_ch2_fenn_exposed` 累加；握手 QTE：3 s 内菲利克斯 `interact` 成功停下雷恩，失败也通过（只设 `flag_wren_pulled_to_seat`，不加暴露）；暴露 → `bonus_vars`；`strain_wren_ge 80` 场景惩罚；全员不躲仍能完成检定。
17. **底片曝光**（`map_photo_darkroom`）：错误顺序目标不画圈、不耗头痛；`dose ≥ 4` 才算成功；成功后 `flag_afterimage_follower_gone`、道具消耗；不喝汽水 105 也能过；`peek_ghost` 只在雷恩窥视时可见。
18. **缩微胶片**：12 帧恰有 2 个 `clue`；重复阅读不重复给；两线索读完目标完成。
19. **红光点**：`gate_main_street_soda` 三层顺序、`item_transformer` 消耗、`ensure_item` 保底；`gate_river_signal` `broken → open → spent` 三态，`spent` 不算可用、不允许窥视起点；点亮前雷恩无效；点亮后自动穿越。
20. **d20**：`check_marlene` 加值封顶 +5、`check_fenn` 的 `bonus_vars` 和 `penalties` 不占 +5 上限；失败分支推进主线；`check_marlene_result`、`check_fenn_result` 变量。
21. **`ch2_init`**：无存档时恰设 A；脏档 A+B 时清 B；幂等；可选线索保底 `ensure_clue`。
22. **存档往返**：新字段（`ability_lock`、`member.map`、`switchable`、`var_bridge_responses` 等）存档 / 读档一致；旧第一章存档加载后默认值正确（不需要迁移，`save_version` 不变）。
23. **读条**：大型干扰读条 2 s，期间不能移动；被打断只取消，不加头痛、不进冷却；小型瞬发；信号灯读条期间脚本推开不吃冷却。
24. **shared 噪声对象**：现实层弹弓 / 对讲机指令命中 `sync: shared` 的 `noise_target`，暗面同位置 80 px 声波；非 shared 不过暗面。
25. **`skip_if_flag` / `requires_flag`**：两个方向对称（满足 `skip_if_flag` 隐藏、满足 `requires_flag` 才出现），对 NPC、障碍、叠影、门、对象都生效。
26. **`dark_unplayable`**：三张图没有红光点、不能进暗面、没有叠影；雷恩窥视显示滤镜后的现实图，`peek_ghost` 仍可见。
27. **`door_pry` 属性**：`pry_s`、`noise_radius`、`sync: shared` 两层同步；第一块木板撬开后导演强制切到玛琳教学，推开一次后设 `flag_ch2_dark_shove_done`。
28. **汽水招牌顺序**：A、B 顺序不限，C 在 A、B 都完成后才有效；`requires_flags_all`。
29. **数据校验**：`call_zone` 只能在 `map_river_bridge`；`emp.consent` 引用的对白存在；`phone_incoming` 的 `layer` 取值合法；`dark_unplayable` 的图不得有 `gate`；`microfilm` 帧数 = 12；所有 `requires_flag` 引用的 flag 已注册。

### 9.8 建议实现顺序

1. 队伍上限 + 分队面板 + 切换键（`party.layer_cap`、`switch_4/5`，影响其他所有）。
2. 雷恩：干扰（含 `emp` 属性、瞄准、消耗）、头痛、HUD、窥视无距离限制、休息、汽水。
3. 玛琳：撬、推开。
4. 汽水招牌三层机关（能力全部联动的第一个演练）。
5. 确认对白（`consent`）。
6. 暗面来电、缩微胶片、底片曝光。
7. `call_zone` + 5.4 追逐脚本（`force_active`、`force_roster`、`relocate_member`）。
8. 现实潜行 B 线。
9. `ch2_init`、保底 effect、路线门控、单测。

---

## 10. 待主会话裁决

> 每条附推荐。"推荐"可直接采纳；否则请注明改法。

| # | 问题 | 推荐 |
|---|---|---|
| 1 | **5.4 "菲利克斯用弹弓从对岸引开另一只"**。他在现实层，现实声音不过暗面；弹弓射程只有 8 格，隔着河打不到暗面。 | 改成**现实层桥头西岸北侧信号杆上的铃（2026-12-09 主会话改，坐标见关卡 §2.7）**（`sync: shared`，8 格内），他在桥头现实层打铃，暗面同时发 80 px。大纲台词改一个词（"对岸" → "西岸信号杆"）。关卡配合放铃。 |
| 2 | **`gate_river_signal` 的"三态"**（大纲 §8.3）没有写第三态是什么。 | `broken → open → spent`：全队过完 3 s 后烧毁（不可用）。避免玩家回桥上乱逛，也避免 4 人上限的二次分队。第三章若需要可由剧情 `set_object_state` 重置。 |
| 3 | **雷恩头痛 ≥ 80 的 −2** 对 `check_fenn`：只在她出面时扣，还是只要她在场就扣？ | **场景惩罚**（只要在场且 ≥ 80，不管谁出面都扣一次）。否则没人会选她出面，这一条等于没有（§5.2）。 |
| 4 | **第 7 段 B 开场雷恩头痛 82** 需要脚本置位（我们不做离屏恢复，从第 5 段到第 7 段间隔一天）。剧情要写一句理由（"一夜耳鸣没停"）。 | 采纳 §7 的"脚本头痛基线"表；请剧情补台词。 |
| 5 | **第一章两张可选线索（`clue_red_bulbs`、`clue_lydia_warning`）被第 6 段主线推论依赖。** 跳过可选内容的玩家会卡。 | 采纳 §6.4 的 `ensure_clue` 保底（玛琳补 `clue_red_bulbs`；`clue_lydia_warning` 在读缩微胶片时补）。需要剧情提供两条变体文本。 |
| 6 | **第 2 段雷恩留在照相馆暗房却被列为可操作角色**：跨地图操作成员要做一整套"远程成员"系统。 | 机制建议第 2 段雷恩**不可切换**（头像灰，"雷恩在暗房休息"）；§3.3 的默认规则够用，不做跨图切换。 |
| 7 | **暗面电话亭一次性来电 vs. 刚合入的"暗面布景一律 idle、铃声只在现实层"（`10b6c6e`）。** | 在 `phone_incoming.layer: "dark"` 下开受控例外；默认行为不变。**美术需补** `st_phone_booth_dark_ringing`（1–2 帧，或没有就抖动 1 px）。 |
| 8 | **缩微胶片的两条线索和"日历"在大纲 §9.3 没有 ID。** | 建议 `clue_microfilm_seven_staff`、`clue_microfilm_wednesday_tests`、`clue_halloween_calendar`（图书馆墙上的日历，`inspect_library_calendar`，K 级）。请剧情确认或改名；两条推论的输入集合要和它们完全一致。 |
| 9 | **5.2–5.3 合唱期间雷恩 +2.5 头痛/s**（`call_zone` 内）是机制新增，大纲只写"逼近 100"。 | 采纳。让 HUD 指针肉眼可见地爬升，第 4 声前约 85–90，再由脚本推到 100。 |
| 10 | **玛琳推开**：大纲写"叠影僵直 2 s 后退"；本文对 `SCRIPTED_CHASE` 的叠影是"推后 24 px + 僵直 2 s + 继续追"，普通 `CHASE` 才进 RETREAT；另给 32 px 小声（大纲没写声音）。 | 采纳。保持和聚光规则一致，剧本追逐不放弃目标；32 px 是建议值，可调。 |
| 11 | **"可以吗？"确认的"等一下"选项**：大纲没写。本文只在第 3、8 段给；第 5 段（追逐末尾）单选"……可以。" | 采纳。第 5 段不给退路，避免追逐里卡对话。 |
| 12 | **汽水来源和 3 瓶上限**：大纲只写"第一次喝汽水"。 | 采纳 §1.5：后屋冰柜补满 + 暗面散落 2 瓶 + 段首保底。 |
| 13 | **对讲机技能指令**（`叫菲利克斯：打 X`）是 `systems §9.3` 的扩充，第 5.4 段必需。 | 采纳；`叫琼：调频` 是顺手的通用接口，可不做。 |
| 14 | **换图规则改动**（`support_spawn`，§3.3）和第一章 §0"全队一起走"的关系。 | 采纳：只对带 `support_spawn` 属性的新图生效，第一章所有图行为不变。 |
| 15 | **现实潜行的形态**：大纲写"看规律躲柜子的简化版"。本文给了 4 个躲藏点 + 两名随行按固定时间检查 + 一个握手动作。 | 采纳 §4.3。若觉得仍太重，可砍掉"换位"，只保留 18 s 内选位 + 握手。 |
| 16 | **B 线格雷家车库"小潜行"**：复用 §4.8 人类看守，加 1 名巡夜邻居；被发现只是放回街口。 | 采纳（最小实现）。如果关卡更想做成对话 + 拾取，也可以，数据不变。 |
| 17 | **序章头痛教学**：序章只有雪花和耳鸣，没有 HUD；门禁处头痛强行 55。 | 采纳（`strain_override`）。验电器 HUD 从第 1 段"琼做出头痛计"之后出现。 |
| 18 | **窥视的 6 s 上限 / 3 s 冷却** 对雷恩保留（大纲没提上限）。 | 采纳。一次最多 +36，不会让玩家一直按住把头痛顶满；5.3 的"一直窥视"由合唱加压 + 脚本实现。 |
| 19 | **周二早上八点**（A 线人类时钟）不做倒计时系统，只用 `flag_ch2_tuesday_clock` + 目标文字。 | 采纳，和 GDD 的"不做时钟"一致。 |
| 20 | **新增 flag / 变量 / 目标 / 道具**（§8）需要剧情会话在 `flags.json` 等注册表里登记名称与描述。 | 请主会话通知剧情会话；机制已在 §8 列全。 |
| 21 | **雷恩 `playable` 字段**目前是 `false` 且写"第二章起可操作"。 | 采纳 §9.2：序章起 `playable_from`，玛琳 `flag_marlene_joined` 时才可操作。 |

---

**已裁决（2026-12-09，用户：全部照推荐）**：本节 21 条推荐全部采纳；关卡会话（`docs/levels/ch2_levels.md` §9，分支 `claude/level-ch2-9c0b8d`）的 19 条和美术会话的 9 条也全部照推荐采纳。

### 10.1 合并记录（同日，本文已按下列结论改写）

| 来源 | 结论 | 落在本文 |
|---|---|---|
| 关卡 #6 | `door_pry`：按住 2 s、64 px、可 `shared`，属性 `pry_s`、`noise_radius` | §2.1、§9.3、data_schema §10 / §15 |
| 关卡 #7 | 玛琳推开在 `SCRIPTED_CHASE` 下同样有效；撬开第一块木板后强制教学 | §2.1、§2.2 |
| 关卡 #8 | 大型干扰 `channel_s` 读条 2 s，不能移动，被打断只取消、不加头痛 | §1.1、§4.6.3 |
| 关卡 #9 | 现实层 `shared` 噪声对象命中后，暗面同位置 80 px | §3.4 |
| 关卡 #10 | 【不要应答】以关卡 §2.6 为准：应答立刻进追逐 +40；不应答多约 20 s、结束时透支并进追逐；与 +2.5/s 合并 | §1.2、§4.1（原"窗口 + 只给 96 px 声波"作废） |
| 关卡 #15 | 现实潜行以较简版本为准：4 扫视位 + 5 躲藏点 + `check_fenn` + 3 s 握手 QTE（失败也通过） | §4.3（原"视野累计、换位"作废） |
| 关卡 #17 | 汽水招牌：箱子和变压器顺序不限，干扰必须最后 | §4.6.1 |
| 关卡 #11 | 对象支持 `skip_if_flag` / `requires_flag` | §9.3、单测 25 |
| 关卡 #13 / 主会话 | 警局、图书馆、暗房 `dark_unplayable: true` | §9.3、单测 26 |
| 关卡 #1 | 第 4 张新图 `map_photo_darkroom`（雷恩休息点、放大机谜题、汽水小冰箱） | §1.4、§1.5、§3.3、§4.4、§7 |
| 美术 | 信号灯数据状态 `broken → open → spent`；美术图 `broken` / `flicker` / `lit`，`flicker` 只在暗面用，`spent` 复用 `broken` | §4.6.2 |

**遗留一处需要关卡 / 剧情留意**（不新增裁决）：关卡 §2.7 步骤 6 写"玛琳 R 再推一次"，而此时控制的是雷恩，玛琳的 R 有 20 s 冷却，所以本文改成**脚本推开**（§1.1、§4.6.3）。
