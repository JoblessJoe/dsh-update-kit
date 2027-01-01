import test from 'node:test'
import assert from 'node:assert/strict'
import { createDismissed } from '../src/dismissed.js'

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) } }

test('dismissal is per version', () => {
  const d = createDismissed(memory())
  d.add('p', '2')
  assert.equal(d.has('p', '2'), true)
  assert.equal(d.has('p', '3'), false)
})

test('corrupt or blocked storage never throws', () => {
  const bad = { getItem: () => '{nope', setItem: () => { throw new Error('quota') } }
  const d = createDismissed(bad)
  assert.equal(d.has('p', '1'), false)
  d.add('p', '1')
})
