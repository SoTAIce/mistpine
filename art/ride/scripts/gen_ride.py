"""骑车精灵表出图。python gen_ride.py <name> [tag]   name: theo/june/felix/ezra/wren（密钥读 IMG_KEY）
参考：孩子原精灵表（art/pilot_c/work/chars/<sheet>_sheet.png）+ 自行车表 art/bike/work/bike_sheet.png"""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "art/bg_rollout/scripts"))
from gen import gen  # noqa: E402
SHEET = {"theo": "theo", "june": "joan", "felix": "felix", "ezra": "ezra", "wren": "wren"}
DESC = {
    "theo": "a small, skinny, worried-looking boy with a faded red baseball cap, a light blue zip-up windbreaker, khaki trousers, white sneakers and a brown canvas shoulder bag",
    "june": "a Black girl with two long braids and round glasses, an orange turtleneck, blue denim overalls with rolled cuffs",
    "felix": "a sturdy boy (match the reference outfit exactly)",
    "ezra": "a slim boy (match the reference outfit exactly)",
    "wren": "a quiet girl (match the reference outfit exactly)",
}
name = sys.argv[1]; tag = sys.argv[2] if len(sys.argv) > 2 else ""
p = (ROOT / "art/ride/work/ride_base.txt").read_text(encoding="utf-8").replace("CHARACTER", DESC[name])
ok = gen(str(ROOT / f"art/ride/work/{name}_ride_sheet{tag}.png"), p,
         [str(ROOT / f"art/pilot_c/work/chars/{SHEET[name]}_sheet.png"), str(ROOT / "art/bike/work/bike_sheet.png")], "1536x1024")
sys.exit(0 if ok else 1)
