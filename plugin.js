import { Codicon, host, PALETTE_AREA, ROUTES_AREA, SIDEBAR_NAV_AREA } from '@hermes/plugin-sdk'
import { useEffect, useMemo, useState } from 'react'
import { jsx, jsxs } from 'react/jsx-runtime'

const SUPPORTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_AVATAR_BYTES = 2_000_000

export function routeIdentity(route) {
  return `${String(route?.connectionId || 'local')}\u0000${String(route?.profile || 'default')}`
}

export function normalizeRoutes(routes) {
  const unique = new Map()

  for (const route of routes || []) {
    unique.set(routeIdentity(route), route)
  }

  return Array.from(unique.values()).sort((left, right) => {
    const leftDefault = left.profile === 'default' ? 0 : 1
    const rightDefault = right.profile === 'default' ? 0 : 1

    return leftDefault - rightDefault || left.profile.localeCompare(right.profile) || left.connectionId.localeCompare(right.connectionId)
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

function assetProfile(route) {
  return String(route?.targetProfile || route?.profile || 'default')
}

export async function fetchAvatar(route) {
  const result = await host.requestProfile(route, 'profiles.get_asset', {
    asset: 'avatar',
    name: assetProfile(route)
  })

  return result?.found && result.data ? result.data : null
}

export async function storeAvatar(route, data) {
  return host.requestProfile(route, 'profiles.set_asset', {
    asset: 'avatar',
    data,
    name: assetProfile(route)
  })
}

export async function removeAvatar(route) {
  return host.requestProfile(route, 'profiles.set_asset', {
    asset: 'avatar',
    clear: true,
    name: assetProfile(route)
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

function fallbackInitial(profile) {
  return String(profile || '?').trim().slice(0, 1).toUpperCase() || '?'
}

function ProfileFace({ avatar, duplicateName, onAvatarChange, route }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const identity = routeIdentity(route)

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
      await storeAvatar(route, data)
      onAvatarChange(identity, data)
      host.notify({ kind: 'success', message: `${route.profile} has a new face.` })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause)
      setError(message)
      host.notify({ kind: 'error', message: `Could not update ${route.profile}: ${message}` })
    } finally {
      setBusy(false)
    }
  }

  const clear = async () => {
    setBusy(true)
    setError('')

    try {
      await removeAvatar(route)
      onAvatarChange(identity, null)
      host.notify({ kind: 'success', message: `${route.profile} is faceless again.` })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause)
      setError(message)
      host.notify({ kind: 'error', message: `Could not clear ${route.profile}: ${message}` })
    } finally {
      setBusy(false)
    }
  }

  return jsxs('article', {
    className: 'flex min-w-0 items-center gap-4 rounded-lg border border-(--ui-stroke-secondary) p-4',
    children: [
      avatar
        ? jsx('img', {
            alt: `${route.profile} avatar`,
            className: 'size-16 shrink-0 rounded-full object-cover',
            src: avatar
          })
        : jsx('div', {
            'aria-label': `${route.profile} has no avatar`,
            className:
              'grid size-16 shrink-0 place-items-center rounded-full border border-(--ui-stroke-secondary) text-xl font-medium text-(--ui-text-secondary)',
            children: fallbackInitial(route.profile)
          }),
      jsxs('div', {
        className: 'min-w-0 flex-1',
        children: [
          jsx('div', { className: 'truncate text-sm font-medium', children: route.profile }),
          jsx('div', {
            className: 'mt-0.5 truncate text-xs text-(--ui-text-tertiary)',
            children: duplicateName ? `${route.mode || 'connection'} · ${route.connectionId}` : route.mode || 'local'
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
  const [routes, setRoutes] = useState([])
  const [avatars, setAvatars] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true

    const load = async () => {
      setLoading(true)
      setError('')

      try {
        const nextRoutes = normalizeRoutes(await host.profileRoutes())
        const entries = await Promise.all(
          nextRoutes.map(async route => {
            try {
              return [routeIdentity(route), await fetchAvatar(route)]
            } catch {
              return [routeIdentity(route), null]
            }
          })
        )

        if (live) {
          setRoutes(nextRoutes)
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

  const duplicateNames = useMemo(() => {
    const counts = new Map()
    for (const route of routes) counts.set(route.profile, (counts.get(route.profile) || 0) + 1)
    return counts
  }, [routes])

  const onAvatarChange = (identity, data) => {
    setAvatars(current => ({ ...current, [identity]: data }))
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
            : routes.length === 0
              ? jsx('div', { className: 'text-sm text-(--ui-text-tertiary)', children: 'No profile routes are available.' })
              : jsx('div', {
                  className: 'grid gap-3 xl:grid-cols-2',
                  children: routes.map(route =>
                    jsx(ProfileFace, {
                      avatar: avatars[routeIdentity(route)] || null,
                      duplicateName: (duplicateNames.get(route.profile) || 0) > 1,
                      onAvatarChange,
                      route
                    }, routeIdentity(route))
                  )
                })
      })
    ]
  })
}

const plugin = {
  id: 'faceful-hermes',
  name: 'Faceful Hermes',
  description: 'Assign a server-backed avatar to every Hermes profile, including default.',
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
