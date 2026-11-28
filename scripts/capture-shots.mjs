#!/usr/bin/env node
/**
 * capture-shots.mjs — 生成小心包宝 TampoPal 高清真实渲染截图（docs/screenshots/*.png）
 * 通过真实 Workbench SQLite + dsh/server.js 实渲 public/，确保 0 控制台/页面报错。
 */
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { Workbench } from '../dsh/workbench.js'
import { createHandler, serveStandalone } from '../dsh/server.js'
import { version, displayVersion, build as buildDate } from '../lib/version.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = join(ROOT, 'docs', 'screenshots')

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

const dataDir = mkdtempSync(join(tmpdir(), 'tampo-shots-'))
const wb = new Workbench({ root: dataDir })
wb.open()

const handler = createHandler({
  apiBase: '',
  publicDir: join(ROOT, 'public'),
  services: {
    version,
    displayVersion,
    buildDate,
    capabilities: ['bootstrap', 'health', 'data-root', 'subjects', 'records', 'trials'],
    bootstrap: () => wb.bootstrap(),
    trialMatch: (kw) => wb.trialMatch(kw),
    dataRoot: () => wb.dataRoot,
    setDataRoot: (d) => wb.setDataRoot(d),
    listSubjects: () => wb.listSubjects(),
    createSubject: (i) => wb.createSubject(i),
    deleteSubject: (k) => wb.deleteSubject(k),
    addRecord: (i) => wb.addRecord(i),
    saveHospital: (i) => wb.saveHospital(i),
  },
})

const server = await serveStandalone({ port: 0, handler })
const actualPort = server.address().port
const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const page = await browser.newPage()
const consoleErrors = []
page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()) })
page.on('pageerror', (err) => consoleErrors.push(String(err)))
await page.setViewport({ width: 1280, height: 860, deviceScaleFactor: 2 })
const base = `http://127.0.0.1:${actualPort}/`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
mkdirSync(OUT_DIR, { recursive: true })

const shot = async (name) => {
  await page.screenshot({ path: join(OUT_DIR, name) })
  console.log('saved docs/screenshots/' + name)
}

try {
  await page.goto(base, { waitUntil: 'networkidle0' })
  await page.waitForSelector('.brand-name')
  await sleep(400)

  // 01: 看板总览（Beck 三联征急诊红旗 + 防滑脱/防 PDS 双红线 + 4 张核心状态卡）
  await shot('01-overview.png')

  // 02: 4 组 8 项指标 3D 翻转卡（切换档案 B，展示 4 组 8 项卡片并翻转首卡）
  await page.evaluate(() => {
    window.TAMPO_APP.state.profileId = 'profile-b'
    window.TAMPO_APP.state.page = 'metrics'
    window.TAMPO_APP.state.sub.metrics = 'cards'
    window.TAMPO_APP.render()
    document.querySelector('.flip-card')?.click()
  })
  await sleep(750)
  await shot('02-metrics-3d-flip.png')

  // 03: 多指标一图秀（5 刻度 + 穿刺引流/腔内灌注/心包开窗术泳道 + 无重叠右侧标签 padR=168）
  await page.evaluate(() => {
    window.TAMPO_APP.state.profileId = 'profile-b'
    window.TAMPO_APP.state.sel = ['EFFUSION_DEPTH_MM', 'DAILY_DRAINAGE_ML', 'SBP_MMHG', 'PULSE_PRESSURE_MMHG']
    window.TAMPO_APP.state.page = 'timeline'
    window.TAMPO_APP.state.sub.timeline = 'chart'
    window.TAMPO_APP.render()
    document.querySelector('#main .card')?.scrollIntoView({ block: 'start' })
  })
  await sleep(350)
  await shot('03-onemap.png')

  if (consoleErrors.length) {
    console.error('Console errors detected:', consoleErrors)
    process.exitCode = 1
  } else {
    console.log('✓ 0 console/page errors')
  }
} finally {
  await browser.close()
  server.close()
  wb.close()
  rmSync(dataDir, { recursive: true, force: true })
}
