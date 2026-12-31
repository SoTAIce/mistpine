"""第二章序章补图入库：art/ch2/work/out_pro → public/assets 和 manifest。先跑 export_prologue.py。在仓库根目录运行。"""
import shutil, sys
from pathlib import Path
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parent))
import mf  # noqa: E402
O = Path("art/ch2/work/out_pro"); A = Path("public/assets")
E = []
def st(key, file, display, origin, note):
    shutil.copy(O / f"{file}.png", A / f"states/{file}.png"); w, h = Image.open(O / f"{file}.png").size
    E.append(mf.image(key, f"states/{file}.png", w, h, "dark", display, note, origin=origin))
N = "第二章序章补图（img-gen 出图，64 px / 格）。"
shutil.copy(O / "spr_ezra_c_trapped.png", A / "sprites/spr_ezra_c_trapped.png")
E.append(mf.sheet("spr_ezra_c_trapped", "sprites/spr_ezra_c_trapped.png", 96, 176, 2, 2, "dark",
                  [("idle", [0], 1, -1), ("speak", [1], 1, -1)], (24, 44), (0.5, 0.5),
                  N + "胶片里的以斯拉，替换低清 spr_ezra_trapped。0 = 垂手闭嘴，1 = 抬手贴胶片、张嘴说话。胶片半透明。没有相机和眼镜（学校相机那时在警局）。"))
st("st_wall_prologue", "wall_prologue", (192, 22.75), [0, 1], N + "混凝土横墙，6 块板 = 12 格宽，左右可循环；左下锚定，墙脚在 y15。在门柱处断开（x21.75、x23.25）。")
for s in ("closed", "open"):
    st(f"st_door_ecard_prologue_{s}", f"st_door_ecard_prologue_{s}", (26, 29), [0.5, 1], N + "电子门连两侧门柱，底边中点 = (22.5, 15)。" + ("读卡器红灯亮。" if s == "closed" else "门洞全黑，读卡器灯灭。"))
for s in ("off", "on"):
    st(f"st_lamp_prologue_alarm_{s}", f"st_lamp_prologue_alarm_{s}", (6.5, 20), [0.5, 1], N + "红色应急灯柱，底边中点 = 所在格下沿中点；灯泡中心在底边上方 15 世界像素。不带光晕。")
cg = Image.open(O / "cg_prologue_wren_ezra_film.png"); cg.quantize(256, dither=0).save(A / "closeups/cg_prologue_wren_ezra_film.png", optimize=True)
cg.save(A / "closeups/cg_prologue_wren_ezra_film.webp", "WEBP", quality=82, method=6)  # 同 src/tools/closeups_webp.py
mf.add(E)
