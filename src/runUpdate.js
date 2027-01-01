import { POLL_LIMIT, POLL_MS, TERMINAL_FAILED } from './constants.js'

/**
 * Start an update and poll it to the end, patching `row` as it goes.
 * `onChange` is called after every patch. `sleep` is injectable for tests.
 */
export async function runUpdate(api, name, row, onChange, sleep = (ms) => new Promise(r => setTimeout(r, ms))) {
  const patch = (p) => { Object.assign(row, p); onChange() }
  patch({ phase: 'running', pct: 0, msg: '' })
  try {
    const id = await api.startUpdate(name)
    for (let i = 0; i < POLL_LIMIT; i++) {
      await sleep(POLL_MS)
      const op = await api.operation(id)
      if (op.state === 'succeeded') {
        return patch({ phase: 'done', from: op.installedVersion ?? row.to, restart: !!op.outcome?.restartRequired, refresh: !!op.outcome?.refreshRequired })
      }
      if (TERMINAL_FAILED.includes(op.state)) return patch({ phase: 'error', msg: op.failure?.message ?? op.state })
      patch({ pct: op.progress?.percent ?? row.pct, msg: op.progress?.phase ?? '' })
    }
    patch({ phase: 'error', msg: 'Timed out waiting for the update' })
  } catch (e) {
    patch({ phase: 'error', msg: `Update failed (${e.message})` })
  }
}
