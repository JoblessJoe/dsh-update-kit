import { randomUUID } from 'node:crypto'
import { detectRestartMode } from './mode.js'
import { performRestart } from './perform.js'

export const RESTART_PATH = '/api/dsh-update-kit/restart'
const OWNER = Symbol.for('dsh-update-kit.host') // modules are bundled per plugin, so the claim lives on globalThis
const BOOT = randomUUID()
const json = (status, body) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

/** Route handler, exported for tests. */
export async function handleRestart(request, { detect = detectRestartMode, perform = performRestart } = {}) {
  const how = detect()
  if (request.method === 'GET') return json(200, { supported: how.mode !== null, mode: how.mode, boot: BOOT })
  if (how.mode === null) return json(409, { ok: false, error: `restart is not supported (${how.reason})` })
  const result = await perform(how)
  return result.ok ? json(202, { ok: true, boot: BOOT }) : json(500, result)
}

/**
 * Host half: adds the restart route the update card calls. Call from a plugin's host `apply(ctx)` inside
 * `ctx.effect(() => registerUpdateHost(ctx), '...')`. Only the first plugin to load claims the route.
 */
export function registerUpdateHost(ctx) {
  if (globalThis[OWNER]) return () => {}
  globalThis[OWNER] = true
  ctx.inject(['connection'], (c) => c.effect(() => c.connection.fetch.register({
    path: RESTART_PATH, methods: ['GET', 'POST'], requestBody: 'buffered', fetch: handleRestart,
  }), 'dsh-update-kit: restart route'))
  return () => { delete globalThis[OWNER] }
}
