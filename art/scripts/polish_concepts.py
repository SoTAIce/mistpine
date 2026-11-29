"""概念图草稿的整理（相当于 Aseprite 手修这一步，但写成脚本，可以重复运行）。

输入：art/concepts/out/<name>_front.png（concept_to_pixel.py 的自动结果）
输出：art/manual/<name>_front.png 和 art/manual/<name>_colors.json（build_all.py 会用它们）

做三件事：
1. 身体（脖子以下）保留概念图：轮廓、手臂姿势、衣服和道具的位置都来自概念图。
2. 头换成骨架画的正面头：24×32 下概念图的五官会糊掉，骨架的头按同一份设定画，
   保证红帽、圆眼镜、辫子、乱发、卷发、兜帽这些标志在 1 倍下认得出，眼睛也清楚。
3. 按角色修颜色（自动取色常把卡其裤吸成肤色、把牛仔布吸成青灰）并补回细节（琼的长天线等）。

用法：python art/scripts/polish_concepts.py   然后   python art/scripts/build_all.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import gen_characters as gc  # noqa: E402
from pixlib import ART, REAL as R, hex2rgb, rgb2hex  # noqa: E402

SRC = ART / "concepts" / "out"
DST = ART / "manual"

# 每个角色：身体改色规则 (起始行, 结束行, 原色, 新色)，行号是 24×32 帧里的绝对行
RECOLOR = {
    "theo": [(13, 20, "fog", "sky"), (13, 20, "slate", "denim"), (20, 29, "skin_md", "tan"),
             (20, 29, "fog", "tan"), (15, 17, "brown", "brown"), (29, 31, "fog", "white")],
    "june": [(13, 30, "slate", "denim"), (21, 22, "red", "asphalt")],
    "felix": [(12, 21, "denim", "navy"), (12, 23, "slate", "denim"), (12, 23, "fog", "cream"),
              (21, 29, "denim", "slate"), (21, 29, "asphalt", "slate"), (29, 31, "fog", "white")],
    "ezra": [(14, 24, "slate", "fog"), (14, 24, "maroon", "red"), (14, 24, "umber", "ink")],
    "wren": [(28, 31, "cream", "white")],
}
# 骨架侧面 / 背面用的颜色（覆盖自动取色）
COLORS = {
    "theo": dict(hair="brown", skin="skin_lt", pants="tan", shoes="white"),
    "june": dict(hair="umber", skin="brown", pants="denim", shoes="brown"),
    "felix": dict(hair="umber", skin="skin_md", pants="slate", shoes="red"),
    "ezra": dict(hair="brown_dk", skin="skin_lt", pants="brown_dk", shoes="umber"),
    "wren": dict(hair="fog", skin="cream", pants="cream", shoes="white"),
}


def extras(name, img):
    px = img.load()
    ink = (*hex2rgb(R["ink"]), 255)
    if name == "june":
        # 右腰对讲机的长天线：1 像素细线斜向上，红色头
        for i, (x, y) in enumerate([(18, 20), (18, 19), (18, 18), (19, 17), (19, 16), (19, 15),
                                    (20, 14), (20, 13), (20, 12), (21, 11), (21, 10)]):
            if px[x, y][3] == 0 or i < 2:
                px[x, y] = ink
        px[21, 9] = (*hex2rgb(R["red"]), 255)
    if name == "theo":
        # 写字板上的白纸和夹子
        for x in range(10, 14):
            px[x, 16] = (*hex2rgb(R["cream"]), 255)
        px[11, 15] = (*hex2rgb(R["fog"]), 255); px[12, 15] = (*hex2rgb(R["fog"]), 255)
    return img


def body_start(draft):
    top = draft.getbbox()[1] + 1       # 去掉描边后的第一行
    return top + 11                    # concept_to_pixel 把头固定缩到 11 行


def polish(name):
    draft = Image.open(SRC / f"{name}_front.png").convert("RGBA")
    spec = dict(gc.SPECS[name])
    rig = gc.frame(name, "down")
    neck = spec["head_y"] + 10
    b0 = body_start(draft)
    out = Image.new("RGBA", draft.size)
    out.alpha_composite(draft.crop((0, b0, 24, 32)), (0, b0))
    # 改色
    px = out.load()
    for y0, y1, a, b in RECOLOR.get(name, []):
        ca, cb = hex2rgb(R[a]), hex2rgb(R[b])
        for y in range(y0, min(y1, 32)):
            for x in range(24):
                r, g, bb, al = px[x, y]
                if al and (r, g, bb) == ca:
                    px[x, y] = (*cb, 255)
    # 头
    head = rig.crop((0, 0, 24, neck))
    out.alpha_composite(head, (0, b0 - neck))
    return extras(name, out)


def main():
    DST.mkdir(parents=True, exist_ok=True)
    for name in gc.NAMES:
        if not (SRC / f"{name}_front.png").exists():
            print(f"跳过 {name}：没有 {name}_front.png")
            continue
        img = polish(name)
        img.save(DST / f"{name}_front.png")
        cols = {k: R[v] for k, v in COLORS[name].items()}
        cols["source"] = "polish_concepts.py ← concepts/out"
        (DST / f"{name}_colors.json").write_text(json.dumps(cols, ensure_ascii=False, indent=1),
                                                 encoding="utf-8")
        print(f"{name} → {DST / (name + '_front.png')}")


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    main()
