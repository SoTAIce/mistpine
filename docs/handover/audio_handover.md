# 音效会话 · 交接（第一章第一版）

> 2026-11-29，云端音效会话，分支 `claude/audio-ch1`（从机制分支 PR #3 拉出，PR #3 又基于 PR #1）。
> 依据：GDD §11 #45、`docs/mechanics/audio.md`。全部用 Web Audio 在代码里合成，**没有任何外部音频文件**，也就没有授权记录要维护。

## 1. 做了什么

| 部分 | 状态 |
|---|---|
| `src/audio/` 引擎 | AudioContext 第一次按键 / 点击后解锁；总线 master → music / ambience / sfx / ui / voice；主输出有压缩器防爆音 |
| 暗面总线 | 暗面层的音效统一经过：低通 2.5 kHz + 1.2 s 混响尾音 + 音高 −1 半音（audio.md §5） |
| 设置 | 音量和静音存在 localStorage（`mistpine_audio_settings`）。快捷键：**M 静音**，**- / = 调总音量**（10% 一档，会弹 toast）。暂停菜单里的滑块见 §6 跨会话请求 |
| 音效 | 约 90 个合成音效，见 §4 |
| 叠影 | 低鸣循环（每只一个，最多 2 只，按状态变音高、摩擦声、起伏）；状态切换音效；被聚光照着的高频"滋——"；贴近层心跳 / 呼吸 |
| 音乐 | 现实层（白天、夜晚变体、标题用同一首的柔和版）、暗面层（几乎没有旋律的长音）、追逐（开头强音、结束干脆切断）。穿越时 1.5 s 交叉淡化；对白和对讲机字幕出现时压低 6 dB |
| 环境声 | 主街（风、远处的车、鸟）、学校（日光灯嗡声、空走廊、吱呀）、松林（风过松林、鸟 / 夜里蟋蟀和猫头鹰）、室内（底噪）、暗面（低频长风、倒放的风、远处吱呀） |
| 地面材质 | `src/audio/surfaces.ts` 维护"瓦片集 + 帧号 → 材质"表，室内地板按地图决定木地板还是瓷砖。关卡不用标任何东西 |
| 测试 | `src/tests/audio.test.ts`，25 项（分档、衰减、声像、叠影、材质表、8 张地图建网格、事件映射、音效 ID 都存在、音乐选择） |

## 2. 怎么接入的（GameScene 只加了 6 行）

```ts
import { GameAudio } from '../audio';                 // 1 行 import
audio: GameAudio | null = null;                       // 1 行字段 + 1 行注释
this.audio = new GameAudio(this);                     // create() 里，紧跟 new Director
this.audio?.radio(r.channel, sec, garble);            // radio() 里
this.audio?.radio(june?.mode === 'guard' ? 'whisper' : 'normal', 6, dark);  // speakHint() 里
```

`director.ts` 没改。其他事件都在 `src/audio/game_audio.ts` 里自己取：

1. **包一层 `scene.noise.emit`**：每次声波按 source 标签查表播放（audio.md §10 第 3 条），声波和声音同一帧。查表在 `events.ts` 的 `cueForNoise`。只播听者所在层的；跟随者的脚步不播。
2. **每帧轮询**（场景的 `POST_UPDATE`，在 `GameScene.update` 之后）：脚步、手电开关和聚光、换电池、躲藏、门和开关的状态变化（两层都播）、红光点穿越、被抓、检查点、对讲机静音、琼的调频和修理、拍照、烧印、现实层的弹弓、叠影状态和距离、菜单 / 对白 / d20。
   - 轮询会只读几个 GameScene 的 private 字段（`catching`、`shutterFlash`、`channel`、`hold`、`projectiles`）和 `ui/modals.ts` 的 private 字段（`sel`、`shown`、`phase` 等）。这些字段改名不会报错，只会让对应的声音不响。程序会话改这些字段时请顺手告诉音效会话，或者按 §6 的请求加正式的只读接口。

### 对外接口

```ts
scene.audio?.play('ui_confirm', { bus: 'ui' });       // 任意音效；opts: bus / gain / pan / dark / rate / arg
scene.audio?.radio('normal' | 'whisper' | 'echo', 秒数, 是否乱码);
getEngine().set({ master: 0.8, music: 0.6, muted: false });   // 设置（自动保存）
```

### 调试与验证

浏览器控制台里 `window.__audio`：
- `__audio.counters`：每个音效 ID 播放（或尝试播放）的次数
- `__audio.log`：最近 400 条 `{ t, id, gain, dark, played }`；`played=false` 表示还没解锁或发声数满了
- `__audio.engine.ctx.state`：AudioContext 状态
- `__audio.game.music.current` / `__audio.game.amb.kind`：当前曲目、环境声

## 3. 验证结果

- `npm run build` 通过，`npm test` 50 项全部通过（原有 25 项 + 音效 25 项）。
- 生产构建 + `npx vite preview` + `?testkit` + Playwright（chromium headless，`--autoplay-policy=no-user-gesture-required`），控制台**零报错、零警告**，AudioContext 状态 `running`。主输出接分析器测到各场景都有信号（RMS 0.015–0.12）。

| 场景 | 确认触发的声音 |
|---|---|
| 标题 | `mus_title`、`ui_move` |
| 序章（现实层学校） | `mus_real`、`amb_school`、`step_tile` / `run_tile`、`ui_type`（对白打字）、`ui_confirm` |
| 4.3 暗面学校 | `mus_dark`、`amb_dark`、`af_hum`、`step_tile`（暗面总线）、`door_wood`、`flashlight_on`、`focus_loop`、`hide_locker`（进出各一次）、`sling_fire`、`pebble_ground`、`pebble_locker`、`can_kick`、`lamp_buzz`、`flashlight_flicker`、`low_tail`（大声波尾音）、`af_alert`、`af_stun`、`af_retreat`、`heartbeat`、`breath`、`radio_open` |
| 穿越回现实层 | `gate_to_real`、`gate_land`、`flashlight_off`，音乐和环境声切回现实层 |
| 被抓 | `caught`（过曝），速度降到 0.5× 后恢复 |
| 现实层打铃、开门 | `pebble_bell`、`sling_fire`、`door_wood` |
| 6.3 追逐 | `mus_chase`（带强音）、两只 `af_hum`、`run_grass`、`breath_run`、`heartbeat`、`radio_open` |

- 试听样本（headless 录的主输出，mp3，各 15–20 s）：标题、现实层学校、暗面学校（叠影在 70 px 外）、6.3 追逐。在音效会话的 scratchpad 里，没有进仓库；需要的话可以重录。

## 4. 声音列表（`src/audio/synth.ts`）

- 脚步：`step_<材质>` / `run_<材质>`，材质 = wood、rug、tile、asphalt、dirt、grass、glass、can、puddle、twigs；跑久了 `breath_run`
- 手电：`flashlight_on`（"咔-哒"上行）、`flashlight_off`（单下行）、`flashlight_flicker`、`battery_swap`（2 s）；循环 `focus_loop`
- 门 / 开关 / 躲藏：`door_wood`、`door_metal`、`switch_click`、`hide_locker`、`hide_wardrobe`、`hide_bush`
- 红光点：`gate_to_dark`、`gate_to_real`（各 1.5 s）、`gate_land`、`gate_flicker`；`checkpoint`；`caught`
- 弹弓：`sling_fire`、`pebble_ground`、`pebble_monster`、`pebble_bell`、`pebble_can`、`pebble_locker`、`can_kick`
- 琼：`tune_sweep`、`repair_tick`、`repair_done`
- 灯：`lamp_buzz`；大声波尾音 `low_tail`
- 对讲机：`radio_open`、`radio_close`、`radio_crackle`（乱码时插入）、`radio_cmd`、`radio_mute`（下行）、`radio_unmute`（上行）、`radio_echo`（倒放感的断续人声质感，不是语音）、`radio_beep`
- 叠影：循环 `af_hum`；`af_alert`（长度 = 对焦时间）、`af_stun`（3 s）、`af_recover`、`af_retreat`、`af_search`；循环 `af_lit`；贴近层 `heartbeat`、`breath`
- 拍照 / 烧印 / 检定：`camera_raise`、`shutter`、`burn_good`、`burn_bad`、循环 `burn_loop`、`d20_roll`、`d20_success`、`d20_fail`
- UI：`ui_move`、`ui_confirm`、`ui_cancel`、`ui_disabled`、`ui_toast`、`ui_type`（每个说话人一个音高）
- 环境：`amb_car`、`amb_bird`、`amb_cricket`、`amb_owl`、`amb_creak`、`amb_rev_wind`
- 音乐（`music.ts`）：`real`、`real_night`、`title`、`dark`、`chase`

### 音乐的致敬边界自查

- 现实层：E 小调，66 bpm，8 小节，和弦 Em9 – Em9 – Am9 – D6/9 – G/B – Am7 – Bsus4 – B7，慢起慢落的长音铺底 + 稀疏的钟琴旋律（自己写的）。**没有用琶音分解和弦作固定音型**，也没有用大七和弦的分解。
- 暗面：只有 E1 / B1 长音、偶尔的三全音和远处的高音，没有旋律。
- 追逐：E 弗里吉亚的八分音符低音脉冲 + 鼓，不是琶音。
- 请主会话（和用户）试听把关。

## 5. 待调整（需要用户亲耳试听）

1. **整体响度平衡**：分档按 audio.md §2 的 dB 值实现，但合成音色本身的响度不一样，具体要听了再调（每个音效函数里的 gain）。
2. **叠影低鸣的质感**：现在是两路略失谐的锯齿波 + 低通 + 12 Hz"放映机抖动"+ 摩擦噪声。是否够"底片放映机空转"，需要听。
3. **ALERT 吸气声**是最重要的叠影音效，听一下够不够醒目。
4. **心跳和呼吸**的音量：现在心跳最大约 −6 dB，可能偏响。
5. **音乐**：旋律、音色、音量（音乐总线默认 60%，暗面曲目再压低）。追逐的强音是否太吓人。
6. **脚步**：木地板偶尔会"吱"一声（12% 概率）；碎玻璃、枯枝是否一听就知道"吵"。
7. 打字音每 2 个字一下，可能有点密。

## 6. 给其他会话的请求

**程序会话**（已写进 `code_handover.md` 的"跨会话请求"一节）：
1. 暂停菜单加"声音"子菜单：总音量、音乐、环境声、音效四个滑块 + 静音。调用 `getEngine().set({...})` 即可，设置会自动保存。
2. 如果方便，给 GameScene 加几个只读 getter（`catchingNow`、`holdState`、`projectilesView`），以及 ListMenu / DialogueModal 的公开只读字段，这样音效不用读 private 字段。
3. `main.ts` 里 Phaser 自带的声音系统没用到，可以在游戏配置里加 `audio: { noAudio: true }`，省掉一个空的 AudioContext。

**机制会话**：
- 窥视（`peek`）时另一层环境声 30% 混入（audio.md §5，P1）没做：需要确认窥视期间叠影的低鸣要不要也听到。

**主会话 / 用户**：试听把关（§5），尤其是音乐的致敬边界。

## 7. 没做的（P1 / P2）

- 窥视的跨层环境声；骑车刹车的"吱"（链条循环已做）；`stinger_found_ezra`、`mus_epilogue`、检查点以外的过场音乐；感光苔缩回 / 长回；线索板的专门音效（现在用通用的 UI 音）；拾取音；西奥标记"叮"；奥蒂斯发现玩家的强音；守门监听的"嘀"（`radio_beep` 已有，没接）。
- 同时发声上限 24：只对 tier 1 的小声音生效（满了直接丢），没有"先停最远的"。
