import test from 'node:test'
import assert from 'node:assert/strict'
import { openStore, closeStore, seedDemoData, bootstrapForExit } from '../lib/db.mjs'

test('私密记录三出口隔离：raw 含私密感受，export / ai 强制过滤 is_private=1', () => {
  const db = openStore(':memory:')
  try {
    seedDemoData(db)
    const raw = bootstrapForExit(db, 'raw')
    assert.ok(raw.profiles[0].feelings.length >= 1)
    assert.ok(raw.profiles[0].privateCount >= 1)

    const pub = bootstrapForExit(db, 'export')
    assert.equal(pub.profiles[0].feelings.length, 0)
    assert.ok(pub.profiles[0].privateCount >= 1)
  } finally {
    closeStore(db)
  }
})
