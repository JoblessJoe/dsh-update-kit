import { createApi } from './api.js'
import { createCard } from './card.js'
import { GLOBAL_KEY } from './constants.js'
import { createDismissed } from './dismissed.js'
import { createKit } from './kit.js'

/**
 * Watch `packageName` for updates. Call inside `ctx.effect(() => registerUpdateNotice('my-plugin'), '...')`;
 * returns the disposer. All plugins on the page share one card.
 */
export function registerUpdateNotice(packageName) {
  if (typeof document === 'undefined') return () => {}
  const api = createApi()
  const kit = (window[GLOBAL_KEY] ??= createKit({ api, dismissed: createDismissed(), view: createCard(api) }))
  kit.add(packageName)
  return () => {
    kit.remove(packageName)
    if (kit.names.size === 0) { kit.destroy(); delete window[GLOBAL_KEY] }
  }
}
