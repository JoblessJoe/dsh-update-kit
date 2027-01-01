import { DISMISS_KEY } from './constants.js'

/** "Later" remembers the dismissed target version per package; a newer release shows again. */
export function createDismissed(storage = globalThis.localStorage) {
  const read = () => { try { return JSON.parse(storage.getItem(DISMISS_KEY) || '{}') } catch { return {} } }
  return {
    has: (name, version) => read()[name] === version,
    add: (name, version) => { try { storage.setItem(DISMISS_KEY, JSON.stringify({ ...read(), [name]: version })) } catch { /* storage full/blocked: dismissal lasts until reload */ } },
  }
}
