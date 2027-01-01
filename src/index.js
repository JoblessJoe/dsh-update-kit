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
  const kit = (window[GLOBAL_KEY] ??= createKit({ api: createApi(manager), restart: createRestart(), dismissed: createDismissed(), view: createCard() }))
  kit.add(packageName)
  return () => {
    kit.remove(packageName)
    if (kit.names.size === 0) { kit.destroy(); delete window[GLOBAL_KEY] }
  }
}
