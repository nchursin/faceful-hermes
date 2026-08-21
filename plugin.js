import { Codicon, host, PALETTE_AREA, ROUTES_AREA, SIDEBAR_NAV_AREA } from '@hermes/plugin-sdk'
import { useEffect, useState } from 'react'
import { jsx, jsxs } from 'react/jsx-runtime'

const SUPPORTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_AVATAR_BYTES = 2_000_000

function normalizeProfiles(profiles) {
  const unique = new Map()

  for (const profile of profiles || []) {
    if (profile?.name) unique.set(profile.name, profile)
  }

  return Array.from(unique.values()).sort((left, right) => {
    const leftDefault = left.name === 'default' ? 0 : 1
    const rightDefault = right.name === 'default' ? 0 : 1

    return leftDefault - rightDefault || left.name.localeCompare(right.name)
  })
}

export function avatarValidationError(file) {
  if (!SUPPORTED_IMAGE_TYPES.has(file?.type)) {
    return 'Choose a PNG, JPEG, or WebP image.'
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return 'The image must be 2 MB or smaller.'
  }

  return null
}

function profileName(profile) {
  return String(profile?.name || profile || 'default')
}

function compatibilityError() {
  return new Error(
    'This Hermes backend does not support profile avatar management. Update the Hermes runtime, then restart Desktop. Faceful Hermes will not use the unsafe profileRoutes fallback.'
  )
}

async function requestProfileRpc(method, params) {
  try {
    return await host.request(method, params)
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : String(cause)
    if (/unknown method:\s*profiles\./i.test(message)) throw compatibilityError()
    throw cause
  }
}

export async function fetchAvatar(profile) {
  const result = await requestProfileRpc('profiles.get_asset', {
    asset: 'avatar',
    name: profileName(profile)
  })

  return result?.found && result.data ? result.data : null
}

export async function storeAvatar(profile, data) {
  return requestProfileRpc('profiles.set_asset', {
    asset: 'avatar',
    data,
    name: profileName(profile)
  })
}

export async function removeAvatar(profile) {
  return requestProfileRpc('profiles.set_asset', {
    asset: 'avatar',
    clear: true,
    name: profileName(profile)
  })
}

export async function readAvatarDataUrl(file) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const chunks = []

  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 0x8000)))
  }

  return `data:${file.type};base64,${btoa(chunks.join(''))}`
}

export async function loadProfileFaces() {
  const result = await requestProfileRpc('profiles.list', { include_sessions: false })
  const profiles = normalizeProfiles(result?.profiles)

  return Promise.all(
    profiles.map(async profile => {
      try {
        return { ...profile, avatar: await fetchAvatar(profile) }
      } catch (cause) {
        if (cause instanceof Error && cause.message.startsWith('This Hermes backend does not support')) throw cause
        return { ...profile, avatar: null }
      }
    })
  )
}

function fallbackInitial(profile) {
  return String(profile || '?').trim().slice(0, 1).toUpperCase() || '?'
}

function ProfileFace({ avatar, onAvatarChange, profile }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const name = profile.name

  const choose = async event => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''

    if (!file) return

    const validationError = avatarValidationError(file)
    if (validationError) {
      setError(validationError)
      return
    }

    setBusy(true)
    setError('')

    try {
      const data = await readAvatarDataUrl(file)
      await storeAvatar(profile, data)
      onAvatarChange(name, data)
      host.notify({ kind: 'success', message: `${name} has a new face.` })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause)
      setError(message)
      host.notify({ kind: 'error', message: `Could not update ${name}: ${message}` })
    } finally {
      setBusy(false)
    }
  }

  const clear = async () => {
    setBusy(true)
    setError('')

    try {
      await removeAvatar(profile)
      onAvatarChange(name, null)
      host.notify({ kind: 'success', message: `${name} is faceless again.` })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause)
      setError(message)
      host.notify({ kind: 'error', message: `Could not clear ${name}: ${message}` })
    } finally {
      setBusy(false)
    }
  }

  return jsxs('article', {
    className: 'flex min-w-0 items-center gap-4 rounded-lg border border-(--ui-stroke-secondary) p-4',
    children: [
      avatar
        ? jsx('img', {
            alt: `${name} avatar`,
            className: 'size-16 shrink-0 rounded-full object-cover',
            src: avatar
          })
        : jsx('div', {
            'aria-label': `${name} has no avatar`,
            className:
              'grid size-16 shrink-0 place-items-center rounded-full border border-(--ui-stroke-secondary) text-xl font-medium text-(--ui-text-secondary)',
            children: fallbackInitial(name)
          }),
      jsxs('div', {
        className: 'min-w-0 flex-1',
        children: [
          jsx('div', { className: 'truncate text-sm font-medium', children: profile.display_name || name }),
          jsx('div', {
            className: 'mt-0.5 truncate text-xs text-(--ui-text-tertiary)',
            children: profile.display_name && profile.display_name !== name ? name : 'active backend'
          }),
          error ? jsx('div', { className: 'mt-2 text-xs text-(--ui-danger)', children: error }) : null
        ]
      }),
      jsxs('div', {
        className: 'flex shrink-0 items-center gap-2',
        children: [
          jsxs('label', {
            className:
              'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-(--ui-stroke-secondary) px-3 text-xs text-(--ui-text-secondary) hover:bg-(--chrome-action-hover)',
            children: [
              jsx(Codicon, { name: 'file-media', size: '0.8rem' }),
              busy ? 'Saving…' : avatar ? 'Replace' : 'Choose image',
              jsx('input', {
                accept: 'image/png,image/jpeg,image/webp',
                className: 'sr-only',
                disabled: busy,
                onChange: choose,
                type: 'file'
              })
            ]
          }),
          avatar
            ? jsx('button', {
                className:
                  'h-8 rounded-md px-2 text-xs text-(--ui-text-tertiary) hover:bg-(--chrome-action-hover) hover:text-(--ui-danger)',
                disabled: busy,
                onClick: clear,
                type: 'button',
                children: 'Remove'
              })
            : null
        ]
      })
    ]
  })
}

function FacesPage() {
  const [profiles, setProfiles] = useState([])
  const [avatars, setAvatars] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true

    const load = async () => {
      setLoading(true)
      setError('')

      try {
        const nextProfiles = await loadProfileFaces()
        const entries = nextProfiles.map(profile => [profile.name, profile.avatar])

        if (live) {
          setProfiles(nextProfiles)
          setAvatars(Object.fromEntries(entries))
        }
      } catch (cause) {
        if (live) setError(cause instanceof Error ? cause.message : String(cause))
      } finally {
        if (live) setLoading(false)
      }
    }

    void load()

    return () => {
      live = false
    }
  }, [])

  const onAvatarChange = (name, data) => {
    setAvatars(current => ({ ...current, [name]: data }))
  }

  return jsxs('div', {
    className: 'flex h-full min-h-0 flex-col',
    children: [
      jsxs('header', {
        className: 'border-b border-(--ui-stroke-secondary) px-6 py-5',
        children: [
          jsxs('div', {
            className: 'flex items-center gap-2',
            children: [jsx(Codicon, { name: 'account', size: '1rem' }), jsx('h1', { className: 'text-base font-medium', children: 'Faces' })]
          }),
          jsx('p', {
            className: 'mt-1 max-w-2xl text-sm text-(--ui-text-tertiary)',
            children: 'Assign a server-backed face to every Hermes profile, including default. PNG, JPEG, or WebP; 2 MB maximum.'
          })
        ]
      }),
      jsx('div', {
        className: 'min-h-0 flex-1 overflow-auto p-6',
        children: loading
          ? jsx('div', { className: 'text-sm text-(--ui-text-tertiary)', children: 'Loading profiles…' })
          : error
            ? jsxs('div', {
                className: 'rounded-lg border border-(--ui-stroke-secondary) p-4',
                children: [
                  jsx('div', { className: 'font-medium text-(--ui-danger)', children: 'Could not load profiles' }),
                  jsx('div', { className: 'mt-1 text-sm text-(--ui-text-tertiary)', children: error })
                ]
              })
            : profiles.length === 0
              ? jsx('div', { className: 'text-sm text-(--ui-text-tertiary)', children: 'No profiles are available.' })
              : jsx('div', {
                  className: 'grid gap-3 xl:grid-cols-2',
                  children: profiles.map(profile =>
                    jsx(ProfileFace, {
                      avatar: avatars[profile.name] || null,
                      onAvatarChange,
                      profile
                    }, profile.name)
                  )
                })
      })
    ]
  })
}

const plugin = {
  id: 'faceful-hermes',
  name: 'Faceful Hermes',
  description: 'Experimental: assign server-backed avatars to profiles in the active Hermes backend.',
  defaultEnabled: false,
  register(ctx) {
    ctx.registerMany([
      {
        id: 'page',
        area: ROUTES_AREA,
        data: { path: '/faces' },
        render: () => jsx(FacesPage, {})
      },
      {
        id: 'nav',
        area: SIDEBAR_NAV_AREA,
        order: 55,
        data: { codicon: 'account', label: 'Faces', path: '/faces' }
      },
      {
        id: 'open',
        area: PALETTE_AREA,
        data: {
          id: 'faceful-hermes.open',
          label: 'Faces: manage profile avatars',
          keywords: ['avatar', 'face', 'profile'],
          run: () => host.navigate('/faces')
        }
      }
    ])
  }
}

export default plugin
