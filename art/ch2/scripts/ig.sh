#!/bin/bash
# 用法：ig.sh <out.png> <prompt文件> [-s WxH] [参考图...]  —— 包装全局 img-gen，失败重试 2 次
out=$1; pf=$2; shift 2
size=1536x1024
if [ "$1" = "-s" ]; then size=$2; shift 2; fi
args=()
for r in "$@"; do args+=(-i "$r"); done
for i in 1 2 3; do
  img-gen -s $size -o "$out" "${args[@]}" -p "$(cat $pf)" && [ -s "$out" ] && exit 0
  echo "retry $i" >&2; sleep 8
done
exit 1
