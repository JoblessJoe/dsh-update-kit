import { createApi } from './api.js'
import { createCard } from './card.js'
import { GLOBAL_KEY } from './constants.js'
import { createIndicator } from './dot.js'
import { createDismissed } from './dismissed.js'
import { createKit } from './kit.js'
import { makeUpdatesTab, registerTab } from './pluginsTab.js'
import { createRestart } from './restart.js'
import { installRefreshTriggers } from './triggers.js'

/**
 * Watch `packageName` for updates. Call inside `ctx.effect(() => registerUpdateNotice(ctx, 'my-plugin'), '...')`
 * (the plugin's client must inject `slots`, `remote` and `remote:pluginManager`); returns the disposer.
 * All plugins on the page share one pill, one overview, one "Updates" tab and one blue dot.
 */
export function registerUpdateNotice(ctx, packageName) {
  const manager = ctx?.remote?.pluginManager
  if (typeof document === 'undefined' || !manager) return () => {}
  const shared = (window[GLOBAL_KEY] ??= createShared())
  shared.providers.set(packageName, manager)
  shared.ctxs.set(packageName, ctx)
  shared.kit.add(packageName)
  claimTab(shared, packageName, ctx)
  return () => {
    shared.providers.delete(packageName)
    shared.ctxs.delete(packageName)
    shared.kit.remove(packageName)
    if (shared.kit.names.size === 0) { shared.off(); shared.kit.destroy(); delete window[GLOBAL_KEY] }
  }
}

/** One kit per page. Its plugin-manager connection always comes from a plugin that is still loaded. */
function createShared() {
  const providers = new Map()
  const api = createApi(() => providers.values().next().value ?? null)
  const kit = createKit({ api, restart: createRestart(), dismissed: createDismissed(), view: createCard(), indicator: createIndicator() })
  const shared = { kit, providers, ctxs: new Map(), tabOwner: null, Tab: makeUpdatesTab(kit) }
  shared.off = installRefreshTriggers(() => kit.check())
  return shared
}

/** The first live plugin registers the Plugins-page tab; if it unloads, another one takes over. */
function claimTab(shared, name, ctx) {
  if (shared.tabOwner) return
  shared.tabOwner = name
  try {
    ctx.effect(() => {
      const off = registerTab(ctx, shared.Tab)
      return () => {
        off?.()
        if (shared.tabOwner !== name) return
        shared.tabOwner = null
        queueMicrotask(() => { for (const [n, c] of shared.ctxs) { claimTab(shared, n, c); if (shared.tabOwner) break } })
      }
    }, 'dsh-update-kit: Updates tab')
  } catch { shared.tabOwner = null } // no plugins.tab slot on this dsh: the pill still works
}
