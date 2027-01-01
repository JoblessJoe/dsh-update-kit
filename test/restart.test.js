import test from 'node:test'
import assert from 'node:assert/strict'
import { createRestart } from '../src/restart.js'

const res = (body, ok = true, status = 200) => ({ ok, status, json: async () => body })
const noSleep = async () => {}

test('supported reflects the route answer, and a missing route is false', async () => {
  assert.equal(await createRestart(async () => res({ supported: true }), noSleep).supported(), true)
  assert.equal(await createRestart(async () => res({ supported: false }), noSleep).supported(), false)
  assert.equal(await createRestart(async () => res({}, false, 404), noSleep).supported(), false)
  assert.equal(await createRestart(async () => { throw new Error('x') }, noSleep).supported(), false)
})

test('run posts, then waits for a new boot id', async () => {
  let boot = 'a', gets = 0
  const fetchFn = async (_u, init) => {
    if (init?.method === 'POST') return res({ ok: true }, true, 202)
    gets++
    if (gets > 3) boot = 'b' // server "came back" as a new process
    return res({ supported: true, boot })
  }
  assert.deepEqual(await createRestart(fetchFn, noSleep).run(), { ok: true })
})

test('run reports a refused restart and an unreachable host', async () => {
  const refused = async (_u, init) => (init?.method === 'POST' ? res({ error: 'nope' }, false, 409) : res({ boot: 'a' }))
  assert.deepEqual(await createRestart(refused, noSleep).run(), { ok: false, message: 'nope' })
  const down = async (_u, init) => { if (init?.method === 'POST') throw new Error('net'); return res({ boot: 'a' }) }
  assert.deepEqual(await createRestart(down, noSleep).run(), { ok: false, message: 'net' })
})

test('run gives up when the boot id never changes', async () => {
  const same = async (_u, init) => (init?.method === 'POST' ? res({}, true, 202) : res({ boot: 'a' }))
  assert.match((await createRestart(same, noSleep).run()).message, /did not come back/)
})
