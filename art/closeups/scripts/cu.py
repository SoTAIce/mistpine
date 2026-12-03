"""特写 / 过场插图 / 线索卡出图（GDD #59，清单 docs/story/closeup_art_list.md）。密钥读 IMG_KEY。
python cu.py gen <name> <prompt.txt> [ref ...]   出图到 work/<name>_raw.png（cu_/cg_ 用 1536x1024，card_/photo_ 用 1024x1024）
python cu.py fit <name>                          裁到目标尺寸，写 public/assets/closeups/<name>.png 并加 manifest（image，无 display）
python cu.py crop <map_png> <x0,y0,x1,y1 格> <out>  从整图背景裁参考图（每格 64 px）"""
import json, sys
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "art/bg_rollout/scripts"))
WORK = ROOT / "art/closeups/work"
OUT = ROOT / "public/assets/closeups"
STYLE = ("Painterly 2D game illustration in exactly the art style of the style reference (style C: rich hand-painted pixel-art look, clean dark outlines, "
         "warm melancholic 1984 small-town autumn palette of orange, brown, faded red and mustard with a blue-grey dusk haze). "
         "A close-up cinematic illustration, not a small sprite. ABSOLUTELY NO readable text, letters or numbers anywhere: any writing, labels, "
         "signs or notes are drawn as illegible scribbles or color blocks. No logos. ")


def size(name):
    return (1024, 1024) if name.startswith(("card_", "photo_")) else ((1536, 864) if name.startswith("cg_") else (1536, 1024))


def gen(name, pf, refs):
    from gen import gen as g
    req = "1024x1024" if size(name)[0] == 1024 else "1536x1024"
    p = STYLE + Path(pf).read_text(encoding="utf-8")
    sys.exit(0 if g(str(WORK / f"{name}_raw.png"), p, refs, req) else 1)


def quant(im):
    """256 色 + Floyd-Steinberg 抖动：体积约减半（2 MB → ~0.8 MB），画面是手绘风，看不出差别；手机加载更快"""
    return im.convert("RGB").quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)


def fit(name):
    W, H = size(name)
    im = Image.open(WORK / f"{name}_raw.png").convert("RGB")
    k = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x, y = (im.width - W) // 2, (im.height - H) // 2
    quant(im.crop((x, y, x + W, y + H))).save(OUT / f"{name}.png", optimize=True)
    p = ROOT / "public/assets/manifest.json"
    m = json.loads(p.read_text(encoding="utf-8"))
    e = {"key": name, "type": "image", "file": f"closeups/{name}.png", "width": W, "height": H, "layer": "ui",
         "note": "GDD #59 特写 / 过场插图 / 线索卡（用户画图接口出图，清单 docs/story/closeup_art_list.md）。在 DOM 界面里显示，没有 display。"}
    m["assets"] = [a for a in m["assets"] if a.get("key") != name] + [e]
    p.write_text(json.dumps(m, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print("fit", name, W, H)


def crop(mp, box, out):
    x0, y0, x1, y1 = [float(v) for v in box.split(",")]
    Image.open(mp).convert("RGB").crop((int(x0 * 64), int(y0 * 64), int(x1 * 64), int(y1 * 64))).save(out)


if __name__ == "__main__":
    c = sys.argv[1]
    if c == "gen": gen(sys.argv[2], sys.argv[3], sys.argv[4:])
    elif c == "fit": fit(sys.argv[2])
    elif c == "crop": crop(*sys.argv[2:5])
