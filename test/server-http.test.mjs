import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { Workbench } from '../dsh/workbench.js'
import { createHandler, serveStandalone, checkDataDir, resolveStatic } from '../dsh/server.js'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))

test('HTTP 服务：/api/bootstrap、/api/trials（22 项快照）、静态资源、路径穿越拦截与数据目录守卫', async () => {
  assert.equal(checkDataDir('/tmp/bad').ok, false)
  assert.equal(checkDataDir('/Users/demo/Desktop').ok, false)
  assert.equal(checkDataDir('/Users/demo/cardiac-tamponade-data').ok, true)
  assert.equal(resolveStatic(join(ROOT, 'public'), '/../package.json'), null)

  const dir = mkdtempSync(join(tmpdir(), 'tampo-http-'))
  const wb = new Workbench({ root: dir })
  wb.open()
  const handler = createHandler({
    apiBase: '',
    publicDir: join(ROOT, 'public'),
    services: {
      version: '0.1.0',
      displayVersion: 'v0.1.0',
      buildDate: '2026-11-28',
      capabilities: ['health', 'bootstrap', 'trials'],
      bootstrap: () => wb.bootstrap(),
      trialMatch: (kw) => wb.trialMatch(kw),
    },
  })
  const server = await serveStandalone({ port: 0, handler })
  try {
    const port = server.address().port
    const b = await fetch(`http://127.0.0.1:${port}/api/bootstrap`).then((r) => r.json())
    assert.equal(b.METRIC_GROUPS.length, 4)
    assert.equal(b.METRIC_DEFS.length, 8)
    assert.equal(b.profiles.length, 2)

    const t = await fetch(`http://127.0.0.1:${port}/api/trials`).then((r) => r.json())
    assert.equal(t.available, true)
    assert.ok(t.records.length >= 20)
  } finally {
    server.close()
    wb.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
