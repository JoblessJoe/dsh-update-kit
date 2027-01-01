import { createApi } from './api.js'
import { createCard } from './card.js'
import { GLOBAL_KEY } from './constants.js'
import { createDismissed } from './dismissed.js'
import { createKit } from './kit.js'
import { createRestart } from './restart.js'

/**
 * Watch `packageName` for updates. Call inside `ctx.effect(() => registerUpdateNotice(ctx, 'my-plugin'), '...')`
 * (the plugin's client must inject `remote` and `remote:pluginManager`); returns the disposer.
 * All plugins on the page share one card.
 */
export function registerUpdateNotice(ctx, packageName) {
  const manager = ctx?.remote?.pluginManager
  if (typeof document === 'undefined' || !manager) return () => {}
  const shared = (window[GLOBAL_KEY] ??= createShared())
  shared.providers.set(packageName, manager)
  shared.kit.add(packageName)
  return () => {
    shared.providers.delete(packageName)
    shared.kit.remove(packageName)
    if (shared.kit.names.size === 0) { shared.kit.destroy(); delete window[GLOBAL_KEY] }
  }
}

/** One kit per page. Its plugin-manager connection always comes from a plugin that is still loaded. */
function createShared() {
  const providers = new Map()
  const api = createApi(() => providers.values().next().value ?? null)
  const kit = createKit({ api, restart: createRestart(), dismissed: createDismissed(), view: createCard() })
  return { kit, providers }
}
