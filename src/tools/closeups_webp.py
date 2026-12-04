"""特写 / 过场插图 / 线索卡 PNG → WebP（GDD §11 #64 第 4 条：特写图加载优化）。

用法：python src/tools/closeups_webp.py [--force] [--q 82]
- 把 public/assets/closeups/*.png 转成同名 .webp（尺寸不变），PNG 留作后备（closeup.ts 里 .webp 加载失败会退回 .png）。
- 默认只转"没有 .webp 或 .webp 比 .png 旧"的；--force 全部重转。
- 美术用 art/closeups/scripts/cu.py fit 出新图后，跑一次这个脚本（单测会检查每张 PNG 都有不旧于它的 WebP）。
这是格式转换，不是画图。
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
DIR = ROOT / "public/assets/closeups"

def main():
    force = "--force" in sys.argv
    q = int(sys.argv[sys.argv.index("--q") + 1]) if "--q" in sys.argv else 82
    tot_png = tot_webp = n = 0
    for png in sorted(DIR.glob("*.png")):
        webp = png.with_suffix(".webp")
        if force or not webp.exists() or webp.stat().st_mtime < png.stat().st_mtime:
            im = Image.open(png)
            im = im.convert("RGBA" if im.mode in ("RGBA", "LA") or "transparency" in im.info else "RGB")
            im.save(webp, "WEBP", quality=q, method=6)
            n += 1
        tot_png += png.stat().st_size
        tot_webp += webp.stat().st_size
    print(f"转换 {n} 张；PNG 共 {tot_png/1e6:.1f} MB → WebP 共 {tot_webp/1e6:.1f} MB")

if __name__ == "__main__":
    main()
