# 用法：IMG_KEY=... bash gen_bike.sh   参考：theo 精灵表（比例/画风）+ C1
cd "$(dirname "$0")/.." && python3 ../bg_rollout/scripts/gen.py work/bike_sheet.png work/bike.txt ../pilot_c/work/chars/theo_sheet.png ../concepts/style/style_c1_blend_real.png
