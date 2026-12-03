"""状态精灵（GDD §11 #58）入库：把 public/assets/states/ 和 sprites/ 下本批的图写进 manifest。
贴图名 st_<物件id>_<状态>[_dark]；素材每格 64 px，display = 像素 / 4。底边中点对齐物件格下沿（程序固定 origin 0.5,1）。
python install.py   （重复跑会替换同 key 条目）
"""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
PUB = ROOT / "public/assets"
MAN = PUB / "manifest.json"

NPC_KEYS = ["spr_npc_gus_albright_c", "spr_npc_harvey_pike_c", "spr_npc_lydia_chen_c", "spr_npc_otis_miller_c",
            "spr_npc_ruth_gray_c", "spr_sheriff_caldwell_c", "spr_npc_dr_fenn_c", "spr_marlene_c"]

NOTES = {
    "door": "物件状态图（GDD §11 #58），底边中点对齐门格下沿；整图背景门洞同位重绘后裁出",
    "lamp": "物件状态图（GDD §11 #58），吊灯 + 光晕画在图里，底边中点对齐灯格下沿",
}


def entries():
    out = []
    for p in sorted((PUB / "states").glob("st_*.png")):
        k = p.stem
        w, h = Image.open(p).size
        kind = "lamp" if "lamp" in k else "door"
        e = {"key": k, "type": "image", "file": f"states/{p.name}", "width": w, "height": h,
             "layer": "dark" if k.endswith("_dark") else "real", "display": {"w": w // 4, "h": h // 4}, "note": NOTES[kind]}
        if kind == "lamp" and "projector" not in k:
            e["origin"] = [0.5, 0.5]   # 吊灯：以灯格中心为锚点，光晕向四周铺（GDD #58 补充）
            e["note"] = "物件状态图（GDD §11 #58），吊灯在画布中心，origin [0.5,0.5] 以灯格中心为锚点，光晕照到灯下"
        if k.endswith("_dark"):
            e["dark_of"] = k[:-5]
        out.append(e)
    return out


def npc_entries():
    out = []
    for p in [PUB / "sprites" / f"{k}.png" for k in NPC_KEYS]:
        k = p.stem
        w, h = Image.open(p).size
        out.append({"key": k, "type": "image", "file": f"sprites/{p.name}", "width": w, "height": h, "layer": "real",
                    "display": {"w": w // 4, "h": h // 4}, "body": {"x": 28, "y": 150, "w": 40, "h": 24},
                    "note": "NPC 新精灵（img-gen，C 图画风），大人帧 96×176（display 24×44），朝下站立，单帧；程序按 spr_<npc id> + pickTex 取 _c"})
    return out


if __name__ == "__main__":
    m = json.loads(MAN.read_text(encoding="utf-8"))
    new = entries() + npc_entries()
    keys = {e["key"] for e in new}
    m["assets"] = [a for a in m["assets"] if a["key"] not in keys] + new
    MAN.write_text(json.dumps(m, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(new), "entries:", ", ".join(sorted(keys)))
