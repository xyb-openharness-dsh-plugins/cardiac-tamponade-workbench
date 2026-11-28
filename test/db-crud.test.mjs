import test from 'node:test'
import assert from 'node:assert/strict'
import { openStore, closeStore, seedDemoData, readBootstrap, createSubject, deleteSubject, addRecord, saveHospital } from '../lib/db.mjs'

test('SQLite 演示播种、建档、新增心包填塞记录与删档闭环', () => {
  const db = openStore(':memory:')
  try {
    const seeded = seedDemoData(db)
    assert.equal(seeded.skipped, false)
    assert.equal(seeded.profiles, 2)

    const boot = readBootstrap(db)
    assert.equal(boot.METRIC_GROUPS.length, 4)
    assert.equal(boot.METRIC_DEFS.length, 8)
    assert.equal(boot.profiles[0].id, 'profile-a')
    assert.ok(boot.profiles[0].tamponadeRecord.beckTriadVerbatimText.includes('Beck'))
    assert.ok(boot.profiles[0].tamponadeRecord.drainageLimitPlanText.includes('PDS'))

    const created = createSubject(db, { name: '张敏', ageYears: 56, tag: '肺腺癌 · 恶性心包积液引流', effusionEtiologyText: '血性恶性心包积液', beckTriadVerbatimText: 'BP 95/70 mmHg' })
    assert.equal(created.ok, true)

    const r1 = addRecord(db, { kind: 'lab', profileKey: created.profileKey, payload: { metricKey: 'EFFUSION_DEPTH_MM', value: 16.5, unit: 'mm' } })
    assert.equal(r1.ok, true)
    const r2 = addRecord(db, { kind: 'treatment', profileKey: created.profileKey, payload: { courseKind: 'pericardiocentesis_drainage', title: '首次穿刺置管引流', startDate: '2026-11-28' } })
    assert.equal(r2.ok, true)
    const r3 = addRecord(db, { kind: 'drainage', profileKey: created.profileKey, payload: { dailyDrainageMl: 320, initialRateLimitNote: '首日限速分次放液', catheterFixationNote: '固定良好防滑脱' } })
    assert.equal(r3.ok, true)
    const r4 = addRecord(db, { kind: 'beck', profileKey: created.profileKey, payload: { sbpMmhg: 112, dbpMmhg: 76, pulsePressureMmhg: 36, restingHr: 88, spo2Pct: 97, respRate: 18 } })
    assert.equal(r4.ok, true)
    const r5 = saveHospital(db, { profileKey: created.profileKey, name: '示范肿瘤中心', dept: '心包疾病急诊门诊' })
    assert.equal(r5.ok, true)

    const del = deleteSubject(db, created.profileKey)
    assert.equal(del.ok, true)
  } finally {
    closeStore(db)
  }
})
