export const RESTART_ROUTE = 'api/dsh-update-kit/restart' // relative, so it works under a path prefix
const WAIT_TRIES = 120

/** Client for the host half's restart route. All deps injectable for tests. */
export function createRestart(fetchFn = (...a) => fetch(...a), sleep = (ms) => new Promise(r => setTimeout(r, ms))) {
  const info = async () => {
    try { const r = await fetchFn(RESTART_ROUTE, { cache: 'no-store' }); return r.ok ? await r.json() : null } catch { return null }
  }
  return {
    /** Does the host half exist and know how to restart this dsh? */
    supported: async () => (await info())?.supported === true,
    /** Restart, then wait until a server with a different boot id answers. Resolves { ok, message? }. */
    async run() {
      const before = await info()
      let res
      try { res = await fetchFn(RESTART_ROUTE, { method: 'POST' }) } catch (e) { return { ok: false, message: e.message } }
      if (!res.ok) return { ok: false, message: (await res.json().catch(() => ({}))).error ?? `HTTP ${res.status}` }
      for (let i = 0; i < WAIT_TRIES; i++) {
        await sleep(1000)
        const now = await info()
        if (now?.boot && now.boot !== before?.boot) return { ok: true }
      }
      return { ok: false, message: 'dsh did not come back within 2 minutes' }
    },
  }
}
