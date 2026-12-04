"""本地版特写出图：用 img-gen 命令（用户本机）。
python cu2.py batch [name ...]   按 specs.py 里的 SPECS 并行出图到 work/<name>_raw.png（已存在则跳过，加 --force 重出）
fit 沿用 cu.py fit <name>（裁到目标尺寸，写入 public/assets/closeups 和 manifest）"""
import subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from cu import STYLE, WORK, ROOT, size
from specs import SPECS

STY = str(ROOT / "art/concepts/style/style_c1_blend_real.png")
STD = str(ROOT / "art/concepts/style/style_c2_blend_dark.png")


def one(name):
    prompt, refs = SPECS[name]
    out = WORK / f"{name}_raw.png"
    W, H = size(name)
    dark = "dark-side" in prompt.lower()
    tone = (" COLOR GRADE: match the dark-side reference images exactly: cold teal-grey almost monochrome, the whole image tinted blue-green grey with only slight brown, no orange or warm autumn colors at all. " if dark else "")
    cmd = ["img-gen.cmd", "-p", STYLE + tone + prompt, "-o", str(out), "-s", "1024x1024" if W == 1024 else "1536x1024", "--json"]
    for r in ([STD, str(ROOT / "art/closeups/work/cu_dark_blackboard_tower_raw.png")] if dark else [STY]) + [str(ROOT / r) for r in refs]:
        cmd += ["-i", r]
    for t in range(3):
        r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
        if out.exists() and '"ok":true' in r.stdout.replace(" ", ""):
            print("ok", name, flush=True); return
        print("retry", name, r.stdout[:200], r.stderr[:200], flush=True)
    print("FAIL", name, flush=True)


if __name__ == "__main__":
    force = "--force" in sys.argv
    names = [a for a in sys.argv[2:] if not a.startswith("--")] or list(SPECS)
    names = [n for n in names if force or not (WORK / f"{n}_raw.png").exists()]
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(one, names))
