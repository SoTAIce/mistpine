"""极简 CDP 驱动：python cdp.py eval "<js>" | shot <file> | rec <dir> <frames> "<每帧 js>" [start_index]
Chromium 需已用 --remote-debugging-port=9333 启动。"""
import asyncio, base64, json, os, sys, urllib.request
import websockets

PORT = 9333

def page_ws():
    tabs = json.load(urllib.request.urlopen(f'http://127.0.0.1:{PORT}/json'))
    for t in tabs:
        if t.get('type') == 'page':
            return t['webSocketDebuggerUrl']
    raise SystemExit('no page')

class C:
    def __init__(self, ws): self.ws, self.i = ws, 0
    async def call(self, method, **params):
        self.i += 1; my = self.i
        await self.ws.send(json.dumps({'id': my, 'method': method, 'params': params}))
        while True:
            m = json.loads(await self.ws.recv())
            if m.get('id') == my:
                if 'error' in m: raise RuntimeError(m['error'])
                return m['result']
    async def ev(self, js):
        r = await self.call('Runtime.evaluate', expression=f'(async()=>{{ {js} }})()', awaitPromise=True, returnByValue=True)
        if 'exceptionDetails' in r: raise RuntimeError(json.dumps(r['exceptionDetails'])[:800])
        return r['result'].get('value')
    async def shot(self, path, fmt='jpeg'):
        r = await self.call('Page.captureScreenshot', format=fmt, quality=92, captureBeyondViewport=False)
        open(path, 'wb').write(base64.b64decode(r['data']))

async def main():
    async with websockets.connect(page_ws(), max_size=64 * 1024 * 1024) as ws:
        c = C(ws)
        cmd = sys.argv[1]
        if cmd == 'eval':
            print(json.dumps(await c.ev(sys.argv[2]), ensure_ascii=False))
        elif cmd == 'nav':
            await c.call('Emulation.setDeviceMetricsOverride', width=1920, height=1080, deviceScaleFactor=1, mobile=False)
            await c.call('Page.navigate', url=sys.argv[2])
        elif cmd == 'shot':
            await c.shot(sys.argv[2], 'png' if sys.argv[2].endswith('.png') else 'jpeg')
        elif cmd == 'rec':
            d, n, js = sys.argv[2], int(sys.argv[3]), sys.argv[4]
            start = int(sys.argv[5]) if len(sys.argv) > 5 else 0
            os.makedirs(d, exist_ok=True)
            for k in range(start, start + n):
                stop = await c.ev(js.replace('__F__', str(k)))
                await c.shot(os.path.join(d, f'{k:05d}.jpg'))
                if stop == 'stop': print('stopped at', k); break
            print('done')

asyncio.run(main())
