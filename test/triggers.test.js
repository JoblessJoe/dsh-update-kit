import test from 'node:test'
import assert from 'node:assert/strict'
import { installRefreshTriggers } from '../src/triggers.js'

const fakeDoc = () => {
  const l = {}
  return { visibilityState: 'visible', addEventListener: (t, f) => { l[t] = f }, removeEventListener: (t) => { delete l[t] }, fire: (t, e) => l[t]?.(e), listeners: l }
}
const click = (hasIcon) => ({ target: { closest: () => ({ querySelector: () => (hasIcon ? {} : null) }) } })

test('clicking the Plugins icon checks now, but not twice within the gap', () => {
  const doc = fakeDoc(); let t = 1_000_000, calls = 0
  installRefreshTriggers(() => { calls++ }, doc, () => t)
  doc.fire('click', click(true)); doc.fire('click', click(true))
  assert.equal(calls, 1)
  t += 6_000; doc.fire('click', click(true))
  assert.equal(calls, 2)
})

test('clicks elsewhere do nothing', () => {
  const doc = fakeDoc(); let calls = 0
  installRefreshTriggers(() => { calls++ }, doc, () => 1_000_000)
  doc.fire('click', click(false)); doc.fire('click', { target: {} })
  assert.equal(calls, 0)
})

test('returning to the tab checks, a hidden tab does not, and the remover detaches', () => {
  const doc = fakeDoc(); let t = 1_000_000, calls = 0
  const off = installRefreshTriggers(() => { calls++ }, doc, () => t)
  doc.visibilityState = 'hidden'; doc.fire('visibilitychange')
  assert.equal(calls, 0)
  doc.visibilityState = 'visible'; doc.fire('visibilitychange')
  assert.equal(calls, 1)
  off()
  assert.deepEqual(Object.keys(doc.listeners), [])
})
