# 主角概念图 · Gemini 提示词

用途：只让 Gemini 出**正面概念图**，用来定角色外形。像素化、四方向和行走帧由美术会话完成。

## 使用方法

1. **先用提示词 A**，一张图出全部 5 个主角的站位合影。只花 1 次额度，而且 5 人画风一定统一。
2. 如果合影里有人画得不满意，再用提示词 B 单独重画那一个人，把 `[角色描述]` 换成下面对应的那段。
3. 图片保存到 `art/concepts/`，文件名用 `lineup.png`、`theo.png`、`june.png`、`felix.png`、`ezra.png`、`wren.png`。
4. 选不出来的时候可以每人多存几张，比如 `theo_2.png`，然后告诉主会话你更喜欢哪张。

提示词用英文，Gemini 出图对英文的理解更稳定。

---

## 提示词 A：五人合影（推荐先用这个）

```
Character design lineup sheet for an original 1980s small-town mystery video game. Five 12-year-old kids standing side by side, full body, facing the viewer, neutral standing pose, arms relaxed, evenly spaced, same scale, plain flat light-gray background, no text, no labels.

Art style: clean 16-bit pixel-art-friendly character design, simple readable shapes, bold silhouettes, flat colors with one shadow tone, slightly chunky proportions (head about 1/4 of body height), autumn 1984 American suburb fashion. Muted, warm, slightly faded color palette.

From left to right:
1. THEO - small skinny boy, faded red baseball cap pulled low, light-blue windbreaker jacket, khaki pants, white sneakers, canvas messenger bag across his back, holding a clipboard against his chest. Serious, worried expression.
2. JUNE - Black girl of Nigerian descent, dark skin, big round glasses with white glints, hair in two thick braids, orange turtleneck sweater under denim overalls, army-green tool pouch on her hip, a homemade walkie-talkie with a very long antenna clipped to her belt. Skeptical, sharp expression.
3. FELIX - Mexican-American boy, tallest of the group but very thin, messy spiky black hair, oversized hand-me-down blue denim jacket with rolled-up sleeves, red sneakers, the Y-shaped handle of a wooden slingshot sticking out of his back pocket. Big goofy grin.
4. EZRA - short shy boy, dark brown curly hair, thick chunky gray knitted cardigan, a black film SLR camera hanging from his neck on a red strap. Gentle, dreamy expression.
5. WREN - pale girl with long messy ash-gray hair coming out from under the hood of an oversized bright-yellow raincoat with bulging pockets, barefoot inside ill-fitting white rubber boots. Calm, curious, slightly unsettling stare.

All characters are original designs and must not resemble any existing TV show, movie, or game characters or real actors.
```

## 提示词 B：单人重画

```
Character design sheet for an original 1980s small-town mystery video game. One 12-year-old kid, full body, facing the viewer, neutral standing pose, arms relaxed, centered, plain flat light-gray background, no text, no labels.

Art style: clean 16-bit pixel-art-friendly character design, simple readable shapes, bold silhouette, flat colors with one shadow tone, slightly chunky proportions (head about 1/4 of body height), autumn 1984 American suburb fashion. Muted, warm, slightly faded color palette.

Character: [角色描述]

Original design, must not resemble any existing TV show, movie, or game character or real actor.
```

`[角色描述]` 直接复制提示词 A 里对应那一条，比如 `THEO - small skinny boy, ...`。

## 可选：高中生玛琳

第一章里她只是 NPC，第二章才加入。额度够的话可以用提示词 B 出一张：

```
MARLENE - 17-year-old tall teenage girl, short dark hair with one faded purple streak, black leather jacket over a green hardware-store apron, worn combat boots, holding a red crowbar in one hand. Cold, tough expression.
```

（提示词 B 开头的 "One 12-year-old kid" 改成 "One teenager"。）

## 出图注意

- **要的是外形，不是细节**。最后的像素图只有 24×32，所以看衣服配色、发型轮廓、标志性道具清不清楚就够了，脸部细节不重要。
- 如果 Gemini 画得太写实、阴影太多，在提示词后面加一句 `flat cel shading, minimal detail`。
- 背景必须是纯色，这样转像素时好抠图。
