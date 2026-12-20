"""整图背景 PNG → WebP（加载优化，2026-12-19）。

用法：python src/tools/backgrounds_webp.py [--force] [--q 85] [--only map_school_dark]
- 把 public/assets/backgrounds/*.png 转成同名 .webp（分辨率不变），并把 manifest.json 里对应条目的 file 改成 .webp。
- PNG 仍是原图（美术脚本 install.py / doors.py / patch_door.py 都在 PNG 上改），但不进部署包：
  vite.config.ts 的 dropReplacedPng 在 build 后删掉 dist 里有同名 .webp 的 PNG。
- 默认只转"没有 .webp 或 .webp 比 .png 旧"的；--force 全部重转。
- 暗面图（_dark）质量更高一档（DARK_Q），并用 sharp_yuv，避免暗部大片渐变出色带。
- 美术改了背景 PNG 后跑一次这个脚本（单测会检查每张 PNG 都有 WebP、manifest 指向 .webp）。
这是格式转换，不是画图。
"""
import json
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
DIR = ROOT / "public/assets/backgrounds"
MANIFEST = ROOT / "public/assets/manifest.json"
DARK_Q = 90


def arg(name, default):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


def main():
    force = "--force" in sys.argv
    q = int(arg("--q", 85))
    only = arg("--only", None)
    tot_png = tot_webp = n = 0
    for png in sorted(DIR.glob("*.png")):
        if only and png.stem != only:
            continue
        webp = png.with_suffix(".webp")
        if force or not webp.exists() or webp.stat().st_mtime < png.stat().st_mtime:
            im = Image.open(png)
            im = im.convert("RGBA" if im.mode in ("RGBA", "LA") or "transparency" in im.info else "RGB")
            qq = max(q, DARK_Q) if png.stem.endswith("_dark") else q
            im.save(webp, "WEBP", quality=qq, method=6, use_sharp_yuv=True)
            n += 1
        tot_png += png.stat().st_size
        tot_webp += webp.stat().st_size
    # manifest：backgrounds/*.png → .webp（只改有 WebP 的条目）
    m = json.loads(MANIFEST.read_text(encoding="utf-8"))
    changed = 0
    for a in m.get("assets", []):
        f = a.get("file", "")
        if f.startswith("backgrounds/") and f.endswith(".png") and (DIR / Path(f).with_suffix(".webp").name).exists():
            a["file"] = f[:-4] + ".webp"
            changed += 1
    if changed:
        MANIFEST.write_text(json.dumps(m, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"转换 {n} 张；PNG 共 {tot_png/1e6:.1f} MB → WebP 共 {tot_webp/1e6:.1f} MB；manifest 改了 {changed} 条")


if __name__ == "__main__":
    main()
