"""一键生成全部资源 + manifest.json + 预览图。

用法（在项目根目录）：  python art/scripts/build_all.py
可重复运行：所有随机数都有固定种子，输出完全确定。
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from PIL import Image, ImageDraw  # noqa: E402

import gen_characters  # noqa: E402
import gen_extras  # noqa: E402
import gen_icons  # noqa: E402
import gen_monster  # noqa: E402
import gen_npcs  # noqa: E402
import gen_polish  # noqa: E402
import gen_portraits  # noqa: E402
import gen_tiles  # noqa: E402
import gen_tiles_ch1  # noqa: E402
import gen_ui  # noqa: E402
from pixlib import ART, ASSETS, REAL as R, DARK as D, hex2rgb, upscale  # noqa: E402

FORMAT_VERSION = 1


def load(entry):
    return Image.open(ASSETS / entry["file"]).convert("RGBA")


def frame(entry, i):
    sheet = load(entry)
    fw, fh, cols = entry["frame_width"], entry["frame_height"], entry["columns"]
    return sheet.crop(((i % cols) * fw, (i // cols) * fh, (i % cols + 1) * fw, (i // cols + 1) * fh))


def anim_first(entry, name):
    for a in entry["animations"]:
        if a["name"] == name:
            return frame(entry, a["frames"][0])
    raise KeyError(name)


def main():
    entries = []
    entries += gen_characters.build()
    entries += gen_monster.build()
    entries += gen_tiles.build()
    icon_entries, aliases = gen_icons.build()
    entries += icon_entries
    by = {e["key"]: e for e in entries}
    heads = {n: anim_first(by[f"spr_{n}"], "idle_down") for n in gen_characters.NAMES}
    entries += gen_ui.build(heads)
    # 以下是后加的资源：只往清单末尾追加，已有条目的顺序和帧号不变
    entries += gen_tiles_ch1.build()
    entries += gen_npcs.build()
    entries += gen_portraits.build()
    entries += gen_extras.build()
    entries += gen_polish.build()
    by = {e["key"]: e for e in entries}

    named = {}
    for key in ("icons_items", "ui_ability_icons"):
        for n, i in by[key]["frame_names"].items():
            named[n] = {"sheet": key, "frame": i}
    for short, full in aliases.items():
        named[short] = dict(named[full], alias_of=full)

    manifest = {
        "format_version": FORMAT_VERSION,
        "generated_by": "art/scripts/build_all.py",
        "base_path": "assets/",
        "native_resolution": [320, 180],
        "tile_size": 16,
        "assets": entries,
        "named_frames": named,
    }
    (ASSETS / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1),
                                          encoding="utf-8")
    previews(by)
    preview_group(by, [e["key"] for e in gen_tiles_ch1_entries(entries)], "preview_tiles_ch1.png", 3)
    preview_lineup(by, ["spr_" + n for n in gen_npcs.NPCS], "preview_npcs.png")
    preview_portraits(by, list(gen_portraits.CHARS), "preview_portraits.png")
    preview_extras(by)
    preview_polish(by)
    print(f"{len(entries)} assets, {sum(e.get('frame_count', 1) for e in entries)} frames")


# ---------------------------------------------------------------- 预览
def board(images, cols, pad=4, bg=(92, 84, 80, 255)):
    w = max(i.width for i in images); h = max(i.height for i in images)
    rows = (len(images) + cols - 1) // cols
    out = Image.new("RGBA", (cols * (w + pad) + pad, rows * (h + pad) + pad), bg)
    for k, im in enumerate(images):
        out.alpha_composite(im, (pad + (k % cols) * (w + pad), pad + (k // cols) * (h + pad)))
    return out


def stack(images, bg, pad=4):
    W = max(i.width for i in images) + pad * 2
    H = sum(i.height + pad for i in images) + pad
    out = Image.new("RGBA", (W, H), bg)
    y = pad
    for im in images:
        out.alpha_composite(im, (pad, y)); y += im.height + pad
    return out


def tile_of(by, key, name):
    e = by[key]
    return frame(e, e["frame_names"][name])


def scene(by, dark):
    sfx = "_dark" if dark else ""
    W, H = 320, 180
    img = Image.new("RGBA", (W, H))
    g, hs = f"tiles_common_ground{sfx}", f"tiles_common_house{sfx}"
    # 地面：上半人行道 + 下半柏油路 + 左下草地
    for ty in range(12):
        for tx in range(20):
            if ty < 3:
                n = "siding_red" if tx < 8 else "brick" if tx < 14 else "siding_cream"
                if ty == 0:
                    n = "roof_eave"
                if ty == 1 and tx in (2, 5, 10, 16, 18):
                    n = "window_lit" if tx == 10 else "window"
                if tx == 12 and ty >= 1:
                    n = "door_top" if ty == 1 else "door_bottom"
                key = hs
            elif ty < 6:
                n = "sidewalk_crack" if (tx * 7 + ty) % 9 == 0 else "sidewalk_a"
                key = g
            elif ty == 6:
                n, key = "curb_top", g
            elif ty < 9:
                n = "asphalt_line_h" if ty == 8 and tx % 2 == 0 else ("asphalt_b" if tx % 3 else "asphalt_a")
                key = g
            else:
                n = ["grass_a", "grass_b", "grass_leaves_a", "grass_c", "grass_leaves_b"][(tx + ty) % 5]
                if tx in (6, 7) and ty == 9:
                    n = "dirt_edge_grass_bottom"
                if tx == 14 and ty == 10:
                    n = "leaf_pile"
                key = g
            img.alpha_composite(tile_of(by, key, n), (tx * 16, ty * 16))
    if dark:
        moss = by["tiles_dark_photomoss"]
        for (x, y) in ((40, 70), (56, 70), (200, 120), (216, 136), (120, 160)):
            img.alpha_composite(frame(moss, 0), (x, y))
        img.alpha_composite(frame(by["tiles_dark_white_hole"], 0), (160 - 8, 0))
        img.alpha_composite(frame(by["tiles_dark_red_gate"], 0), (270, 60))
        img.alpha_composite(frame(by["tiles_dark_chalk_symbols"], by["tiles_dark_chalk_symbols"]["frame_names"]["sym_drop"]), (88, 22))
        img.alpha_composite(frame(by["tiles_dark_burn_mark"], by["tiles_dark_burn_mark"]["frame_names"]["sym_key_glow"]), (232, 22))
        img.alpha_composite(frame(by["tiles_dark_hanging_film"], 0), (296, 40))
        ash = by["fx_ash_fluff"]
        for k, (x, y) in enumerate(((30, 40), (150, 90), (250, 30), (300, 150), (90, 130), (190, 60))):
            img.alpha_composite(frame(ash, (k % 3) * 2), (x, y))
    # 角色：脚底对齐
    chars = [("theo", "walk_right", 0, 50, 84), ("june", "idle_down", 0, 82, 82),
             ("felix", "walk_left", 0, 112, 88), ("ezra", "idle_down", 0, 214, 92),
             ("wren", "idle_down", 0, 140, 60)]
    for n, an, fi, x, y in chars:
        e = by[f"spr_{n}{sfx}"]
        a = next(a for a in e["animations"] if a["name"] == an)
        img.alpha_composite(frame(e, a["frames"][fi]), (x, y))
    if dark:
        ai = by["spr_afterimage"]
        for an, x in (("wander_left", 168), ("focus_down", 244)):
            a = next(a for a in ai["animations"] if a["name"] == an)
            img.alpha_composite(frame(ai, a["frames"][-1]), (x, 66))
    fog = load(by[f"tiles_common_fog{sfx}"])
    for x in range(0, W, 64):
        img.alpha_composite(fog, (x, 116))
    # HUD
    img.alpha_composite(frame(by["ui_flashlight_battery"], 4 if not dark else 6), (4, 4))
    pp = by["ui_party_portraits"]
    for k, n in enumerate(("theo", "june", "felix")):
        x = W - 70 + k * 22
        img.alpha_composite(frame(pp, 1 if k == 0 else 0), (x, 3))
        img.alpha_composite(frame(pp, pp["frame_names"][f"head_{n}"]), (x, 3))
    dlg = load(by[f"ui_dialogue_box{sfx}"])
    img.alpha_composite(dlg, (4, H - dlg.height - 4))
    img.alpha_composite(load(by[f"ui_name_plate{sfx}"]), (10, H - dlg.height - 12))
    img.alpha_composite(frame(by["ui_interact_prompt"], 0), (86, 64))
    img.alpha_composite(frame(by["ui_mark_indicator"], 0), (218, 72))
    return img


def preview_concepts(by):
    """概念图 | 自动草稿 | 最终正面 | 最终侧面 | 最终背面（每个主角一行）。没有合影就跳过。"""
    lineup = ART / "concepts" / "lineup.png"
    if not lineup.exists():
        return
    import numpy as np
    import concept_to_pixel as cp
    img = Image.open(lineup).convert("RGB")
    fg = cp.remove_background(img, 40)
    spans = cp.split_people(fg, len(cp.ORDER))
    H = 256
    rows = []
    for name, (x0, x1) in zip(cp.ORDER, spans):
        ys = np.where(fg[:, x0:x1].any(axis=1))[0]
        crop = img.crop((x0, ys.min(), x1, ys.max() + 1)).convert("RGBA")
        m = Image.fromarray((fg[ys.min():ys.max() + 1, x0:x1] * 255).astype("uint8"))
        crop.putalpha(m)
        crop = crop.resize((round(crop.width * H / crop.height), H), Image.LANCZOS)
        cells = [crop]
        draft = ART / "concepts" / "out" / f"{name}_front.png"
        e = by[f"spr_{name}"]
        frames = [Image.open(draft).convert("RGBA")] if draft.exists() else []
        frames += [anim_first(e, "idle_down"), anim_first(e, "idle_left"), anim_first(e, "idle_up")]
        for f in frames:
            bg = Image.new("RGBA", f.size, (120, 108, 96, 255))
            bg.alpha_composite(f)
            cells.append(bg.resize((f.width * 8, f.height * 8), Image.NEAREST))
        W = sum(c.width + 8 for c in cells) + 8
        row = Image.new("RGBA", (W, H + 16), (52, 48, 52, 255))
        x = 8
        for c in cells:
            row.alpha_composite(c, (x, 8)); x += c.width + 8
        rows.append(row)
    W = max(r.width for r in rows)
    out = Image.new("RGBA", (W, sum(r.height for r in rows) + 18), (30, 28, 32, 255))
    ImageDraw.Draw(out).text((8, 3), "concept | auto draft | final front | final side (rig) | final back (rig)",
                             fill=(240, 230, 200, 255))
    y = 18
    for r in rows:
        out.alpha_composite(r, (0, y)); y += r.height
    out.save(ART / "preview_concept_compare.png")


def gen_tiles_ch1_entries(entries):
    keys = ("tiles_common_wall", "tiles_forest", "tiles_school", "tiles_noise_floor", "tiles_furniture",
            "tiles_fence", "tiles_backroom", "tiles_main_street", "tiles_forest_edge", "tiles_northridge",
            "fx_arcade_screens")
    return [e for e in entries if e["key"].replace("_dark", "") in keys]


def preview_lineup(by, keys, filename, scale=4):
    """每行一个角色：4 方向站立 + 朝下 / 朝左行走 + 特殊动作首帧，旁边放西奥做比例参照。"""
    theo = anim_first(by["spr_theo"], "idle_down")
    rows = []
    for k in keys:
        e = by[k]
        fr = [theo]
        for a in e["animations"]:
            if a["name"].startswith("idle_"):
                fr.append(frame(e, a["frames"][0]))
            elif a["name"] in ("walk_down", "walk_left"):
                fr += [frame(e, i) for i in a["frames"]]
            elif not a["name"].startswith("walk_"):
                fr.append(frame(e, a["frames"][-1]))
        H = max(f.height for f in fr)
        row = Image.new("RGBA", (sum(f.width + 2 for f in fr) + 2, H + 2), (120, 108, 96, 255))
        x = 2
        for f in fr:
            row.alpha_composite(f, (x, H + 1 - f.height)); x += f.width + 2
        rows.append(label(row, k))
    upscale(stack(rows, (30, 28, 32, 255)), scale).save(ART / filename)


def preview_portraits(by, keys, filename, scale=3):
    """头像总览：每个角色一行全部表情，最后一列放进对话框里看实际效果。"""
    rows = []
    dlg = load(by["ui_dialogue_box"])
    for k in keys:
        e = by[k]
        fr = [frame(e, i) for i in range(e["frame_count"])]
        row = Image.new("RGBA", (5 * 50 + dlg.width // 2 + 8, 52), (120, 108, 96, 255))
        for i, f in enumerate(fr):
            row.alpha_composite(f, (2 + i * 50, 2))
        box = dlg.crop((0, 0, dlg.width // 2, dlg.height))
        row.alpha_composite(box, (5 * 50 + 4, 0))
        row.alpha_composite(fr[0], (5 * 50 + 8, 4))
        rows.append(label(row, k + ": " + " / ".join(e["frame_names"])))
    upscale(stack(rows, (30, 28, 32, 255)), scale).save(ART / filename)


def preview_extras(by):
    """照片放进宝丽来边框、守卫剪影放在暗面雾里、躲藏提示、取景框缩略。"""
    frame_img = load(by["ui_clue_photo_frame"])
    pa = by["ui_clue_photo_frame"]["photo_area"]
    cells = []
    keys = [e for e in by if e.startswith("photo_") and by[e]["type"] == "image"]
    photos = [load(by[k]) for k in keys] + [frame(by["photo_prologue_print"], i) for i in range(3)]
    for ph in photos:
        c = Image.new("RGBA", frame_img.size, (0, 0, 0, 0))
        c.alpha_composite(ph, (pa["x"], pa["y"]))
        c.alpha_composite(frame_img)
        cells.append(c)
    row1 = board(cells, 5, bg=hex2rgb(R["tan"]) + (255,))
    fog = load(by["tiles_common_fog_dark"])
    g = Image.new("RGBA", (4 * 70, 100), hex2rgb(D["pale"]) + (255,))
    for i in range(4):
        g.alpha_composite(frame(by["spr_guardian_silhouette"], i), (i * 70 + 3, 2))
    for x in range(0, g.width, 64):
        for y in range(0, g.height, 64):
            g.alpha_composite(fog, (x, y))
    misc = [frame(by["ui_stealth_hide_hint"], 0), frame(by["ui_stealth_hide_hint"], 1)]
    vf = frame(by["ui_camera_viewfinder"], 0)
    bgv = Image.new("RGBA", vf.size, (90, 84, 80, 255)); bgv.alpha_composite(vf)
    parts = [label(row1, "photos in ui_clue_photo_frame"), label(g, "spr_guardian_silhouette (with dark fog)"),
             label(board(misc, 2), "ui_stealth_hide_hint"),
             label(bgv.resize((160, 90), Image.NEAREST), "ui_camera_viewfinder"),
             label(load(by["ui_chapter_end"]).resize((160, 90), Image.NEAREST), "ui_chapter_end")]
    upscale(stack(parts, (30, 28, 32, 255)), 3).save(ART / "preview_extras.png")


def preview_polish(by):
    """2026-11-29 打磨批次：地面过渡（图集 + 自动铺示例）、室内门、躲柜过场、手指特写、标题字。"""
    warm = (120, 108, 96, 255)
    cold = hex2rgb(D["slate_dk"]) + (255,)
    parts = [sheet_img(by, "tiles_ground_trans", warm), sheet_img(by, "tiles_ground_trans_dark", cold)]
    demo = Image.new("RGBA", (gen_polish.autotile_demo().width * 2 + 8, gen_polish.autotile_demo().height), (30, 28, 32, 255))
    demo.alpha_composite(gen_polish.autotile_demo(False), (0, 0))
    demo.alpha_composite(gen_polish.autotile_demo(True), (demo.width // 2 + 4, 0))
    parts.append(label(demo, "autotile demo (gen_polish.pick_trans): real | dark"))
    wall = hex2rgb(R["cream"]) + (255,)
    for k, bg in (("spr_door_interior", wall), ("spr_door_interior_dark", hex2rgb(D["slate_dk"]) + (255,)),
                  ("spr_locker_hide", wall), ("spr_locker_hide_dark", hex2rgb(D["slate_dk"]) + (255,))):
        e = by[k]
        fr = [frame(e, i) for i in range(e["frame_count"])]
        parts.append(label(board(fr, len(fr), pad=2, bg=bg), k + ": " + " ".join(e["frame_names"])))
    for k in ("fx_closeup_finger_theo", "fx_closeup_finger_ezra"):
        e = by[k]
        parts.append(label(board([frame(e, i) for i in range(e["frame_count"])], 4, pad=2), k))
    lg = by["ui_title_logo"]
    parts.append(label(board([frame(lg, 0), frame(lg, 1)], 2, pad=2, bg=hex2rgb(R["navy"]) + (255,)),
                       "ui_title_logo: real | dark"))
    upscale(stack(parts, (30, 28, 32, 255)), 3).save(ART / "preview_polish.png")
    # 标题卡单独一张（3 倍）
    upscale(load(by["ui_title_card"]), 3).save(ART / "preview_title_card.png")


def preview_group(by, keys, filename, scale=2):
    """一组精灵表的总览：现实版暖底、暗面版冷底。"""
    warm = (120, 108, 96, 255)
    cold = hex2rgb(D["slate_dk"]) + (255,)
    parts = [sheet_img(by, k, cold if k.endswith("_dark") or by[k].get("layer") == "dark" else warm) for k in keys]
    upscale(stack(parts, (30, 28, 32, 255)), scale).save(ART / filename)


def label(img, text):
    out = Image.new("RGBA", (img.width, img.height + 12), (40, 36, 40, 255))
    out.alpha_composite(img, (0, 12))
    ImageDraw.Draw(out).text((3, 1), text, fill=(240, 230, 200, 255))
    return out


def sheet_img(by, key, bg):
    im = load(by[key])
    out = Image.new("RGBA", im.size, bg)
    out.alpha_composite(im)
    return label(out, key)


def previews(by):
    warm = (120, 108, 96, 255)
    cold = hex2rgb(D["sand"]) + (255,)
    # 1. 角色
    parts = []
    for n in gen_characters.NAMES:
        parts.append(sheet_img(by, f"spr_{n}", warm))
        parts.append(sheet_img(by, f"spr_{n}_dark", cold))
    parts.append(sheet_img(by, "spr_ezra_trapped", hex2rgb(D["slate"]) + (255,)))
    upscale(stack(parts, (30, 28, 32, 255)), 2).save(ART / "preview_characters.png")
    # 2. 叠影
    upscale(stack([sheet_img(by, "spr_afterimage", cold),
                   sheet_img(by, "spr_afterimage", hex2rgb(D["slate_dk"]) + (255,))],
                  (30, 28, 32, 255)), 2).save(ART / "preview_afterimage.png")
    # 3. 瓦片
    keys = ["tiles_common_ground", "tiles_common_ground_dark", "tiles_common_house",
            "tiles_common_house_dark", "tiles_common_interior", "tiles_common_interior_dark",
            "tiles_dark_photomoss", "tiles_dark_hanging_film", "tiles_dark_white_hole",
            "tiles_dark_red_gate", "tiles_dark_chalk_symbols", "tiles_dark_burn_mark", "fx_ash_fluff"]
    upscale(stack([sheet_img(by, k, hex2rgb(D["slate_dk"]) + (255,) if "dark" in k or k.startswith("fx") else warm)
                   for k in keys], (30, 28, 32, 255)), 3).save(ART / "preview_tiles.png")
    # 4. UI + 图标
    small = ["icons_items", "ui_ability_icons", "ui_choice_cursor", "ui_flashlight_battery",
             "ui_party_portraits", "ui_mark_indicator", "ui_interact_prompt", "ui_d20_roll",
             "ui_digits", "ui_clue_string", "ui_name_plate", "ui_name_plate_dark",
             "ui_clue_card", "ui_clue_photo_frame", "ui_deduction_card"]
    big = ["ui_dialogue_box", "ui_dialogue_box_dark", "ui_walkie_talkie_overlay", "ui_legend_page"]
    upscale(stack([sheet_img(by, k, warm) for k in small + big], (30, 28, 32, 255)), 2).save(
        ART / "preview_ui.png")
    full = ["ui_clueboard_bg", "ui_title_card"]
    upscale(stack([sheet_img(by, k, warm) for k in full] +
                  [label(frame(by["ui_caught_whiteout"], 0), "ui_caught_whiteout")],
                  (30, 28, 32, 255)), 2).save(ART / "preview_ui_fullscreen.png")
    # 4b. 侧向行走逐帧放大 + 循环 GIF
    rows, gif = [], []
    for n in gen_characters.NAMES:
        for sfx, bg in (("", warm), ("_dark", cold)):
            e = by[f"spr_{n}{sfx}"]
            fr = []
            for an in ("walk_left", "walk_right", "run_left", "sneak_left"):
                a = next(a for a in e["animations"] if a["name"] == an)
                fr += [frame(e, i) for i in a["frames"]]
            rows.append(label(board(fr, len(fr), pad=2, bg=bg), f"spr_{n}{sfx}: walk_left | walk_right | run_left | sneak_left"))
    upscale(stack(rows, (30, 28, 32, 255)), 4).save(ART / "preview_walk_side.png")
    for k in range(8):  # 两个循环
        cells = []
        for n in gen_characters.NAMES:
            for sfx, bg in (("", warm), ("_dark", cold)):
                e = by[f"spr_{n}{sfx}"]
                a = next(a for a in e["animations"] if a["name"] == "walk_left")
                c = Image.new("RGBA", (28, 34), bg)
                c.alpha_composite(frame(e, a["frames"][k % 4]), (2, 1))
                cells.append(c)
        gif.append(upscale(board(cells, 10, pad=0), 4).convert("P", palette=Image.ADAPTIVE))
    gif[0].save(ART / "preview_walk_side.gif", save_all=True, append_images=gif[1:],
                duration=125, loop=0, disposal=2)
    preview_concepts(by)
    # 5. 320×180 合成场景（原生尺寸 + 3 倍）
    for dark in (False, True):
        s = scene(by, dark)
        name = "preview_scene_dark" if dark else "preview_scene_real"
        s.save(ART / f"{name}_1x.png")
        upscale(s, 3).save(ART / f"{name}.png")


if __name__ == "__main__":
    main()
