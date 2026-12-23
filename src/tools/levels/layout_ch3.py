"""第三章第二批三张图的布局色块图（给美术对碰撞用）。先 build_ch3.mjs，再：
    python src/tools/levels/layout_ch3.py
红 = 碰撞；绿 = 可走；黄 = 门 / 灯 / 出口 / 座位。紫 = 现在可走、但第三批会放实心对象的格。
输出到 docs/levels/ch3_b2_layout/。需要 Pillow。
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
DATA = ROOT / 'src' / 'data' / 'maps' / 'ch3'
OUT = ROOT / 'docs' / 'levels' / 'ch3_b2_layout'

S = 24          # 每格像素
M = 28          # 坐标留白
RED, GREEN, YELLOW, PURPLE = (196, 62, 56), (84, 150, 92), (240, 204, 60), (150, 96, 190)
VOID = (70, 30, 30)

# 第三批才放的实心对象（本批 JSON 里没有）
LATER = {('map_tower_pool', 'dark'): [
    (9, 14), (9, 16), (38, 14), (38, 16), (23, 5), (25, 5), (23, 26), (25, 26),  # 壁龛躲藏点
    (22, 14),                                                                    # 吊钩（噪声物件）
]}


def font(size):
    for name in ('msyh.ttc', 'simhei.ttf', 'arial.ttf'):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()


F_SMALL, F_MARK, F_TITLE = font(10), font(12), font(15)

# 黄色格：对象 id / 触发器 id → 短标签
LABEL = {
    'door_pump_key': '钥匙门', 'door_archive_reader': '读卡门/出口', 'col_tunnel_pump_door': '钥匙门',
    'col_tunnel_archive_door': '读卡门/出口', 'exit_tunnel_to_outskirts_pump': '出口·泵房', 'exit_tunnel_to_archive': '读卡门/出口',
    'exit_archive_to_tunnel': '出口·隧道', 'exit_archive_to_pool': '门·去池厅', 'door_archive_to_pool': '门·去池厅',
    'col_archive_pool_door': '门·去池厅', 'exit_pool_to_archive': '西门/出口', 'col_pool_west_door': '西门/出口',
    'col_pool_service_door': '检修门', 'door_pool_service': '检修门', 'door_boiler': '锁门', 'door_dead_end': '锁门',
    'door_annex': '锁门', 'seat_goal_tunnel_1': '座1', 'seat_goal_tunnel_2': '座2', 'seat_goal_pool': '主座',
    'lamp_red_gate_pool': '红灯', 'exposure_lamp_pool': '曝光灯', 'lamp_pool_gallery': '廊灯',
}


def objects_of(m):
    for layer in m['layers']:
        if layer['type'] == 'objectgroup':
            yield layer['name'], layer['objects']


def props(o):
    return {p['name']: p['value'] for p in o.get('properties', [])}


def load(map_id):
    m = json.loads((DATA / f'{map_id}.json').read_text(encoding='utf8'))
    W, H, ts = m['width'], m['height'], m['tilewidth']
    tiles = {l['name']: l['data'] for l in m['layers'] if l['type'] == 'tilelayer'}
    objs, trigs = [], []
    for _, lst in objects_of(m):
        for o in lst:
            p = {**props(o), 'type': o.get('type') or o.get('class'), 'name': o.get('name')}
            p['id'] = p.get('id') or p.get('cp_id') or p.get('spawn_id') or p['name']
            x0, y0 = int(o['x'] // ts), int(o['y'] // ts)
            if o.get('width') and o.get('height') and not o.get('point'):
                p['cells'] = [(x, y) for y in range(y0, y0 + int(o['height'] // ts))
                              for x in range(x0, x0 + int(o['width'] // ts))]
                trigs.append(p)
            else:
                p['cells'] = [(x0, y0)]
                objs.append(p)
    return W, H, tiles, objs, trigs


def in_layer(o, lk):
    return o.get('layer', 'both') in ('both', lk)


def draw(map_id, lk, title):
    W, H, tiles, objs, trigs = load(map_id)
    col = tiles[f'{lk}_collision']
    solid = {(i % W, i // W) for i, v in enumerate(col) if v}
    for o in objs:
        if in_layer(o, lk) and o['type'] in ('hide_spot', 'noise_target'):   # 人物是精灵，不算背景碰撞
            solid.update(o['cells'])

    yellow = {}     # cell -> (label, blocked)
    for t in trigs:
        if in_layer(t, lk) and t['type'] in ('blocker', 'exit'):
            for c in t['cells']:
                # 带 requires_flag 的 blocker 是事后才关的门，进图时不挡
                blocked = (t['type'] == 'blocker' and not t.get('requires_flag')) or (yellow.get(c, ('', False))[1])
                yellow[c] = (LABEL.get(t['id'], ''), blocked)
    for o in objs:
        if not in_layer(o, lk):
            continue
        t = o['type']
        is_door = t in ('door', 'door_locked', 'door_pry') or (t == 'device' and o.get('device_type') == 'card_reader')
        is_lamp = (t == 'lamp' and not o.get('ambient') and o.get('variant') != 'ambient') or t == 'exposure_lamp'
        if is_door or is_lamp or t in ('gate', 'seat_goal'):
            c = o['cells'][0]
            label = LABEL.get(o['id'], '')
            if not label and t == 'lamp':
                label = '应急灯' if 'emergency' in o['id'] else '顶灯'
            if o.get('variant') == 'red_lamp':
                label = f"红灯{o.get('section', '')}" if map_id == 'map_station_tunnel' else '红灯'
            blocked = yellow.get(c, ('', False))[1] or c in solid
            yellow[c] = (label or yellow.get(c, ('', False))[0], blocked)

    later = set(LATER.get((map_id, lk), []))
    img = Image.new('RGB', (M + W * S + 2, M + H * S + 30), (24, 24, 28))
    d = ImageDraw.Draw(img)
    for y in range(H):
        for x in range(W):
            x0, y0 = M + x * S, M + y * S
            color = RED if (x, y) in solid else GREEN
            if (x, y) in later:
                color = PURPLE
            if (x, y) in yellow:
                color = YELLOW
            d.rectangle([x0, y0, x0 + S - 1, y0 + S - 1], fill=color, outline=(30, 30, 34))
            # 黄格里仍然挡路的（关着的门、盖在实心格上的灯）画红框
            if (x, y) in yellow and (yellow[(x, y)][1] or (x, y) in solid):
                d.rectangle([x0 + 1, y0 + 1, x0 + S - 2, y0 + S - 2], outline=RED, width=3)
    # 坐标
    for x in range(W):
        d.text((M + x * S + S / 2, M - 8), str(x), font=F_SMALL, fill=(220, 220, 220), anchor='mm')
    for y in range(H):
        d.text((M - 10, M + y * S + S / 2), str(y), font=F_SMALL, fill=(220, 220, 220), anchor='mm')
    for i in range(0, W + 1, 5):
        d.line([(M + i * S, M), (M + i * S, M + H * S)], fill=(230, 230, 230), width=1)
    for j in range(0, H + 1, 5):
        d.line([(M, M + j * S), (M + W * S, M + j * S)], fill=(230, 230, 230), width=1)
    # 标签：同名的一组只写一次
    groups = {}
    for c, (label, _) in yellow.items():
        if label:
            groups.setdefault((label, c if label in ('应急灯', '顶灯') else None), []).append(c)
    for (label, _), cells in groups.items():
        cx = M + (sum(c[0] for c in cells) / len(cells) + 0.5) * S
        cy = M + (sum(c[1] for c in cells) / len(cells) + 0.5) * S
        box = d.textbbox((cx, cy), label, font=F_MARK, anchor='mm')
        half = (box[2] - box[0]) / 2
        cx = min(max(cx, M + half + 2), M + W * S - half - 2)
        box = d.textbbox((cx, cy), label, font=F_MARK, anchor='mm')
        d.rectangle([box[0] - 2, box[1] - 1, box[2] + 2, box[3] + 1], fill=(20, 20, 20))
        d.text((cx, cy), label, font=F_MARK, fill=(255, 236, 150), anchor='mm')
    note = '红=碰撞  绿=可走  黄=门/灯/出口/座位（红框=现在挡路）' + ('  紫=第三批会放实心对象' if later else '')
    d.text((M, M + H * S + 15), f'{title}　{W}×{H}　{note}', font=F_TITLE if img.width > 800 else F_MARK, fill=(235, 235, 235), anchor='lm')
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f'{map_id}_{lk}.png'
    img.save(path)
    print('写出', path.relative_to(ROOT), img.size)


draw('map_station_tunnel', 'real', 'map_station_tunnel 现实层')
draw('map_station_tunnel', 'dark', 'map_station_tunnel 暗面层')
draw('map_station_archive', 'real', 'map_station_archive 现实层（暗面是克隆，不可玩）')
draw('map_tower_pool', 'real', 'map_tower_pool 现实层')
draw('map_tower_pool', 'dark', 'map_tower_pool 暗面层')
