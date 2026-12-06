"""引擎内预告片逐帧导出（docs/marketing/trailer_design.md §11.4）。

流程：vite preview（生产构建）→ 无头 Chromium（CDP）打开 ?trailer=...&capture=1 → 每帧 window.__trailer.frame(n) 推进一帧
→ Page.captureScreenshot 截整页 PNG（含 DOM 字卡和对白框）→ 写 trailer_cues.json → ffmpeg 编成 H.264。

用法（在仓库根目录）：
  npm run build
  python tools/trailer_video/render_engine.py --mode main --tl demo --out out/trailer_demo
  python tools/trailer_video/render_engine.py --mode vertical --tl demo --out out/trailer_demo_v --audio mix.wav
选项：
  --url URL        已经开着的服务器（默认自己起 vite preview，端口 5196）
  --frames A:B     只录 A..B-1 帧（调镜头用；帧内容和整段录时一样）
  --gpu            用显卡渲染（快，但不同机器可能有细微差别）；默认 SwiftShader 软件渲染，逐像素可复现
  --no-video       只出 PNG 和 cues
同一时间轴、同一参数，两次输出的 PNG 逐像素一致（--check 会录两遍前 N 帧对比）。
依赖：pip install websockets imageio-ffmpeg；Chromium 用 Playwright 自带的（或 --chrome 指定）。
"""
import argparse, asyncio, base64, glob, hashlib, json, os, shutil, socket, subprocess, sys, tempfile, time, urllib.request

import websockets

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))


def find_chrome(explicit):
    if explicit:
        return explicit
    base = os.path.expanduser('~/AppData/Local/ms-playwright')
    for pat in ['chromium-*/chrome-win64/chrome.exe', 'chromium-*/chrome-win/chrome.exe', 'chromium-*/chrome-linux/chrome', 'chromium-*/chrome-mac/Chromium.app/Contents/MacOS/Chromium']:
        hits = sorted(glob.glob(os.path.join(base, pat)))
        if hits:
            return hits[-1]
    for c in [r'C:\Program Files\Google\Chrome\Application\chrome.exe', '/usr/bin/chromium', '/usr/bin/google-chrome']:
        if os.path.exists(c):
            return c
    raise SystemExit('找不到 Chromium：用 --chrome 指定')


def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p


def wait_http(url, timeout=60):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            urllib.request.urlopen(url, timeout=2); return
        except Exception:
            time.sleep(0.3)
    raise SystemExit(f'等不到 {url}')


class Cdp:
    def __init__(self, ws):
        self.ws, self.i = ws, 0

    async def call(self, method, **params):
        self.i += 1; my = self.i
        await self.ws.send(json.dumps({'id': my, 'method': method, 'params': params}))
        while True:
            m = json.loads(await self.ws.recv())
            if m.get('id') == my:
                if 'error' in m:
                    raise RuntimeError(f'{method}: {m["error"]}')
                return m['result']

    async def ev(self, js):
        r = await self.call('Runtime.evaluate', expression=f'(async()=>{{ {js} }})()', awaitPromise=True, returnByValue=True)
        if 'exceptionDetails' in r:
            raise RuntimeError(json.dumps(r['exceptionDetails'], ensure_ascii=False)[:800])
        return r['result'].get('value')


async def record(args, url, outdir, frames_range, w, h, port):
    tabs = json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json'))
    ws_url = next(t['webSocketDebuggerUrl'] for t in tabs if t.get('type') == 'page')
    async with websockets.connect(ws_url, max_size=256 * 1024 * 1024) as ws:
        c = Cdp(ws)
        await c.call('Page.enable')
        await c.call('Runtime.enable')
        await c.call('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=False)
        await c.call('Page.navigate', url=url)
        t0 = time.time()
        while True:
            st = await c.ev('const t = window.__trailer; return t ? { ready: t.ready, error: t.error || null } : null;')
            if st and st.get('error'):
                raise SystemExit('预告片模式出错：' + st['error'])
            if st and st.get('ready'):
                break
            if time.time() - t0 > 600:
                raise SystemExit('等了 600 秒 __trailer 还没就绪')
            if int(time.time() - t0) % 15 == 0:
                dbg = await c.ev("const g = window.game; const s = g && g.scene && g.scene.getScene('game'); return { game: !!g, scene: s ? s.sys.settings.status : null, boot: (document.querySelector('.bl-pct') || {}).textContent || '', tip: (document.querySelector('.bl-tip') || {}).textContent || '' };")
                print('  等待加载…', dbg, flush=True)
            await asyncio.sleep(1)
        info = await c.ev('return window.__trailer.info();')
        cues = await c.ev('return window.__trailer.cues();')
        os.makedirs(outdir, exist_ok=True)
        with open(os.path.join(outdir, 'trailer_cues.json'), 'w', encoding='utf-8') as f:
            json.dump(cues, f, ensure_ascii=False, indent=1)
        a, b = frames_range or (0, info['frames'])
        b = min(b, info['frames'])
        print(f"[render] {info['id']} {info['canvas']} {w}x{h}，帧 {a}..{b - 1}（共 {info['frames']}），cue {len(cues['cues'])} 个", flush=True)
        t1 = time.time()
        for k in range(0, b):
            await c.ev(f'return await window.__trailer.frame({k});')
            if k < a:
                continue
            r = await c.call('Page.captureScreenshot', format='png', captureBeyondViewport=False, fromSurface=True)
            with open(os.path.join(outdir, f'{k:05d}.png'), 'wb') as f:
                f.write(base64.b64decode(r['data']))
            if (k - a) % 30 == 0:
                el = time.time() - t1
                print(f'  帧 {k}  {(k - a + 1) / max(el, 1e-6):.1f} 帧/秒', flush=True)
        return info


def encode(outdir, fps, a, out_mp4, audio, w, h):
    import imageio_ffmpeg
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [ff, '-y', '-framerate', str(fps), '-start_number', str(a), '-i', os.path.join(outdir, '%05d.png')]
    if audio:
        cmd += ['-i', audio, '-c:a', 'aac', '-b:a', '256k', '-shortest']
    cmd += ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-b:v', '9M', '-maxrate', '12M', '-bufsize', '18M', '-preset', 'slow', '-vf', f'scale={w}:{h}:flags=lanczos', '-r', str(fps), out_mp4]
    print('[ffmpeg]', ' '.join(cmd), flush=True)
    subprocess.run(cmd, check=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--mode', default='main', choices=['main', 'vertical'])
    ap.add_argument('--tl', default=None, help='时间轴名（timeline_<名>.ts），默认按 mode')
    ap.add_argument('--out', default=os.path.join(ROOT, 'out', 'trailer'))
    ap.add_argument('--url', default=None)
    ap.add_argument('--chrome', default=None)
    ap.add_argument('--frames', default=None)
    ap.add_argument('--audio', default=None)
    ap.add_argument('--gpu', action='store_true')
    ap.add_argument('--no-video', action='store_true')
    ap.add_argument('--check', type=int, default=0, help='可复现性检查：录两遍前 N 帧，比较 PNG 哈希')
    args = ap.parse_args()

    w, h = (1080, 1920) if args.mode == 'vertical' else (1920, 1080)
    procs = []
    try:
        base = args.url
        if not base:
            if not os.path.exists(os.path.join(ROOT, 'dist', 'index.html')):
                raise SystemExit('没有 dist/：先 npm run build')
            vp = free_port()
            npx = 'npx.cmd' if os.name == 'nt' else 'npx'
            procs.append(subprocess.Popen([npx, 'vite', 'preview', '--port', str(vp), '--strictPort'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
            base = f'http://127.0.0.1:{vp}/'
            wait_http(base)
        q = f'trailer={args.mode}&capture=1&lowres=0' + (f'&tl={args.tl}' if args.tl else '')
        url = base + ('&' if '?' in base else '?') + q

        def launch():
            port = free_port()
            prof = tempfile.mkdtemp(prefix='trailer_chrome_')
            flags = [find_chrome(args.chrome), '--headless=new', f'--remote-debugging-port={port}', f'--user-data-dir={prof}', f'--window-size={w},{h}',
                     '--hide-scrollbars', '--mute-audio', '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling',
                     '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--force-device-scale-factor=1', '--force-color-profile=srgb', 'about:blank']
            if not args.gpu:
                flags[1:1] = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
            p = subprocess.Popen(flags, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            procs.append(p)
            wait_http(f'http://127.0.0.1:{port}/json/version')
            return p, port, prof

        fr = tuple(int(x) for x in args.frames.split(':')) if args.frames else None
        if args.check:
            hashes = []
            for run in range(2):
                p, port, prof = launch()
                d = os.path.join(args.out, f'_check{run}')
                shutil.rmtree(d, ignore_errors=True)
                asyncio.run(record(args, url, d, (0, args.check), w, h, port))
                p.kill(); procs.remove(p)
                hashes.append([hashlib.sha1(open(f, 'rb').read()).hexdigest() for f in sorted(glob.glob(os.path.join(d, '*.png')))])
            diff = [i for i, (x, y) in enumerate(zip(*hashes)) if x != y]
            print('[check] 两遍逐像素一致' if not diff and len(hashes[0]) == len(hashes[1]) else f'[check] 不一致的帧：{diff[:20]}')
            sys.exit(1 if diff else 0)

        p, port, prof = launch()
        info = asyncio.run(record(args, url, args.out, fr, w, h, port))
        if not args.no_video:
            name = os.path.join(args.out, f"{info['id']}.mp4")
            encode(args.out, info['fps'], fr[0] if fr else 0, name, args.audio, w, h)
            print('[done]', name)
    finally:
        for p in procs:
            try:
                if os.name == 'nt':
                    subprocess.run(['taskkill', '/F', '/T', '/PID', str(p.pid)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                else:
                    p.kill()
            except Exception:
                pass


if __name__ == '__main__':
    main()
