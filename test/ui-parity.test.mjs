import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))

test('public/ 与 prototypes/v0.1 定点移植严格一致（ui-parity）', () => {
  const out = execFileSync(process.execPath, [join(ROOT, 'scripts/check-ui-parity.mjs')], { encoding: 'utf8' })
  assert.match(out, /ui-parity/)
})
