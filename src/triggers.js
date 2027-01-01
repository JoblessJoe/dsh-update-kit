import { CLICK_REFRESH_GAP_MS, FOCUS_REFRESH_GAP_MS } from './constants.js'

// The Plugins panel row is the one whose icon is the plugin pinwheel (stable across locales and theming).
export const PLUGINS_ICON = 'svg[data-icon^="dsw-icon-plugin-pinwheel"]'

/**
 * Re-check right away when the user clicks the Plugins icon or returns to the tab, so they see news
 * immediately instead of at the next timer tick. Returns the remover. `doc`/`now` injectable for tests.
 */
export function installRefreshTriggers(check, doc = document, now = Date.now) {
  let last = 0
  const run = (gap) => { const t = now(); if (t - last >= gap) { last = t; check() } }
  const onClick = (e) => {
    const row = e.target?.closest?.('button, a, [role="button"]')
    if (row?.querySelector?.(PLUGINS_ICON)) run(CLICK_REFRESH_GAP_MS)
  }
  const onVisible = () => { if (doc.visibilityState === 'visible') run(FOCUS_REFRESH_GAP_MS) }
  doc.addEventListener('click', onClick, true)
  doc.addEventListener('visibilitychange', onVisible)
  return () => { doc.removeEventListener('click', onClick, true); doc.removeEventListener('visibilitychange', onVisible) }
}
