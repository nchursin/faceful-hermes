import assert from 'node:assert/strict'
import test from 'node:test'

import { loadPlugin } from './load-plugin.mjs'

test('version 0 is disabled and registers no contributions', async () => {
  const { namespace } = await loadPlugin()
  const contributions = []
  const ctx = {
    registerMany(items) {
      contributions.push(...items)
    }
  }

  assert.equal(namespace.default.defaultEnabled, false)
  namespace.default.register(ctx)
  assert.deepEqual(contributions, [])
})
