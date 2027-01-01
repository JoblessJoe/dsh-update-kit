import test from 'node:test'
import assert from 'node:assert/strict'
import { createKit } from '../src/kit.js'

const setup = (packages, dismissedPairs = []) => {
  const drawn = []
  const api = { capabilities: async () => ({}), summary: async () => packages, startUpdate: async () => 'i', operation: async () => ({ state: 'succeeded' }) }
  const dismissed = { has: (n, v) => dismissedPairs.some(([a, b]) => a === n && b === v), add: (n, v) => dismissedPairs.push([n, v]) }
  const kit = createKit({ api, dismissed, view: { render: (s) => drawn.push(s.rows.size), destroy() {} } })
  return { kit, drawn, dismissedPairs }
}
const pkg = (name, to = '2') => ({ name, installedVersion: '1', latestVersion: to })

test('only watched, not-dismissed packages get a row', async () => {
  const { kit } = setup([pkg('a'), pkg('b'), pkg('c')], [['c', '2']])
  kit.names.add('a'); kit.names.add('c')
  await kit.check()
  assert.deepEqual([...kit.rows.keys()], ['a'])
  kit.destroy()
})

test('dismiss stores the target version and removes the row', async () => {
  const drawn = []
  const pairs = []
  const api = { capabilities: async () => ({}), summary: async () => [pkg('a', '9')] }
  const kit = createKit({ api, dismissed: { has: () => false, add: (n, v) => pairs.push([n, v]) }, view: { render: (s) => drawn.push(s), destroy() {} } })
  kit.names.add('a')
  await kit.check()
  drawn.at(-1).dismiss('a')
  assert.deepEqual(pairs, [['a', '9']])
  assert.equal(kit.rows.size, 0)
  kit.destroy()
})

test('a failing api leaves no rows and does not throw', async () => {
  const drawn = []
  const kit = createKit({ api: { capabilities: async () => { throw new Error('404') } }, dismissed: { has: () => false }, view: { render: (s) => drawn.push(s.rows.size), destroy() {} } })
  kit.names.add('a')
  await kit.check()
  assert.deepEqual(drawn, [0])
  kit.destroy()
})

test('removing a plugin drops its row', async () => {
  const { kit } = setup([pkg('a')])
  kit.names.add('a')
  await kit.check()
  kit.remove('a')
  assert.equal(kit.rows.size, 0)
  kit.destroy()
})
