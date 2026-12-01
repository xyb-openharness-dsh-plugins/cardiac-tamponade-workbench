#!/usr/bin/env node
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = Number(process.env.PORT || 0)
const OUT_DIR = join(ROOT, 'docs', 'screenshots')
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
}

const server = createServer(async (req, rsp) => {
  const path = decodeURIComponent((req.url || '/').split('?')[0])
  if (path === '/favicon.ico') { rsp.writeHead(204).end(); return }
  const file = join(ROOT, normalize(path).replace(/^([/\\])+/, ''))
  try {
    const b = await readFile(file)
    rsp.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' }).end(b)
  } catch { rsp.writeHead(404).end() }
})

const chrome = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
].filter(Boolean).find(existsSync)

let puppeteer
try {
  puppeteer = createRequire('/Users/qinxiaoqiang/.workbuddy/binaries/node/workspace/')('puppeteer-core')
} catch {
  puppeteer = createRequire(import.meta.url)('puppeteer-core')
}

await new Promise((r) => server.listen(PORT, '127.0.0.1', r))
const actualPort = server.address().port
const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const page = await browser.newPage()
const consoleErrors = []
page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()) })
page.on('pageerror', (err) => consoleErrors.push(String(err)))
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 2 })
const base = `http://127.0.0.1:${actualPort}/prototypes/v0.1/index.html`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
mkdirSync(OUT_DIR, { recursive: true })
const shot = async (name) => {
  await page.screenshot({ path: join(OUT_DIR, name) })
  console.log('saved docs/screenshots/' + name)
}

try {
  await page.goto(base, { waitUntil: 'networkidle0' })
  await page.waitForSelector('.brand-name')
  await sleep(350)

  // 1. v0.2-01-er-card.png: 点击顶栏「🚑 急诊医生接手卡」
  await page.evaluate(() => {
    document.querySelector('#btn-er-card')?.click()
  })
  await sleep(400)
  await shot('v0.2-01-er-card.png')
  await page.evaluate(() => document.getElementById('dialog-cancel')?.click())
  await sleep(200)

  // 2. v0.2-02-modality-cards.png: 4救治路径卡片 + 6维对比表
  await page.evaluate(() => {
    window.TAMPO_APP.state.page = 'treatment'
    window.TAMPO_APP.state.sub.treatment = 'pathway_cards'
    window.TAMPO_APP.render()
  })
  await sleep(400)
  await shot('v0.2-02-modality-cards.png')

  // 3. v0.2-03-emergency-hospitals.png: 应急医院和医生 TOP 1-3
  await page.evaluate(() => {
    window.TAMPO_APP.state.page = 'records'
    window.TAMPO_APP.state.sub.records = 'hospitals'
    window.TAMPO_APP.render()
  })
  await sleep(400)
  await shot('v0.2-03-emergency-hospitals.png')

  // 4. v0.2-04-unified-scores.png: GBS级统一多评分工作台
  await page.evaluate(() => {
    window.TAMPO_APP.state.page = 'care'
    window.TAMPO_APP.state.sub.care = 'scores_unified'
    window.TAMPO_APP.render()
  })
  await sleep(400)
  await shot('v0.2-04-unified-scores.png')

  // 5. v0.2-05-scores-after-voice.png: 语音填入口述示例并保存试算
  await page.evaluate(() => {
    document.querySelector('[data-action="score-mode"][data-mode="voice"]')?.click()
  })
  await sleep(200)
  await page.evaluate(() => {
    document.querySelector('[data-action="fill-voice-score-demo"]')?.click()
  })
  await sleep(200)
  await page.evaluate(() => {
    document.querySelector('[data-action="parse-save-voice-score"]')?.click()
  })
  await sleep(400)
  await shot('v0.2-05-scores-after-voice.png')

  if (consoleErrors.length) {
    console.error('Console errors detected:', consoleErrors)
    process.exitCode = 1
  } else {
    console.log('✓ 0 console/page errors across all 5 screenshot states')
  }
} finally {
  await browser.close()
  server.close()
}
