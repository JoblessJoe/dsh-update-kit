import { CHECK_EVERY_MS, FIRST_CHECK_MS } from './constants.js'

/**
 * Shared state for all plugins that bundle the kit: which packages to watch,
 * what is outdated, and the check timer. `view` draws; `api`/`dismissed` are injected.
 */
export function createKit({ api, restart, dismissed, view, reload = () => location.reload() }) {
  const names = new Set()
  const rows = new Map() // name -> { from, to, newest, registry, blocked, phase: idle|running|done|restart|restarting|error, msg, canRestart }
  let timer = 0
  let dead = false

  const render = () => { if (!dead) view.render({ rows, update, updateAll, dismiss, restartNow, reload }) }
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
    if (!result.ok) Object.assign(row, { phase: 'error', msg: result.message })
    else Object.assign(row, { from: row.to, phase: result.restart ? 'restart' : 'done', canRestart: await restart.supported() })
    render()
  }

  /** Update every waiting row, one after another (the plugin manager does one install at a time). */
  async function updateAll() {
    for (const [name, row] of [...rows]) if (row.phase === 'idle' && !row.blocked) await update(name)
  }

  /** One restart applies every pending update, so every waiting row moves together. */
  async function restartNow() {
    const waiting = [...rows.values()].filter(r => r.phase === 'restart' || r.phase === 'done')
    for (const r of waiting) Object.assign(r, { was: r.phase, phase: 'restarting', msg: '' })
    render()
    const result = await restart.run()
    if (result.ok) return reload()
    for (const r of waiting) Object.assign(r, { phase: r.was, msg: result.message })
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
