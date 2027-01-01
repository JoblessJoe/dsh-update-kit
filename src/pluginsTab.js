import { createElement, useEffect, useRef } from 'react'
import { createInlineView } from './card.js'
import { TAB_ID } from './constants.js'

/** React shell for the Plugins page tab: mounts the kit's DOM overview into a div, using dsh's own React. */
export function makeUpdatesTab(kit) {
  return function UpdatesTab() {
    const ref = useRef(null)
    useEffect(() => {
      const view = createInlineView(ref.current)
      return kit.addView(view)
    }, [])
    return createElement('div', { ref, className: 'dsk2-tab', style: { padding: '8px 4px' } })
  }
}

/**
 * Register the "Updates" tab on dsh's Plugins page through the `plugins.tab` slot. Only one plugin may own it.
 * Returns the effect disposer (slot removal is tied to the registering plugin's lifetime).
 */
export function registerTab(ctx, Tab) {
  return ctx.slots.inject('plugins.tab', () =>
    ctx.slots.register({ name: 'plugins.tab', id: TAB_ID, order: 5, label: () => 'Updates' }, Tab))
}
