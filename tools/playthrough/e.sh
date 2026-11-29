#!/bin/bash
# 用法：e.sh 'js 代码'（异步函数体，return 结果）
curl -s --max-time ${T:-600} -X POST --data-binary "$1" http://127.0.0.1:9555/eval; echo
