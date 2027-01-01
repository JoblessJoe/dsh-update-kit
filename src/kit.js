import { CHECK_EVERY_MS, FIRST_CHECK_MS } from './constants.js'

/**
 * Shared state for all plugins that bundle the kit: which packages to watch,
 * what is outdated, and the check timer. `view` draws; `api`/`dismissed` are injected.
 */
export function createKit({ api, dismissed, view }) {
  const names = new Set()
  const rows = new Map() // name -> { from, to, newest, registry, blocked, phase: idle|running|done|error, msg, restart }
  let timer = 0
  let dead = false

  const render = () => { if (!dead) view.render({ rows, update, dismiss }) }
  const schedule = (ms) => { if (!dead) { clearTimeout(timer); timer = setTimeout(check, ms) } }

  async function checkOne(name) {
    const row = rows.get(name)
    if (row && row.phase !== 'idle') return
    const found = await api.latest(name).catch(() => null)
    if (!found) return rows.delete(name)
    const shown = found.target ?? found.newest
    if (dismissed.has(name, shown)) return rows.delete(name)
    rows.set(name, { from: found.installed, to: found.target, newest: found.newest, registry: found.registry, blocked: found.blocked, phase: 'idle' })
  }

  async function check() {
    if (dead) return
    for (const name of [...names]) await checkOne(name)
    render()
    schedule(CHECK_EVERY_MS)
  }

  async function update(name) {
    const row = rows.get(name)
    if (!row || row.phase === 'running' || row.blocked) return
    Object.assign(row, { phase: 'running', msg: '' }); render()
    const result = await api.update(name, row.to, row.registry)
    Object.assign(row, result.ok ? { phase: 'done', from: row.to, restart: result.restart } : { phase: 'error', msg: result.message })
    render()
  }

  function dismiss(name) {
    const row = rows.get(name)
    dismissed.add(name, row.to ?? row.newest)
    rows.delete(name)
    render()
  }

  return {
    names, rows, check, render,
    add(name) { names.add(name); schedule(FIRST_CHECK_MS) },
    remove(name) { names.delete(name); rows.delete(name); render() },
    destroy() { dead = true; clearTimeout(timer); view.destroy() },
  }
}
