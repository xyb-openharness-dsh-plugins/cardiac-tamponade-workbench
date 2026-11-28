import test from 'node:test'
import assert from 'node:assert/strict'
import { PANEL, AGENT_PANE, assertPanelConfig } from '../lib/layout.js'
import { version, displayVersion } from '../lib/version.js'

test('版本与面板布局常量契约', () => {
  assert.equal(assertPanelConfig(PANEL), true)
  assert.equal(PANEL.businessWidth + AGENT_PANE.default, 1)
  assert.ok(version && displayVersion)
})
