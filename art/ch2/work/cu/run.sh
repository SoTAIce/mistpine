#!/bin/bash
k=$1
size=1536x1024
case $k in cg_*) size=1792x1008;; photo_*) size=1024x1024;; esac
ref=public/assets/closeups/cu_gray_garage_tray.png
case $k in *negatives_bridge|cg_*) ref=public/assets/closeups/cu_dark_blackboard_tower.png;; esac
bash art/ch2/scripts/ig.sh art/ch2/work/cu/$k.png art/ch2/work/cu/p_$k.txt -s $size $ref >/dev/null 2>&1
echo done $k
