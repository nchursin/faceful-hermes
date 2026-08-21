import fs from 'node:fs/promises'
import vm from 'node:vm'

const SDK_EXPORTS = [
  'Button',
  'Codicon',
  'EmptyState',
  'GlyphSpinner',
  'PALETTE_AREA',
  'ROUTES_AREA',
  'SIDEBAR_NAV_AREA',
  'host'
]

function syntheticModule(context, names, values) {
  return new vm.SyntheticModule(
    names,
    function initialize() {
      for (const name of names) this.setExport(name, values[name])
    },
    { context }
  )
}

export async function loadPlugin(overrides = {}) {
  const context = vm.createContext({
    Blob,
    btoa,
    console,
    File: globalThis.File,
    FileReader: globalThis.FileReader,
    Promise,
    setTimeout,
    URL
  })
  const source = await fs.readFile(new URL('../plugin.js', import.meta.url), 'utf8')
  const module = new vm.SourceTextModule(source, {
    context,
    identifier: new URL('../plugin.js', import.meta.url).href
  })
  const host = {
    navigate() {},
    notify() {},
    profileRoutes: async () => [],
    request: async () => ({}),
    requestProfile: async () => ({}),
    ...overrides.host
  }
  const sdkValues = {
    Button: 'button',
    Codicon: () => null,
    EmptyState: () => null,
    GlyphSpinner: () => null,
    PALETTE_AREA: 'palette',
    ROUTES_AREA: 'routes',
    SIDEBAR_NAV_AREA: 'sidebar.nav',
    host
  }
  const reactValues = {
    useEffect() {},
    useMemo(factory) {
      return factory()
    },
    useRef(value) {
      return { current: value }
    },
    useState(value) {
      return [typeof value === 'function' ? value() : value, () => {}]
    }
  }
  const jsxValues = {
    Fragment: Symbol('Fragment'),
    jsx(type, props) {
      return { type, props }
    },
    jsxs(type, props) {
      return { type, props }
    }
  }

  await module.link(specifier => {
    if (specifier === '@hermes/plugin-sdk') {
      return syntheticModule(context, SDK_EXPORTS, sdkValues)
    }
    if (specifier === 'react') {
      return syntheticModule(context, Object.keys(reactValues), reactValues)
    }
    if (specifier === 'react/jsx-runtime') {
      return syntheticModule(context, Object.keys(jsxValues), jsxValues)
    }
    throw new Error(`Unexpected import: ${specifier}`)
  })
  await module.evaluate()

  return { host, namespace: module.namespace }
}
