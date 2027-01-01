import test from 'node:test'
import assert from 'node:assert/strict'
import { createKit } from '../src/kit.js'

const found = (o = {}) => ({ installed: '1', registry: 'r', target: '2', newest: '2', blocked: false, ...o })
const setup = (latest, { update = async () => ({ ok: true, restart: false }), dismissedPairs = [], restart = { supported: async () => true, run: async () => ({ ok: true }) }, reload = () => {} } = {}) => {
  const drawn = []
  const api = { latest: async (n) => latest[n] ?? null, update }
  const dismissed = { has: (n, v) => dismissedPairs.some(([a, b]) => a === n && b === v), add: (n, v) => dismissedPairs.push([n, v]) }
  const kit = createKit({ api, restart, reload, dismissed, view: { render: (s) => drawn.push(s), destroy() {} } })
  return { kit, drawn, dismissedPairs }
}

test('only watched, not-dismissed packages with an update get a row', async () => {
  const { kit } = setup({ a: found(), b: found(), c: found() }, { dismissedPairs: [['c', '2']] })
  kit.names.add('a'); kit.names.add('c'); kit.names.add('none')
  await kit.check()
  assert.deepEqual([...kit.rows.keys()], ['a'])
  kit.destroy()
})

test('dismiss stores the target version and removes the row', async () => {
  const { kit, drawn, dismissedPairs } = setup({ a: found({ target: '9', newest: '9' }) })
  kit.names.add('a')
  await kit.check()
  drawn.at(-1).dismiss('a')
  assert.deepEqual(dismissedPairs, [['a', '9']])
  assert.equal(kit.rows.size, 0)
  kit.destroy()
})

test('update success marks the row done, failure keeps the message for retry', async () => {
  let ok = false
  const { kit, drawn } = setup({ a: found() }, { update: async () => (ok ? { ok: true, restart: true } : { ok: false, message: 'bad' }) })
  kit.names.add('a')
  await kit.check()
  await drawn.at(-1).update('a')
  assert.deepEqual([kit.rows.get('a').phase, kit.rows.get('a').msg], ['error', 'bad'])
  ok = true
  await drawn.at(-1).update('a')
  assert.deepEqual([kit.rows.get('a').phase, kit.rows.get('a').from, kit.rows.get('a').canRestart], ['restart', '2', true])
  kit.destroy()
})

test('a blocked row (no compatible version) cannot be updated', async () => {
  let called = false
  const { kit, drawn } = setup({ a: found({ target: null, newest: '3', blocked: true }) }, { update: async () => { called = true; return { ok: true } } })
  kit.names.add('a')
  await kit.check()
  await drawn.at(-1).update('a')
  assert.equal(called, false)
  kit.destroy()
})

test('a rejecting api leaves no rows and does not throw', async () => {
  const kit = createKit({ api: { latest: async () => { throw new Error('x') } }, dismissed: { has: () => false }, view: { render() {}, destroy() {} } })
  kit.names.add('a')
  await kit.check()
  assert.equal(kit.rows.size, 0)
  kit.destroy()
})

test('removing a plugin drops its row', async () => {
  const { kit } = setup({ a: found() })
  kit.names.add('a')
  await kit.check()
  kit.remove('a')
  assert.equal(kit.rows.size, 0)
  kit.destroy()
})

test('an applied update asks for a reload, not a restart', async () => {
  const { kit, drawn } = setup({ a: found() })
  kit.names.add('a')
  await kit.check()
  await drawn.at(-1).update('a')
  assert.equal(kit.rows.get('a').phase, 'done')
  kit.destroy()
})

test('restartNow moves every waiting row together and reloads on success', async () => {
  let reloaded = false
  const { kit, drawn } = setup({ a: found(), b: found() }, { update: async () => ({ ok: true, restart: true }), reload: () => { reloaded = true } })
  kit.names.add('a'); kit.names.add('b')
  await kit.check()
  await drawn.at(-1).update('a'); await drawn.at(-1).update('b')
  await drawn.at(-1).restartNow()
  assert.equal(reloaded, true)
  assert.deepEqual([...kit.rows.values()].map(r => r.phase), ['restarting', 'restarting'])
  kit.destroy()
})

test('a failed restart returns rows to the prompt with the reason', async () => {
  const { kit, drawn } = setup({ a: found() }, { update: async () => ({ ok: true, restart: true }), restart: { supported: async () => true, run: async () => ({ ok: false, message: 'nope' }) } })
  kit.names.add('a')
  await kit.check()
  await drawn.at(-1).update('a')
  await drawn.at(-1).restartNow()
  assert.deepEqual([kit.rows.get('a').phase, kit.rows.get('a').msg], ['restart', 'nope'])
  kit.destroy()
})

test('updateAll updates idle rows one after another and skips blocked ones', async () => {
  const order = []
  let active = 0, overlap = false
  const update = async (n) => { order.push(n); if (++active > 1) overlap = true; await new Promise(r => setTimeout(r, 5)); active--; return { ok: true, restart: false } }
  const { kit, drawn } = setup({ a: found(), b: found(), c: found({ target: null, newest: '3', blocked: true }) }, { update })
  for (const n of ['a', 'b', 'c']) kit.names.add(n)
  await kit.check()
  await drawn.at(-1).updateAll()
  assert.deepEqual(order, ['a', 'b'])
  assert.equal(overlap, false)
  assert.deepEqual([...kit.rows.values()].map(r => r.phase), ['done', 'done', 'idle'])
  kit.destroy()
})

test('updateAll queues every waiting row, then installs them one after another', async () => {
  const seenPhases = []
  const { kit, drawn } = setup({ a: found(), b: found() }, { update: async (n) => { seenPhases.push([...kit.rows.values()].map(r => r.phase).join('/')); return { ok: true, restart: false } } })
  kit.names.add('a'); kit.names.add('b')
  await kit.check()
  await drawn.at(-1).updateAll()
  assert.deepEqual(seenPhases, ['running/queued', 'done/running'])
  assert.equal(drawn.at(-1).open, true)
  kit.destroy()
})

test('a plugin that reloads mid-update keeps its row; an idle row goes away', async () => {
  const { kit, drawn } = setup({ a: found(), b: found() }, { update: async () => ({ ok: true, restart: false }) })
  kit.names.add('a'); kit.names.add('b')
  await kit.check()
  await drawn.at(-1).update('a')
  kit.remove('a'); kit.remove('b')
  assert.deepEqual([...kit.rows.keys()], ['a'])
  kit.destroy()
})

test('the panel starts closed, toggles, and opens itself when a restart is needed', async () => {
  const { kit, drawn } = setup({ a: found() }, { update: async () => ({ ok: true, restart: true }) })
  kit.names.add('a')
  await kit.check()
  assert.equal(drawn.at(-1).open, false)
  drawn.at(-1).toggle()
  assert.equal(drawn.at(-1).open, true)
  drawn.at(-1).toggle()
  await drawn.at(-1).update('a')
  assert.equal(drawn.at(-1).open, true)
  kit.destroy()
})

test('dismissAll hides idle rows only, remembering their versions', async () => {
  const { kit, drawn, dismissedPairs } = setup({ a: found(), b: found({ target: '5', newest: '5' }) })
  kit.names.add('a'); kit.names.add('b')
  await kit.check()
  drawn.at(-1).dismissAll()
  assert.deepEqual(dismissedPairs, [['a', '2'], ['b', '5']])
  assert.equal(kit.rows.size, 0)
  kit.destroy()
})

test('the indicator is on while an actionable update exists, off when none or only blocked ones', async () => {
  const states = []
  const api = { latest: async (n) => (n === 'a' ? found() : found({ target: null, newest: '3', blocked: true })) }
  const kit = createKit({ api, restart: {}, dismissed: { has: () => false, add() {} }, view: { render() {}, destroy() {} }, indicator: (on) => states.push(on) })
  kit.names.add('b')
  await kit.check()
  assert.equal(states.at(-1), false) // only a blocked row
  kit.names.add('a')
  await kit.check()
  assert.equal(states.at(-1), true)
  kit.destroy()
  assert.equal(states.at(-1), false)
})

test('extra views (the Plugins tab) get the same state and can be removed', async () => {
  const { kit } = setup({ a: found() })
  const seen = []
  const off = kit.addView({ render: (s) => seen.push(s.rows.size), destroy() { seen.push('gone') } })
  kit.names.add('a')
  await kit.check()
  assert.equal(seen.at(-1), 1)
  off()
  assert.equal(seen.at(-1), 'gone')
  kit.destroy()
})

test('overlapping checks are collapsed into one', async () => {
  let calls = 0
  const api = { latest: async () => { calls++; await new Promise(r => setTimeout(r, 10)); return null } }
  const kit = createKit({ api, restart: {}, dismissed: { has: () => false, add() {} }, view: { render() {}, destroy() {} } })
  kit.names.add('a')
  await Promise.all([kit.check(), kit.check(), kit.check()])
  assert.equal(calls, 1)
  kit.destroy()
})

test('while an extra view (the Plugins tab) is open, the floating view gets no rows', async () => {
  const floating = []
  const api = { latest: async () => found() }
  const kit = createKit({ api, restart: {}, dismissed: { has: () => false, add() {} }, view: { render: (s) => floating.push(s.rows.size), destroy() {} } })
  kit.names.add('a')
  await kit.check()
  assert.equal(floating.at(-1), 1)
  const off = kit.addView({ render() {}, destroy() {} })
  assert.equal(floating.at(-1), 0)
  off()
  kit.render()
  assert.equal(floating.at(-1), 1)
  kit.destroy()
})
