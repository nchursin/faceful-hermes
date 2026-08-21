import assert from 'node:assert/strict'
import test from 'node:test'

import { loadPlugin } from './load-plugin.mjs'


test('avatar validation accepts supported files within the gateway limit', async () => {
  const { namespace } = await loadPlugin()

  assert.equal(namespace.avatarValidationError({ size: 2_000_000, type: 'image/webp' }), null)
  assert.match(namespace.avatarValidationError({ size: 2_000_001, type: 'image/png' }), /2 MB/)
  assert.match(namespace.avatarValidationError({ size: 100, type: 'image/gif' }), /PNG, JPEG, or WebP/)
})

test('avatar RPCs stay on the active gateway and address the selected profile by name', async () => {
  const calls = []
  const request = async (...args) => {
    calls.push(args)
    return args[0] === 'profiles.get_asset' ? { found: true, data: 'data:image/png;base64,eA==' } : { ok: true }
  }
  const { namespace } = await loadPlugin({ host: { request } })
  const profile = { name: 'artist' }

  assert.equal(await namespace.fetchAvatar(profile), 'data:image/png;base64,eA==')
  await namespace.storeAvatar(profile, 'data:image/png;base64,eA==')
  await namespace.removeAvatar(profile)

  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    ['profiles.get_asset', { asset: 'avatar', name: 'artist' }],
    ['profiles.set_asset', { asset: 'avatar', data: 'data:image/png;base64,eA==', name: 'artist' }],
    ['profiles.set_asset', { asset: 'avatar', clear: true, name: 'artist' }]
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

test('loading faces never calls profileRoutes or mutates the Desktop roster path', async () => {
  let profileRoutesCalls = 0
  const requests = []
  const { namespace } = await loadPlugin({
    host: {
      async profileRoutes() {
        profileRoutesCalls += 1
        return []
      },
      async request(method, params) {
        requests.push([method, params])
        if (method === 'profiles.list') {
          return { profiles: [{ name: 'default' }, { name: 'dixie' }] }
        }
        return { found: false }
      }
    }
  })

  const faces = await namespace.loadProfileFaces()

  assert.equal(profileRoutesCalls, 0)
  assert.deepEqual(Array.from(faces, face => face.name), ['default', 'dixie'])
  assert.deepEqual(JSON.parse(JSON.stringify(requests)), [
    ['profiles.list', { include_sessions: false }],
    ['profiles.get_asset', { asset: 'avatar', name: 'default' }],
    ['profiles.get_asset', { asset: 'avatar', name: 'dixie' }]
  ])
})

test('an older backend fails closed instead of falling back to profileRoutes', async () => {
  let profileRoutesCalls = 0
  const { namespace } = await loadPlugin({
    host: {
      async profileRoutes() {
        profileRoutesCalls += 1
        return []
      },
      async request() {
        throw new Error('unknown method: profiles.list')
      }
    }
  })

  await assert.rejects(
    namespace.loadProfileFaces(),
    /backend does not support profile avatar management.*Update the Hermes runtime/i
  )
  assert.equal(profileRoutesCalls, 0)
})

test('plugin registers a Faces page, sidebar row, and command', async () => {
  const { namespace } = await loadPlugin()
  const contributions = []
  const ctx = {
    registerMany(items) {
      contributions.push(...items)
    }
  }

  assert.equal(namespace.default.defaultEnabled, false)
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
