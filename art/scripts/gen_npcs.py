"""第一章 NPC 精灵：成人 / 高中生 24×40。

复用主角的参数化骨架（gen_characters 的 body_front / body_side / face），只把帧高换成 40、
鞋底换到第 38 行，躯干和腿加长，所以脸、描边、阴影、侧向行走规则都和主角一致。
每个 NPC 一个配件钩子 acc_<name>，按 docs/story/characters.md 第 4 节的"像素外形"画。

动画：idle_{4 方向}（对话时转向用）、walk_{4 方向}、interact_down，外加 asset_list 1.3 节的
单独动作（警长文件夹滑落、古斯擦柜台、莉迪亚抽烟）。NPC 只在现实层出现，不出暗面版。
"""
from __future__ import annotations

from contextlib import contextmanager

from PIL import Image

import gen_characters as gc
from gen_characters import dk, face
from pixlib import REAL as R, SheetBuilder

FW, FH, FEET = 24, 40, 38
DIRS = gc.DIRS

NPCS = {
    # head_y：头顶行；torso_h：躯干行数。腿自动延伸到鞋。
    "ruth": dict(head_y=4, torso_h=13, skin=R["skin_lt"], hair=R["brown_dk"], top=R["navy"],
                 arm=R["cream"], pants=R["navy"], shoes=R["white"], sole=R["fog"]),
    "sheriff_caldwell": dict(head_y=2, torso_h=13, skin=R["skin_md"], hair=R["fog"], top=R["brown_dk"],
                             arm=R["brown_dk"], pants=R["brown_dk"], shoes=R["umber"], sole=R["ink"]),
    "dr_fenn": dict(head_y=4, torso_h=12, skin=R["skin_lt"], hair=R["white"], top=R["slate"],
                    arm=R["slate"], pants=R["asphalt"], shoes=R["umber"], sole=R["ink"]),
    "lydia_chen": dict(head_y=4, torso_h=12, skin=R["skin_lt"], hair=R["umber"], top=R["white"],
                       arm=R["white"], pants=R["denim"], shoes=R["brown_dk"], sole=R["umber"]),
    "harvey_pike": dict(head_y=7, torso_h=12, skin=R["skin_lt"], hair=R["fog"], top=R["brown_dk"],
                        arm=R["cream"], pants=R["asphalt"], shoes=R["brown_dk"], sole=R["umber"]),
    "gus_albright": dict(head_y=3, torso_h=13, skin=R["skin_md"], hair=R["brown_dk"], top=R["olive"],
                         arm=R["olive"], pants=R["denim"], shoes=R["brown_dk"], sole=R["umber"]),
    "otis_miller": dict(head_y=8, torso_h=11, skin=R["skin_lt"], hair=R["fog"], top=R["fog"],
                        arm=R["fog"], pants=R["fog"], shoes=R["brown_dk"], sole=R["umber"]),
    "marlene": dict(head_y=1, torso_h=13, skin=R["skin_lt"], hair=R["umber"], top=R["umber"],
                    arm=R["umber"], pants=R["asphalt"], shoes=R["brown_dk"], sole=R["ink"]),
}
MOODS = {"sheriff_caldwell": "neutral", "dr_fenn": "neutral", "gus_albright": "neutral"}


@contextmanager
def adult():
    old = gc.FW, gc.FH, gc.FEET
    gc.FW, gc.FH, gc.FEET = FW, FH, FEET
    try:
        yield
    finally:
        gc.FW, gc.FH, gc.FEET = old


# ---------------------------------------------------------------- 配件
def acc_ruth(f, d, g, pose):
    """深蓝护士制服 + 米色开衫，头发盘起，一叠寻人启事，眼下重重的阴影。"""
    hy, ty, ly = g["hy"], g["ty"], g["ly"]
    H = R["brown_dk"]
    if d == "down":
        f.rect(10, hy - 2, 13, hy - 1, H)                              # 发髻
        f.rect(7, hy, 16, hy + 2, H); f.p(7, hy + 3, H); f.p(16, hy + 3, H)
        f.p(9, hy + 7, dk(R["skin_lt"], 2), shade=False); f.p(14, hy + 7, dk(R["skin_lt"], 2), shade=False)
        f.rect(6, ty, 8, ly + 3, R["cream"]); f.rect(15, ty, 17, ly + 3, R["cream"])  # 开衫
        f.rect(11, ty, 12, ty + 1, R["white"])                           # 制服领口
        f.rect(9, ly, 14, ly + 3, R["navy"])                              # 裙摆
        if not pose.get("reach"):
            f.rect(3, ty + 6, 6, ty + 9, R["white"]); f.rect(4, ty + 7, 5, ty + 7, R["slate"], shade=False)
    elif d == "up":
        f.rect(10, hy - 2, 13, hy, H); f.rect(10, hy - 1, 13, hy - 1, dk(H), shade=False)
        f.rect(6, ty, 17, ly + 3, R["cream"])
        f.rect(11, ty + 2, 12, ly + 2, R["skin_lt"], shade=False)
    else:
        f.rect(14, hy - 1, 16, hy + 1, H)
        f.rect(8, ty, 15, ly + 3, R["cream"]); f.rect(8, ty, 9, ly + 3, R["navy"])


def acc_sheriff(f, d, g, pose):
    """深棕警长制服、宽檐帽、灰白短发、腰间对讲机和钥匙串，站得笔直、双手背后。"""
    hy, ty, ly = g["hy"], g["ty"], g["ly"]
    hat, brim = R["tan"], R["brown"]
    if d in ("down", "up"):
        f.rect(8, hy - 2, 15, hy + 1, hat); f.rect(8, hy - 2, 15, hy - 2, R["skin_lt"])
        f.rect(4, hy + 2, 19, hy + 2, brim)
        f.rect(10, hy + 1, 13, hy + 1, R["brown_dk"], shade=False)         # 帽带
        if d == "down":
            f.p(7, hy + 3, R["fog"]); f.p(16, hy + 3, R["fog"]); f.rect(8, hy + 3, 15, hy + 3, dk(R["skin_md"]), shade=False)
            f.p(9, ty + 2, R["yellow"], shade=False); f.p(10, ty + 3, R["yellow"], shade=False)  # 星徽
            f.p(8, ty + 3, R["yellow"], shade=False)
            f.rect(14, ty + 2, 15, ty + 3, R["brown"], shade=False)           # 口袋盖
            f.rect(7, ly - 1, 16, ly - 1, R["ink"], shade=False); f.p(11, ly - 1, R["amber"], shade=False)  # 腰带
            f.rect(16, ly - 3, 17, ly, R["asphalt"])                          # 对讲机
            f.p(6, ly, R["fog"]); f.p(6, ly + 1, R["yellow"])                 # 钥匙串
        else:
            f.rect(10, ty + 3, 13, ty + 5, R["skin_md"])                       # 背后交握的手
            f.rect(7, ly - 1, 16, ly - 1, R["ink"], shade=False)
    else:
        f.rect(8, hy - 2, 15, hy + 1, hat); f.rect(3, hy + 2, 18, hy + 2, brim)
        f.rect(16, ty + 3, 17, ty + 5, R["skin_md"])                            # 背后的手
        f.rect(8, ly - 1, 15, ly - 1, R["ink"], shade=False)
        f.rect(8, ly - 3, 9, ly, R["asphalt"])
    act = pose.get("action")
    if act == "folder_drop" and d == "down":
        if pose["af"] == 0:
            f.rect(14, ty + 7, 18, ty + 11, R["tan"]); f.p(19, ty + 8, R["skin_md"])
        else:
            f.rect(14, FEET - 2, 19, FEET - 1, R["tan"], post=True)
            f.rect(18, FEET - 4, 21, FEET - 3, R["white"], post=True)        # 滑出来的照片
            f.p(19, FEET - 4, R["asphalt"], post=True)


def acc_fenn(f, d, g, pose):
    """灰开衫 + 深色领带，银框眼镜，稀疏白发梳得整齐，手里一个牛皮纸文件夹。"""
    hy, ty, ly = g["hy"], g["ty"], g["ly"]
    if d == "down":
        f.rect(8, hy, 15, hy + 1, R["white"]); f.rect(7, hy + 1, 7, hy + 4, R["white"])
        f.rect(16, hy + 1, 16, hy + 4, R["white"])
        f.p(10, hy, R["skin_lt"]); f.p(13, hy + 1, R["fog"], shade=False)         # 稀疏
        for cx in (9, 14):                                                         # 银框眼镜
            f.p(cx - 1, hy + 5, R["fog"], shade=False); f.p(cx + 1, hy + 5, R["fog"], shade=False)
            f.p(cx, hy + 4, R["fog"], shade=False)
        f.rect(10, hy + 5, 13, hy + 5, R["fog"], shade=False)
        f.rect(10, ty, 13, ly - 1, R["white"])                                     # 衬衫
        f.rect(11, ty + 1, 12, ty + 7, R["navy"], shade=False)                     # 领带
        f.p(8, ty + 4, R["fog"], shade=False); f.p(8, ty + 7, R["fog"], shade=False)  # 开衫扣
        if not pose.get("reach"):
            f.rect(17, ty + 5, 20, ty + 10, R["tan"]); f.rect(17, ty + 5, 20, ty + 5, R["skin_lt"])
    elif d == "up":
        f.rect(7, hy, 16, hy + 6, R["white"])
        f.rect(9, hy + 1, 9, hy + 5, R["fog"], shade=False); f.rect(13, hy + 1, 13, hy + 5, R["fog"], shade=False)
    else:
        f.rect(7, hy, 16, hy + 2, R["white"]); f.rect(12, hy + 3, 16, hy + 6, R["white"])
        f.rect(7, hy + 5, 10, hy + 5, R["fog"], shade=False)
        f.rect(8, ty, 9, ty + 7, R["white"]); f.p(8, ty + 1, R["navy"], shade=False)
        f.rect(5, ty + 5, 7, ty + 10, R["tan"])


def acc_lydia(f, d, g, pose):
    """白实验服下摆沾褐色药渍，齐肩黑发扎成低马尾，夹着一支烟，脖子上挂着门禁卡。"""
    hy, ty, ly = g["hy"], g["ty"], g["ly"]
    H = R["umber"]
    if d == "down":
        f.rect(7, hy, 16, hy + 3, H); f.rect(7, hy + 4, 7, hy + 7, H); f.rect(16, hy + 4, 16, hy + 7, H)
        f.rect(5, ty, 18, ly + 4, R["white"])                                     # 实验服到膝
        f.rect(10, ty, 13, ty + 6, R["sky"])                                      # 里面的衬衫
        f.line(9, ty, 11, ty + 5, R["red"]); f.line(14, ty, 12, ty + 5, R["red"])  # 挂绳
        f.rect(11, ty + 6, 12, ty + 8, R["cream"], shade=False)                    # 门禁卡
        f.rect(11, ty + 8, 12, ty + 8, R["sky"], shade=False)
        f.rect(11, ty + 9, 12, ly + 4, R["fog"], shade=False)                      # 门襟
        for x, y in ((7, ly + 2), (8, ly + 3), (15, ly + 1), (16, ly + 3)):       # 药渍
            f.p(x, y, R["tan"], shade=False)
        if pose.get("action") != "smoke" or True:
            f.p(19, ty + 8, R["white"], post=True); f.p(20, ty + 8, R["amber"], post=True)  # 烟
    elif d == "up":
        f.rect(7, hy, 16, hy + 7, H)
        f.rect(11, hy + 8, 12, ty + 3, H); f.p(11, ty + 3, R["red"])               # 低马尾
        f.rect(5, ty, 18, ly + 4, R["white"])
        f.rect(11, ty + 5, 12, ly + 4, R["fog"], shade=False)
    else:
        f.rect(13, hy + 7, 14, ty + 2, H)
        f.rect(7, ty, 16, ly + 4, R["white"]); f.p(9, ly + 2, R["tan"], shade=False)
        f.p(5, ty + 6, R["white"], post=True); f.p(4, ty + 6, R["amber"], post=True)
    if pose.get("action") == "smoke" and d == "down":
        k = pose["af"]
        for x, y in ((20 + k, ty + 6), (19 + k, ty + 4), (20, ty + 2 - k), (21 - k, ty)):
            f.p(x, y, R["fog"], post=True)


def acc_harvey(f, d, g, pose):
    """驼背老人，花白络腮胡、圆顶毡帽、深褐马甲配袖箍，鼻梁上架着放大镜片，沾药水斑的皮围裙。"""
    hy, ty, ly = g["hy"], g["ty"], g["ly"]
    if d in ("down", "up"):
        f.rect(8, hy - 2, 15, hy + 1, R["umber"]); f.rect(9, hy - 3, 14, hy - 3, R["umber"])  # 圆顶毡帽
        f.rect(6, hy + 2, 17, hy + 2, R["umber"])
        f.rect(10, hy + 1, 13, hy + 1, R["maroon"], shade=False)
        if d == "down":
            f.rect(8, hy + 7, 15, hy + 9, R["fog"]); f.rect(7, hy + 4, 7, hy + 8, R["fog"])
            f.rect(16, hy + 4, 16, hy + 8, R["fog"]); f.rect(10, hy + 8, 13, hy + 8, R["white"])
            f.rect(13, hy + 4, 15, hy + 6, R["fog"], shade=False); f.p(14, hy + 5, R["white"], shade=False)  # 放大镜片
            f.rect(10, ty, 13, ty + 2, R["cream"])                                  # 衬衫
            f.rect(7, ty + 3, 16, ly + 3, R["brown"])                                # 皮围裙
            for x, y in ((9, ty + 6), (14, ty + 8), (11, ly + 1), (8, ly + 2)):
                f.p(x, y, R["olive"] if x % 2 else R["maroon"], shade=False)
            f.p(5, ty + 3, R["red"]); f.p(18, ty + 3, R["red"])                     # 袖箍
        else:
            f.rect(7, hy + 3, 16, hy + 8, R["fog"])
            f.rect(11, ty + 2, 12, ty + 4, R["brown"], shade=False)                 # 围裙带结
    else:
        f.rect(8, hy - 2, 15, hy + 1, R["umber"]); f.rect(5, hy + 2, 17, hy + 2, R["umber"])
        f.rect(7, hy + 6, 11, hy + 9, R["fog"]); f.rect(6, hy + 6, 6, hy + 8, R["fog"])
        f.rect(8, hy + 4, 9, hy + 5, R["fog"], shade=False)
        f.rect(6, ty + 3, 9, ly + 3, R["brown"])
        f.p(11, ty + 3, R["red"])


def acc_gus(f, d, g, pose):
    """壮实，络腮胡，军绿旧夹克，印着火箭的黑 T 恤，脖子上挂一串游戏代币。"""
    hy, ty, ly = g["hy"], g["ty"], g["ly"]
    B = R["brown_dk"]
    if d == "down":
        f.rect(7, hy + 6, 16, hy + 9, B); f.rect(9, hy + 8, 14, hy + 8, R["maroon"], shade=False)  # 胡子 + 嘴
        f.rect(7, hy, 16, hy + 2, B)
        f.rect(5, ty, 18, ly - 1, R["olive"]); f.rect(5, ty + 1, 5, ty + 7, R["olive"])
        f.rect(9, ty, 14, ly - 1, R["asphalt"])                                    # 黑 T 恤
        f.rect(11, ty + 4, 12, ty + 6, R["amber"], shade=False); f.p(11, ty + 3, R["red"], shade=False)  # 火箭图案
        f.p(10, ty + 7, R["orange"], shade=False); f.p(13, ty + 7, R["orange"], shade=False)
        for x, y in ((9, ty), (10, ty + 1), (11, ty + 2), (12, ty + 2), (13, ty + 1), (14, ty)):
            f.p(x, y, R["mustard"], shade=False)                                    # 代币项链
        f.rect(8, ty + 1, 8, ly - 1, R["pine"], shade=False); f.rect(15, ty + 1, 15, ly - 1, R["pine"], shade=False)
    elif d == "up":
        f.rect(5, ty, 18, ly - 1, R["olive"]); f.rect(11, ty + 1, 12, ly - 2, R["pine"], shade=False)
        f.rect(7, hy + 8, 16, hy + 9, B)
    else:
        f.rect(6, hy + 6, 11, hy + 9, B)
        f.rect(7, ty, 16, ly - 1, R["olive"]); f.rect(7, ty + 1, 8, ly - 1, R["asphalt"])
    if pose.get("action") == "wipe" and d == "down":
        x = 13 + pose["af"] * 4
        f.rect(x, ty + 9, x + 3, ty + 10, R["cream"], post=True); f.p(x + 1, ty + 8, R["skin_md"], post=True)


def acc_otis(f, d, g, pose):
    """矮胖老人，灰色连体工作服，腰间一大串钥匙，拿着拖把，秃顶，耳后夹着铅笔。"""
    hy, ty, ly = g["hy"], g["ty"], g["ly"]
    if d in ("down", "up"):
        f.rect(7, hy, 16, hy + 3, R["skin_lt"])                                   # 秃顶
        f.p(9, hy, R["white"], shade=False)                                        # 头顶反光
        f.rect(7, hy + 3, 7, hy + 6, R["fog"]); f.rect(16, hy + 3, 16, hy + 6, R["fog"])
        if d == "up":
            f.rect(7, hy + 5, 16, hy + 7, R["fog"])
        f.rect(5, ty + 1, 18, ly - 1, R["fog"])                                    # 胖一圈
        f.rect(5, ty + 1, 5, ly - 1, R["slate"], shade=False)
        f.rect(6, ly - 2, 17, ly - 2, R["slate"], shade=False)
        if d == "down":
            f.p(17, hy + 4, R["yellow"], shade=False); f.p(18, hy + 3, R["yellow"], shade=False)  # 耳后铅笔
            f.rect(11, ty + 1, 12, ly + 6, R["slate"], shade=False)                 # 拉链
            f.rect(8, ty + 3, 10, ty + 4, R["slate"], shade=False)                  # 胸袋
            for x, y in ((16, ly - 1), (17, ly), (15, ly + 1), (16, ly + 1), (17, ly + 2)):
                f.p(x, y, R["yellow"] if (x + y) % 2 else R["fog"], post=True)      # 钥匙串
            # 拖把
            f.rect(3, ty - 4, 3, FEET - 3, R["tan"], post=True)
            f.rect(1, FEET - 3, 5, FEET, R["fog"], post=True)
            f.rect(1, FEET, 5, FEET, R["slate"], post=True)
    else:
        f.rect(7, hy, 16, hy + 3, R["skin_lt"]); f.rect(12, hy + 4, 16, hy + 6, R["fog"])
        f.rect(7, ty + 1, 17, ly - 1, R["fog"])
        f.p(13, hy + 4, R["yellow"], shade=False)
        f.rect(5, ty - 3, 5, FEET - 3, R["tan"], post=True)
        f.rect(3, FEET - 3, 7, FEET, R["fog"], post=True)


def acc_marlene(f, d, g, pose):
    """高个少女，短发染了一缕褪色的紫，黑皮夹克里是五金店的绿围裙，旧马丁靴，单手拎红撬棍。"""
    hy, ty, ly = g["hy"], g["ty"], g["ly"]
    H, streak = R["umber"], R["maroon"]   # 调色板里最接近褪紫的是 maroon
    if d == "down":
        f.rect(7, hy, 16, hy + 3, H); f.rect(7, hy + 4, 8, hy + 6, H); f.rect(15, hy + 4, 16, hy + 5, H)
        f.rect(12, hy, 13, hy + 3, streak, shade=False); f.p(14, hy + 4, streak, shade=False)
        f.rect(8, hy + 4, 15, hy + 4, H)                                           # 齐刘海
        f.rect(9, ty, 14, ly + 2, R["olive"])                                      # 绿围裙
        f.rect(10, ty + 4, 13, ty + 5, R["pine"], shade=False)                     # 围裙口袋
        f.p(7, ty + 1, R["asphalt"], shade=False); f.p(16, ty + 1, R["asphalt"], shade=False)  # 皮夹克高光
        f.rect(7, FEET - 3, 10, FEET - 2, R["brown_dk"]); f.rect(13, FEET - 3, 16, FEET - 2, R["brown_dk"])  # 靴筒
        if not pose.get("reach"):
            f.rect(19, ty + 6, 19, FEET - 4, R["red"], post=True)                   # 撬棍
            f.p(20, FEET - 4, R["red"], post=True); f.p(20, ty + 6, R["red"], post=True)
            f.p(19, ty + 5, R["skin_lt"], post=True)
    elif d == "up":
        f.rect(7, hy, 16, hy + 7, H); f.rect(9, hy + 1, 10, hy + 6, streak, shade=False)
        f.rect(11, ty + 1, 12, ly - 1, R["olive"], shade=False)                      # 围裙系带
        f.rect(4, ty + 6, 4, FEET - 4, R["red"], post=True)
    else:
        f.rect(13, hy + 4, 16, hy + 6, H); f.rect(9, hy, 11, hy + 3, streak, shade=False)
        f.rect(7, ty, 9, ly + 2, R["olive"])
        f.rect(12, ty + 6, 12, FEET - 4, R["red"], post=True)


ACC = {"ruth": acc_ruth, "sheriff_caldwell": acc_sheriff, "dr_fenn": acc_fenn, "lydia_chen": acc_lydia,
       "harvey_pike": acc_harvey, "gus_albright": acc_gus, "otis_miller": acc_otis, "marlene": acc_marlene}


def register():
    for n, spec in NPCS.items():
        gc.SPECS[n] = spec
        gc.ACC[n] = ACC[n]
        if n in MOODS:
            gc.MOOD[n] = MOODS[n]


def breathe(img):
    out = img.copy()
    top = img.crop((0, 0, FW, 26))
    out.paste((0, 0, 0, 0), (0, 0, FW, 27))
    out.alpha_composite(top, (0, 1))
    return out


def build_npc(name):
    sb = SheetBuilder(f"spr_{name}", FW, FH)
    hide = {"sheriff_caldwell": ("l", "r")}.get(name, ())
    for d in DIRS:
        a = gc.frame(name, d, hide_arm=hide if d == "down" else ())
        sb.anim(f"idle_{d}", [sb.add(a), sb.add(breathe(a))], 2)
    for d in DIRS:
        key = "side" if d in ("left", "right") else "front"
        ids = [sb.add(gc.frame(name, d, **p)) for p in gc.WALK[key]]
        sb.anim(f"walk_{d}", ids, 8)
    ids = [sb.add(gc.frame(name, "down", reach=1)), sb.add(gc.frame(name, "down", reach=2, bob=1)),
           sb.add(gc.frame(name, "down", reach=1))]
    sb.anim("interact_down", ids, 8, 0)
    if name == "sheriff_caldwell":
        ids = [sb.add(gc.frame(name, "down", action="folder_drop", af=i, hide_arm=("l",))) for i in range(2)]
        sb.anim("folder_drop_down", ids, 4, 0)
    if name == "gus_albright":
        ids = [sb.add(gc.frame(name, "down", action="wipe", af=i, hide_arm=("r",))) for i in range(2)]
        sb.anim("wipe_down", ids, 3, -1)
    if name == "lydia_chen":
        ids = [sb.add(gc.frame(name, "down", action="smoke", af=i)) for i in range(2)]
        sb.anim("smoke_down", ids, 2, -1)
    gc.apply_manual(sb)
    return sb


def build():
    register()
    entries = []
    with adult():
        for n in NPCS:
            sb = build_npc(n)
            entries.append(sb.write("sprites", origin=[0.5, 1.0], body={"x": 7, "y": 33, "w": 10, "h": 6},
                                    source="rig", note="NPC 只在现实层"))
    return entries
