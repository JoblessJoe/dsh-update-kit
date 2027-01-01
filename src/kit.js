import { CHECK_EVERY_MS, FIRST_CHECK_MS } from './constants.js'
import { runUpdate } from './runUpdate.js'

/**
 * Shared state for all plugins that bundle the kit: which packages to watch,
 * what is outdated, and the check timer. `view` draws; `api`/`dismissed` are injected.
 */
export function createKit({ api, dismissed, view }) {
  const names = new Set()
  const rows = new Map() // name -> { from, to, phase: idle|running|done|error, pct, msg, restart, refresh }
  let caps = null
  let timer = 0
  let dead = false

  const render = () => { if (!dead) view.render({ rows, caps, update, dismiss }) }
  const schedule = (ms) => { if (!dead) { clearTimeout(timer); timer = setTimeout(check, ms) } }

  async function check() {
    if (dead) return
    try {
      caps ??= await api.capabilities()
      for (const p of await api.summary()) {
        if (!names.has(p.name) || dismissed.has(p.name, p.latestVersion) || rows.has(p.name)) continue
        rows.set(p.name, { from: p.installedVersion, to: p.latestVersion, phase: 'idle' })
      }
    } catch { /* no dshmarket, not signed in, offline: stay silent */ }
    render()
    schedule(CHECK_EVERY_MS)
  }

  function update(name) {
    const row = rows.get(name)
    if (row && row.phase !== 'running') return runUpdate(api, name, row, render)
  }

  function dismiss(name) {
    dismissed.add(name, rows.get(name).to)
    rows.delete(name)
    render()
  }

  return {
    names, rows, check, render,
    add(name) { names.add(name); schedule(FIRST_CHECK_MS) },
    remove(name) { names.delete(name); for (const n of [...rows.keys()]) if (!names.has(n)) rows.delete(n); render() },
    destroy() { dead = true; clearTimeout(timer); view.destroy() },
  }
}
