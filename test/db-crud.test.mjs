import test from 'node:test'
import assert from 'node:assert/strict'
import { openStore, closeStore, seedDemoData, readBootstrap, readSubject, createSubject, deleteSubject, addRecord, saveHospital } from '../lib/db.mjs'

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
    assert.ok(Array.isArray(boot.profiles[0].emergencyHospitals))
    assert.equal(boot.profiles[0].emergencyHospitals.length, 6)
    assert.ok(boot.profiles[0].scoreInputs)
    assert.equal(boot.profiles[0].scoreInputs.sbp, 88)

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

    const r6 = addRecord(db, {
      kind: 'emergency_hospitals',
      profileKey: created.profileKey,
      payload: {
        hospitals: [
          { id: 'eh-1', group: 'cardio_tap', rank: 1, name: '示范心包穿刺中心', dept: '心内科', doctor: '张主任', phone: '010-12345678', distanceKm: 2.5, capabilityVerified: true, note: '24h 超声引导心包穿刺' }
        ]
      }
    })
    assert.equal(r6.ok, true)

    const r7 = addRecord(db, {
      kind: 'unified_score',
      profileKey: created.profileKey,
      payload: {
        inputs: { date: '2026-12-01', sbp: 86, pulsePressure: 20, hr: 124, respRate: 28, paradoxus: 18, jvd: '1', muffled: '1', effusionMm: 24, raCollapse: '1', rvCollapse: '1', ivcMm: 23, ivcFixed: '1', drainLimitMl: 650, first24hMl: 400, dailyDrainageMl: 400, lowDays: 0, pdsSigns: '0' },
        labsToSave: [
          { metricKey: 'SBP_MMHG', value: 86, date: '2026-12-01' },
          { metricKey: 'EFFUSION_DEPTH_MM', value: 24, date: '2026-12-01' },
          { metricKey: 'NON_EXISTENT_KEY', value: 99, date: '2026-12-01' }
        ]
      }
    })
    assert.equal(r7.ok, true)
    assert.equal(r7.savedLabs, 2)

    const sub = readSubject(db, created.profileKey)
    assert.equal(sub.emergencyHospitals.length, 1)
    assert.equal(sub.emergencyHospitals[0].name, '示范心包穿刺中心')
    assert.equal(sub.emergencyHospitals[0].group, 'cardio_tap')
    assert.equal(sub.scoreInputs.sbp, 86)
    assert.equal(sub.scoreInputs.effusionMm, 24)
    assert.ok(sub.labs.some((l) => l.metricKey === 'SBP_MMHG' && l.value === 86))
    assert.ok(sub.labs.some((l) => l.metricKey === 'EFFUSION_DEPTH_MM' && l.value === 24))

    const del = deleteSubject(db, created.profileKey)
    assert.equal(del.ok, true)
  } finally {
    closeStore(db)
  }
})
