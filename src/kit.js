import { CHECK_EVERY_MS, FIRST_CHECK_MS } from './constants.js'

/**
 * Shared state for all plugins that bundle the kit: which packages to watch, what is outdated,
 * the update queue and the check timer. `view` draws; `api`/`restart`/`dismissed` are injected.
 * Row phases: idle | queued | running | done | restart | restarting | error.
 */
export function createKit({ api, restart, dismissed, view, reload = () => location.reload() }) {
  const names = new Set()
  const rows = new Map() // name -> { from, to, newest, registry, blocked, phase, msg, canRestart }
  let open = false // the overview panel; the card starts as a small pill
  let timer = 0
  let dead = false

  const render = () => { if (!dead) view.render({ rows, open, toggle, update, updateAll, dismiss, dismissAll, restartNow, reload }) }
  const schedule = (ms) => { if (!dead) { clearTimeout(timer); timer = setTimeout(check, ms) } }
  const toggle = () => { open = !open; render() }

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

  async function install(name) {
    const row = rows.get(name)
    Object.assign(row, { phase: 'running', msg: '' }); render()
    const result = await api.update(name, row.to, row.registry)
    if (!result.ok) Object.assign(row, { phase: 'error', msg: result.message })
    else {
      Object.assign(row, { from: row.to, phase: result.restart ? 'restart' : 'done', canRestart: result.restart && await restart.supported() })
      if (result.restart) open = true // the user has to act: show the panel
    }
    render()
  }

  function update(name) {
    const row = rows.get(name)
    if (row && (row.phase === 'idle' || row.phase === 'error') && !row.blocked) return install(name)
  }

  /** Queue every waiting row, then install them one after another (one install at a time). */
  async function updateAll() {
    const queue = [...rows].filter(([, r]) => (r.phase === 'idle' || r.phase === 'error') && !r.blocked).map(([n]) => n)
    for (const n of queue) rows.get(n).phase = 'queued'
    open = true
    render()
    for (const n of queue) if (rows.get(n)?.phase === 'queued') await install(n)
  }

  /** One restart applies every pending update, so every waiting row moves together. */
  async function restartNow() {
    const waiting = [...rows.values()].filter(r => r.phase === 'restart')
    for (const r of waiting) Object.assign(r, { phase: 'restarting', msg: '' })
    render()
    const result = await restart.run()
    if (result.ok) return reload()
    for (const r of waiting) Object.assign(r, { phase: 'restart', msg: result.message })
    render()
  }

  function dismiss(name) {
    const row = rows.get(name)
    dismissed.add(name, row.to ?? row.newest)
    rows.delete(name)
    render()
  }

  function dismissAll() {
    for (const [name, row] of [...rows]) if (row.phase === 'idle') { dismissed.add(name, row.to ?? row.newest); rows.delete(name) }
    render()
  }

  return {
    names, rows, check, render,
    add(name) { names.add(name); schedule(FIRST_CHECK_MS) },
    // A plugin being updated unloads and reloads itself: keep its row so the queue survives that.
    remove(name) { names.delete(name); if (rows.get(name)?.phase === 'idle') rows.delete(name); render() },
    destroy() { dead = true; clearTimeout(timer); view.destroy() },
  }
}
