const { chromium } = require('playwright');
const http = require('http');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const logs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(process.argv[2] || 'http://127.0.0.1:4173/?testkit');
  http.createServer(async (req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', async () => {
      try {
        const u = new URL(req.url, 'http://x');
        if (u.pathname === '/eval') {
          const r = await page.evaluate(`(async () => { ${body} })()`);
          res.end(JSON.stringify(r ?? null));
        } else if (u.pathname === '/shot') {
          await page.screenshot({ path: u.searchParams.get('f') });
          res.end('ok');
        } else if (u.pathname === '/logs') { res.end(logs.splice(0).join('\n')); }
        else if (u.pathname === '/reload') { await page.reload(); res.end('ok'); }
      } catch (e) { res.end('ERR ' + e.message); }
    });
  }).listen(9555, () => console.log('driver ready'));
})();
