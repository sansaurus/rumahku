// node shoot.cjs stills 10,40,90 outDir | node shoot.cjs frames from to outDir
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path')
const [mode, a, b, c] = process.argv.slice(2); const site = path.join(__dirname, 'site')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }
const srv = http.createServer((q, r) => { const f = path.join(site, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(site) || !fs.existsSync(f)) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r) })
srv.listen(0, async () => {
  const br = await chromium.launch({ args: ['--lang=en-GB'] }); const pg = await br.newPage({ viewport: { width: 1080, height: 1920 }, locale: 'en-GB' })
  pg.on('pageerror', (e) => { console.error('PAGE', e.message); process.exitCode = 1 }); pg.on('console', (m) => m.type() === 'error' && console.error('LOG', m.text().slice(0, 300)))
  await pg.goto(`http://localhost:${srv.address().port}/film.html?lang=${process.env.FILM_LANG ?? 'en'}`); await pg.evaluate(() => window.setup())
  const list = mode === 'stills' ? a.split(',').map(Number) : Array.from({ length: b - a }, (_, i) => +a + i); const out = mode === 'stills' ? b : c; fs.mkdirSync(out, { recursive: true })
  for (const n of list) { await pg.evaluate((n) => window.seek(n), n); await pg.screenshot({ path: path.join(out, `f${String(n).padStart(4, '0')}.png`), animations: 'allow' }) }
  await br.close(); srv.close()
})
