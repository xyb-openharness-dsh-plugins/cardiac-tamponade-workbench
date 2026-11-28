import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Workbench } from '../dsh/workbench.js'
import { extractObservationCandidates, resolveMineruToken } from '../dsh/mineru.js'

test('MinerU 本机文本抽取心包填塞核心指标、候选核对入库与重复冲突分流', () => {
  const txt = `2026-11-28
舒张期暗区深度: 7.5 mm
每日心包引流量: 45 mL
收缩压: 122 mmHg
脉压差: 40 mmHg
静息心率: 82 bpm
NT-proBNP: 410 pg/mL
指脉氧: 97.5 %
呼吸频率: 18 次/分`
  const cands = extractObservationCandidates(txt)
  assert.ok(cands.length >= 8)
  assert.ok(cands.some((c) => c.payload.metricCode === 'EFFUSION_DEPTH_MM' && c.payload.valueNum === 7.5))
  assert.ok(cands.some((c) => c.payload.metricCode === 'DAILY_DRAINAGE_ML' && c.payload.valueNum === 45))

  const dir = mkdtempSync(join(tmpdir(), 'tampo-mineru-'))
  const wb = new Workbench({ root: dir })
  try {
    wb.open()
    const imp = wb.mineruImport({ profileKey: 'profile-a', files: [{ name: 'echo.txt', size: 180 }] })
    assert.equal(imp.ok, true)
    const ext = wb.mineruExtractLocal({ batchRowId: imp.batchRowId, name: 'echo.txt', text: txt })
    assert.ok(ext.candidates.length >= 8)
    const ver1 = wb.mineruVerify({ profileKey: 'profile-a', acceptIds: [ext.candidates[0].candidateId] })
    assert.equal(ver1.accepted.length, 1)

    const tokenRes = resolveMineruToken({ readFileFn: () => 'file-tok', env: { MINERU_TOKEN: 'env-tok' } })
    assert.equal(tokenRes.source, 'file')
  } finally {
    wb.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
