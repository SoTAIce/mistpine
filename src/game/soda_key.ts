/** 雷恩喝汽水的快捷键（zoom）：和"能力"是同一个键（手柄 X）同时按下时不算（12-16 实机测试 P-22；手柄从背包喝） */
export function sodaKeyPressed(zoom: boolean, ability: boolean): boolean { return zoom && !ability; }
