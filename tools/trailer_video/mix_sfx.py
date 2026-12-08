"""把游戏音效按时间轴的 cue 叠到预告片音乐上，输出混好的 WAV（给 render_engine.py --audio 用）。
用法：python tools/trailer_video/mix_sfx.py main|vertical out.wav
cue 时间取 docs/marketing/trailer_cues_draft.json（export_cues.ts 导出，和引擎帧号一致）。
每个音效在所在镜头结束时淡出（镜头之间是硬切，声音也跟着切）。敲门音乐里已有，不再叠。"""
import json, os, sys, wave
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
AU = os.path.join(ROOT, 'art', 'marketing', 'audio')
SR = 48000
# cue 名 → (音效文件, 增益)
MAP = {
    'shutter': ('sfx_shutter', 0.7), 'film_advance': ('sfx_film_flap', 0.35), 'film_runout': ('sfx_film_flap', 0.5),
    'developer_liquid': ('sfx_develop_water', 0.5), 'cross_whoosh': ('sfx_portal', 0.6), 'water_touch': ('sfx_develop_water', 0.35),
    'bike_bell': ('sfx_bike_bell_brake', 0.6), 'arcade_blips': ('sfx_arcade', 0.45), 'dial_keys': ('sfx_dial', 0.5),
    'd20_roll': ('sfx_dice', 0.6), 'flashlight_off': ('sfx_flashlight', 0.6), 'ring_low': ('sfx_sonar_ring', 0.5),
    'afterimage_reel': ('sfx_afterimage_hum', 0.35), 'afterimage_reel_loud': ('sfx_afterimage_hum', 0.6), 'film_whir': ('sfx_afterimage_hum', 0.3),
    'radio_static': ('sfx_walkie_static', 0.5), 'footsteps_soft': ('sfx_footsteps_sneak', 0.4), 'footsteps_run': ('sfx_footsteps_sneak', 0.5),
    'heartbeat': ('sfx_heartbeat', 0.7), 'impact_hit': ('sfx_screech', 0.35), 'door_open_rain': ('sfx_rain_door', 0.6),
    'wind': ('sfx_projector_loop', 0.25),
    # 主线版（§12）新增
    'turn_sting': ('sfx_screech', 0.3), 'white_flash': ('sfx_screech', 0.45), 'film_reveal': ('sfx_afterimage_hum', 0.4),
    'burn_rise': ('sfx_portal', 0.4), 'locker_slam': ('sfx_flashlight', 0.5), 'focus_hiss': ('sfx_flashlight', 0.4),
}

def read(name):
    with wave.open(os.path.join(AU, name + '.wav')) as w:
        assert w.getframerate() == SR, name
        a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        a = a.reshape(-1, w.getnchannels())
        return a if a.shape[1] == 2 else np.repeat(a, 2, 1)

def main(mode, out):
    sheet = json.load(open(os.path.join(ROOT, 'docs', 'marketing', 'trailer_cues_draft.json'), encoding='utf-8'))[mode]
    mus = read('mus_trailer_60s' if mode == 'main' else 'mus_trailer_25s_vertical')
    total = int(sheet['frames'] / sheet['fps'] * SR)
    mix = np.zeros((total, 2), np.float32); mix[: min(total, len(mus))] += mus[:total]
    starts = [s['at'] for s in sheet['shots']] + [sheet['frames'] / sheet['fps']]
    used = []
    for c in sheet['cues']:
        if c['name'] not in MAP: continue
        f, g = MAP[c['name']]
        sig = read(f) * g
        i = int(c['sec'] * SR)
        end = next(x for x in starts if x > c['sec'] + 1e-6)  # 所在镜头结束
        j = min(total, i + len(sig), int(end * SR))
        n = j - i
        if n <= 0: continue
        seg = sig[:n].copy()
        fade = min(n, int(0.03 * SR)); seg[-fade:] *= np.linspace(1, 0, fade)[:, None]
        mix[i:j] += seg
        used.append(f"{c['sec']:6.2f} {c['name']} → {f}")
    peak = np.abs(mix).max()
    if peak > 0.98: mix *= 0.98 / peak
    with wave.open(out, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype(np.int16).tobytes())
    print(f'{len(used)} 个音效，峰值 {peak:.2f} → {out}')

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
