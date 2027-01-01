import test from 'node:test'
import assert from 'node:assert/strict'
import { createApi } from '../src/api.js'

const reply = (body, ok = true) => async () => ({ ok, status: ok ? 200 : 401, json: async () => body })

test('summary returns the package list, empty when absent', async () => {
  assert.deepEqual(await createApi(reply({ packages: [{ name: 'a' }] })).summary(), [{ name: 'a' }])
  assert.deepEqual(await createApi(reply({})).summary(), [])
})

test('non-2xx throws with the status', async () => {
  await assert.rejects(createApi(reply({}, false)).capabilities(), /401/)
})

test('startUpdate posts the package and unwraps operationId', async () => {
  let seen
  const api = createApi(async (url, init) => { seen = { url, init }; return { ok: true, json: async () => ({ operation: { operationId: 'x-1' } }) } })
  assert.equal(await api.startUpdate('p'), 'x-1')
  assert.equal(seen.url, '/dsh-market/api/v1/updates')
  assert.equal(seen.init.method, 'POST')
  assert.deepEqual(JSON.parse(seen.init.body), { packageName: 'p' })
})

test('operation accepts wrapped and bare responses', async () => {
  assert.equal((await createApi(reply({ operation: { state: 'running' } })).operation('i')).state, 'running')
  assert.equal((await createApi(reply({ state: 'queued' })).operation('i')).state, 'queued')
})
