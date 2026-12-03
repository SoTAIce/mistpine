"""学校 7 扇门 / 体育馆铃的状态图（GDD #58）。局部图生图：从整图背景裁 5×5 格（门格在中心），请 img-gen 把中心的黑色门洞画成关着 / 开着的门，
再裁出中心一格（64×64）。
python doors.py gen [name...]   出图到 work/<name>_raw.png
python doors.py slice           裁中心格，写 public/assets/states/st_<id>_<state>.png 和 manifest
"""
import json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]
WORK = ROOT / "art/doors/work"; OUT = ROOT / "public/assets/states"
BG = ROOT / "public/assets/backgrounds"
# id: (格x, 格y, 现实/暗面层要做哪几层, 描述)
DOORS = {
 "door_school_front": (26, 27, ["real", "dark"], "main school entrance, a double-leaf painted door in a red-brick wall"),
 "door_school_gym_back": (30, 27, ["real", "dark"], "the gym's back door in a brick wall, a plain steel-reinforced wooden door"),
 "door_school_gym_hall": (29, 21, ["real", "dark"], "a door between the school hallway and the gym, wooden door with a small window, yellow lockers beside it"),
 "door_school_real_fire": (5, 19, ["real"], "a green-painted metal fire door with a push bar"),
 "door_school_darkroom": (23, 19, ["real", "dark"], "the darkroom door, a plain wooden door with a handle and a metal bolt"),
 "door_school_dark_classroom_south": (45, 13, ["dark"], "a classroom door set into the wall band, wooden, with a small window"),
 "door_school_dark_darkroom_east": (27, 16, ["dark"], "the darkroom's east door in a dark corridor wall, wooden"),
}
STY = ("Top-down-ish 2D game background in exactly the same painted style as the reference. Redraw ONLY the cell in the exact center of this square crop "
       "(the central fifth of the image, currently a flat black or plain rectangle): ")


def names():
    for i, (x, y, layers, d) in DOORS.items():
        for l in layers:
            for s in ("closed", "open"):
                yield f"{i}_{s}" + ("_dark" if l == "dark" and len(layers) > 1 else ""), i, l, s


def prompt(i, l, s):
    d = DOORS[i][3]
    tone = "cold teal-grey negative tones, dead grey vines, ghostly" if l == "dark" else "warm 1984 autumn school tones, warm brown wood and orange-red paint, definitely NOT teal or blue-green"
    if s == "closed":
        t = f"a CLOSED {d}, the door fills the whole center cell, shut tight, fitted flush in the wall. Tone: {tone}."
    else:
        t = f"the same {d} now standing OPEN: the door leaf swung open to one side, the doorway behind it is dim and dark, floor visible through it. It must still fit exactly inside the center cell. Tone: {tone}."
    return STY + t + " Keep everything outside the center cell as in the reference. No text, no people."


def gen1(a):
    n, i, l, s = a
    out = WORK / f"{n}_raw.png"
    if out.exists(): return
    x, y = DOORS[i][:2]
    crop = WORK / f"{n}_ref.png"
    Image.open(BG / f"map_school_{l}.png").convert("RGB").crop(((x - 2) * 64, (y - 2) * 64, (x + 3) * 64, (y + 3) * 64)).resize((1024, 1024), Image.LANCZOS).save(crop)
    for t in range(3):
        r = subprocess.run(["img-gen.cmd", "-p", prompt(i, l, s), "-i", str(crop), "-o", str(out), "-s", "1024x1024", "--json"], capture_output=True, text=True, encoding="utf-8", errors="replace")
        if out.exists(): print("ok", n, flush=True); return
        print("retry", n, r.stdout[:150], flush=True)


def slice_():
    p = ROOT / "public/assets/manifest.json"
    m = json.loads(p.read_text(encoding="utf-8")); new = []
    for n, i, l, s in names():
        raw = WORK / f"{n}_raw.png"
        if not raw.exists(): continue
        im = Image.open(raw).convert("RGB"); W = im.width
        c = im.crop((round(W * .4), round(W * .4), round(W * .6), round(W * .6))).resize((64, 64), Image.LANCZOS)
        c.save(OUT / f"st_{n}.png", optimize=True)
        e = {"key": f"st_{n}", "type": "image", "file": f"states/st_{n}.png", "width": 64, "height": 64, "layer": "dark" if l == "dark" else "real",
             "display": {"w": 16, "h": 16}, "note": "物件状态图（GDD §11 #58），门板，底边中点对齐门格下沿；整图背景局部图生图后裁出门格"}
        if n.endswith("_dark"): e["dark_of"] = n[:-5]
        new.append(e)
    keys = {e["key"] for e in new}
    m["assets"] = [a for a in m["assets"] if a["key"] not in keys] + new
    p.write_text(json.dumps(m, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(new), "entries")


if __name__ == "__main__":
    if sys.argv[1] == "gen":
        sel = sys.argv[2:]
        jobs = [a for a in names() if not sel or a[0] in sel]
        with ThreadPoolExecutor(3) as ex: list(ex.map(gen1, jobs))
    else: slice_()
