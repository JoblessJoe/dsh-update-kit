import { API_BASE } from './constants.js'

/** Thin client for dshmarket's update API v1. `fetchFn` is injectable for tests. */
export function createApi(fetchFn = (...a) => fetch(...a)) {
  const call = async (path, init = {}) => {
    const res = await fetchFn(API_BASE + path, { headers: { accept: 'application/json' }, ...init })
    if (!res.ok) throw new Error(String(res.status))
    return res.json()
  }
  const post = (path, body) =>
    call(path, { method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const op = (d) => d.operation ?? d
  return {
    capabilities: () => call('/capabilities'),
    summary: async () => (await call('/updates/summary')).packages ?? [],
    startUpdate: async (packageName) => op(await post('/updates', { packageName })).operationId,
    operation: async (id) => op(await call('/operations?operationId=' + encodeURIComponent(id))),
    restart: () => post('/restart', {}),
  }
}
