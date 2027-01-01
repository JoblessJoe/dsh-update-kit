import test from 'node:test'
import assert from 'node:assert/strict'
import { createKit } from '../src/kit.js'

const found = (o = {}) => ({ installed: '1', registry: 'r', target: '2', newest: '2', blocked: false, ...o })
const setup = (latest, { update = async () => ({ ok: true, restart: false }), dismissedPairs = [] } = {}) => {
  const drawn = []
  const api = { latest: async (n) => latest[n] ?? null, update }
  const dismissed = { has: (n, v) => dismissedPairs.some(([a, b]) => a === n && b === v), add: (n, v) => dismissedPairs.push([n, v]) }
  const kit = createKit({ api, dismissed, view: { render: (s) => drawn.push(s), destroy() {} } })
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
  assert.deepEqual([kit.rows.get('a').phase, kit.rows.get('a').from, kit.rows.get('a').restart], ['done', '2', true])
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
