// Narration Manager — a small local web page for the Speechma narration.
//   npm run narration      → http://localhost:3344
// Upload / replace / remove the Speechma (Syafiq) MP3 for each scene, listen to
// it, check how it was split into lines, and adjust timing. Everything is saved
// in the project (public/audio/narration + src/data/*.json), so it is still there
// when you reopen the project, and the video renders offline from those files.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { NarrationSettings, SlotId } from '../../src/narration/types'
import { importCombined, importRecording, PUBLIC, readSettings, reanalyse, readData, removeRecording, SLOTS, state, writeSettings } from './lib/store'

const PORT = Number(process.env.PORT ?? 3344)
const HERE = path.dirname(fileURLToPath(import.meta.url))
const MAX_UPLOAD = 60 * 1024 * 1024

const TYPES: Record<string, string> = { '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.aac': 'audio/aac', '.html': 'text/html; charset=utf-8' }

function send(res: http.ServerResponse, code: number, body: unknown) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(body))
}

function readBody(req: http.IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size > limit) {
        reject(new Error('File is too large (max 60 MB).'))
        req.destroy()
      } else chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

/** Serves an audio file with HTTP range support, so the player can seek. */
function serveAudio(req: http.IncomingMessage, res: http.ServerResponse, rel: string) {
  const file = path.resolve(PUBLIC, rel)
  if (!file.startsWith(path.join(PUBLIC, 'audio', 'narration')) || !fs.existsSync(file)) return send(res, 404, { error: 'not found' })
  const size = fs.statSync(file).size
  const type = TYPES[path.extname(file)] ?? 'application/octet-stream'
  const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? '')
  if (range) {
    const start = range[1] ? Number(range[1]) : 0
    const end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
    res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 })
    fs.createReadStream(file, { start, end }).pipe(res)
  } else {
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes' })
    fs.createReadStream(file).pipe(res)
  }
}

function cleanSettings(input: NarrationSettings): NarrationSettings {
  const num = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v * 1000) / 1000)) : undefined)
  const out: NarrationSettings = { otherCharacters: input.otherCharacters === 'textOnly' ? 'textOnly' : 'voiced', scenes: {}, lines: {} }
  for (const [id, t] of Object.entries(input.scenes ?? {})) {
    const v = { padStart: num(t?.padStart, 0, 10), padEnd: num(t?.padEnd, 0, 10), gap: num(t?.gap, 0, 5) }
    if (Object.values(v).some((x) => x !== undefined)) out.scenes[id as keyof NarrationSettings['scenes']] = JSON.parse(JSON.stringify(v))
  }
  for (const [id, t] of Object.entries(input.lines ?? {})) {
    const v = { trimStart: num(t?.trimStart, -5, 5), trimEnd: num(t?.trimEnd, -5, 5), hold: num(t?.hold, 0, 10) }
    if (Object.values(v).some((x) => x !== undefined && x !== 0)) out.lines[id] = JSON.parse(JSON.stringify(v))
  }
  return out
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const slot = url.pathname.split('/')[3] as SlotId
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store' })
      return res.end(fs.readFileSync(path.join(HERE, 'ui/index.html')))
    }
    if (req.method === 'GET' && url.pathname.startsWith('/audio/narration/')) return serveAudio(req, res, decodeURIComponent(url.pathname.slice(1)))
    if (req.method === 'GET' && url.pathname === '/api/state') return send(res, 200, state())
    if (req.method === 'POST' && url.pathname.startsWith('/api/combined/')) {
      const slots = decodeURIComponent(url.pathname.split('/')[3] ?? '').split('+') as SlotId[]
      const name = decodeURIComponent(String(req.headers['x-filename'] ?? 'narration.mp3')).replace(/[\\/]/g, '_').slice(0, 160)
      const results = await importCombined(slots, await readBody(req, MAX_UPLOAD), name)
      return send(res, 200, { ok: true, results, state: state() })
    }
    if (url.pathname.startsWith('/api/recording/') && !SLOTS.includes(slot)) return send(res, 400, { error: `Unknown scene "${slot}"` })
    if (req.method === 'POST' && url.pathname.startsWith('/api/recording/')) {
      const name = decodeURIComponent(String(req.headers['x-filename'] ?? 'narration.mp3')).replace(/[\\/]/g, '_').slice(0, 160)
      const body = await readBody(req, MAX_UPLOAD)
      const { result } = await importRecording(slot, body, name)
      return send(res, 200, { ok: true, result, state: state() })
    }
    if (req.method === 'DELETE' && url.pathname.startsWith('/api/recording/')) {
      await removeRecording(slot)
      return send(res, 200, { ok: true, state: state() })
    }
    if (req.method === 'POST' && url.pathname.startsWith('/api/reanalyse/')) {
      const s = url.pathname.split('/')[3] as SlotId
      await reanalyse(s)
      return send(res, 200, { ok: true, state: state() })
    }
    if (req.method === 'POST' && url.pathname === '/api/settings') {
      const before = readSettings()
      const next = cleanSettings(JSON.parse((await readBody(req, 1024 * 1024)).toString('utf8')))
      writeSettings(next)
      if (before.otherCharacters !== next.otherCharacters) {
        // the recordings must now contain a different set of lines: split them again
        for (const s of Object.keys(readData().files) as SlotId[]) await reanalyse(s)
      }
      return send(res, 200, { ok: true, state: state() })
    }
    send(res, 404, { error: 'not found' })
  } catch (e) {
    send(res, 400, { error: e instanceof Error ? e.message : String(e) })
  }
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  RumahKu Narration Manager → http://localhost:${PORT}\n  (Speechma voice: Syafiq · files are saved in public/audio/narration)\n`)
})
