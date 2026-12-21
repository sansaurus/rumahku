import { Config } from '@remotion/cli/config'
import fs from 'node:fs'

Config.setVideoImageFormat('jpeg')
Config.setJpegQuality(92)
Config.setCodec('h264')
Config.setCrf(18)
Config.setPixelFormat('yuv420p')
Config.setAudioCodec('aac')
Config.setConcurrency(3)

// Remotion normally downloads its own headless Chrome. Where that download is not
// possible, point REMOTION_BROWSER (or the default below, if present) at a
// chrome-headless-shell binary.
const fallback = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell'
const browser = process.env.REMOTION_BROWSER ?? (fs.existsSync(fallback) ? fallback : null)
if (browser) Config.setBrowserExecutable(browser)
