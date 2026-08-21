import assert from 'node:assert/strict'
import test from 'node:test'

import { loadPlugin } from './load-plugin.mjs'

test('profile identity includes the connection and source-local profile', async () => {
  const { namespace } = await loadPlugin()

  assert.equal(namespace.routeIdentity({ connectionId: 'local', profile: 'default' }), 'local\u0000default')
  assert.equal(namespace.routeIdentity({ connectionId: 'remote', profile: 'default' }), 'remote\u0000default')
})

test('routes are deduplicated by identity and default sorts first', async () => {
  const { namespace } = await loadPlugin()
  const routes = namespace.normalizeRoutes([
    { connectionId: 'local', profile: 'dixie', targetProfile: 'dixie' },
    { connectionId: 'local', profile: 'default', targetProfile: 'default' },
    { connectionId: 'local', profile: 'dixie', targetProfile: 'dixie' },
    { connectionId: 'remote', profile: 'default', targetProfile: 'default' }
  ])

  assert.deepEqual(
    Array.from(routes, route => `${route.connectionId}/${route.profile}`),
    ['local/default', 'remote/default', 'local/dixie']
  )
})

test('avatar validation accepts supported files within the gateway limit', async () => {
  const { namespace } = await loadPlugin()

  assert.equal(namespace.avatarValidationError({ size: 2_000_000, type: 'image/webp' }), null)
  assert.match(namespace.avatarValidationError({ size: 2_000_001, type: 'image/png' }), /2 MB/)
  assert.match(namespace.avatarValidationError({ size: 100, type: 'image/gif' }), /PNG, JPEG, or WebP/)
})

test('avatar RPCs use the exact route descriptor and backend target profile', async () => {
  const calls = []
  const requestProfile = async (...args) => {
    calls.push(args)
    return args[1] === 'profiles.get_asset' ? { found: true, data: 'data:image/png;base64,eA==' } : { ok: true }
  }
  const { namespace } = await loadPlugin({ host: { requestProfile } })
  const route = { connectionId: 'ssh-home', profile: 'artist', targetProfile: 'default' }

  assert.equal(await namespace.fetchAvatar(route), 'data:image/png;base64,eA==')
  await namespace.storeAvatar(route, 'data:image/png;base64,eA==')
  await namespace.removeAvatar(route)

  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    [route, 'profiles.get_asset', { asset: 'avatar', name: 'default' }],
    [route, 'profiles.set_asset', { asset: 'avatar', data: 'data:image/png;base64,eA==', name: 'default' }],
    [route, 'profiles.set_asset', { asset: 'avatar', clear: true, name: 'default' }]
  ])
})

test('file bytes are converted to a data URL without changing the MIME type', async () => {
  const { namespace } = await loadPlugin()
  const file = {
    async arrayBuffer() {
      return Uint8Array.from([0x78]).buffer
    },
    type: 'image/webp'
  }

  assert.equal(await namespace.readAvatarDataUrl(file), 'data:image/webp;base64,eA==')
})

test('plugin registers a Faces page, sidebar row, and command', async () => {
  const { namespace } = await loadPlugin()
  const contributions = []
  const ctx = {
    registerMany(items) {
      contributions.push(...items)
    }
  }

  namespace.default.register(ctx)

  assert.deepEqual(
    contributions.map(item => [item.id, item.area]),
    [
      ['page', 'routes'],
      ['nav', 'sidebar.nav'],
      ['open', 'palette']
    ]
  )
  assert.equal(contributions[0].data.path, '/faces')
  assert.equal(contributions[1].data.label, 'Faces')
})
