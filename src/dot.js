import { ensureCardStyles } from './css.js'

/** The blue dot on the sidebar's Plugins icon is pure CSS, switched by one attribute on <html>. */
export function createIndicator(doc = document) {
  return (on) => {
    if (on) ensureCardStyles()
    doc.documentElement.toggleAttribute('data-dsk2-updates', on)
  }
}
