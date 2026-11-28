import test from 'node:test'
import assert from 'node:assert/strict'
import { validateApiBase, buildApiUrl, detectForm } from '../lib/api-base.js'

test('apiBase 双形态契约：独立形态与宿主前缀 /api/cardiac-tamponade', () => {
  assert.equal(validateApiBase('').ok, true)
  assert.equal(detectForm(''), 'standalone')
  assert.equal(buildApiUrl('', '/api/bootstrap'), '/api/bootstrap')

  assert.equal(validateApiBase('/api/cardiac-tamponade').ok, true)
  assert.equal(detectForm('/api/cardiac-tamponade'), 'hosted')
  assert.equal(buildApiUrl('/api/cardiac-tamponade', '/api/bootstrap'), '/api/cardiac-tamponade/api/bootstrap')

  assert.equal(validateApiBase('/api').ok, false)
  assert.equal(validateApiBase('http://127.0.0.1:7868').ok, false)
})
