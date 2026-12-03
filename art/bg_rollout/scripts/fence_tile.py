"""格雷家前院：把石板行换成白色尖头木栅栏。
栅栏单元从 img-gen 局部重绘图（work/b3/fence_real_gen1_r.png，裁自整图 x0–832, y832–1664）里切：
单元 = 柱子 + 7 根尖桩，列 68–305（周期 237），柱子宽 20。沿两段石板（x70–1152、x1405–2497）平铺，末端补一根柱子。
暗面层用同一条栅栏，按两层石板区的颜色统计换成暗面色调（去饱和 + 逐通道均值/方差匹配）。
python fence_tile.py
"""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
BG = ROOT / "public/assets/backgrounds"
B3 = ROOT / "art/bg_rollout/work/b3"
CY = 832                      # 局部图在整图里的 y 起点
Y0, Y1 = 1214, 1306           # 替换的行范围（含上方草和下方投影）
FE = 5                        # 上下羽化行数
U0, U1, PW = 68, 305, 20
RUNS = [(70, 1152), (1405, 2497)]

gen = np.asarray(Image.open(B3 / "fence_real_gen1_r.png").convert("RGB"), np.float32)[Y0 - CY:Y1 - CY]
unit, post = gen[:, U0:U1], gen[:, U1:U1 + PW]


def build(width):
    reps = int(np.ceil(width / unit.shape[1])) + 1
    s = np.concatenate([unit] * reps, axis=1)[:, :width - PW]
    return np.concatenate([s, post], axis=1)


def vmask(h):
    y = np.arange(h, dtype=np.float32)
    return np.clip(np.minimum(y + 1, h - y) / FE, 0, 1)[:, None, None]


def apply(img, strip_fn):
    a = np.asarray(img.convert("RGB"), np.float32).copy()
    for x0, x1 in RUNS:
        s = strip_fn(build(x1 - x0))
        m = vmask(s.shape[0])
        a[Y0:Y1, x0:x1] = a[Y0:Y1, x0:x1] * (1 - m) + s * m
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))


real = Image.open(BG / "map_gray_house_real.png")
dark = Image.open(BG / "map_gray_house_dark.png")
# 暗面色调：用原来两层同一块区域（石板行 + 上方草）的统计做映射
r0 = np.asarray(real.convert("RGB"), np.float32)[Y0:Y1, 70:1152].reshape(-1, 3)
d0 = np.asarray(dark.convert("RGB"), np.float32)[Y0:Y1, 70:1152].reshape(-1, 3)


def to_dark(s):
    lum = s @ np.array([0.3, 0.59, 0.11], np.float32)
    t = lum[..., None] * 0.75 + s * 0.25
    tr = (r0 @ np.array([0.3, 0.59, 0.11]))[:, None] * 0.75 + r0 * 0.25
    return (t - tr.mean(0)) / (tr.std(0) + 1e-6) * d0.std(0) * 0.9 + d0.mean(0)


apply(real, lambda s: s).save(B3 / "gh_real_fence.png")
apply(dark, to_dark).save(B3 / "gh_dark_fence.png")
print("ok")
