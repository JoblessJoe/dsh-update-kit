import test from 'node:test'
import assert from 'node:assert/strict'
import { runUpdate } from '../src/runUpdate.js'

const fakeApi = (ops, start = async () => 'id') => {
  const queue = [...ops]
  return { startUpdate: start, operation: async () => queue.shift() }
}
const run = (api) => { const row = { from: '1', to: '2', phase: 'idle' }; return runUpdate(api, 'p', row, () => {}, async () => {}).then(() => row) }

test('progress then success reports restart/refresh flags and installed version', async () => {
  const row = await run(fakeApi([
    { state: 'running', progress: { percent: 40, phase: 'installing' } },
    { state: 'succeeded', installedVersion: '2', outcome: { restartRequired: true, refreshRequired: false } },
  ]))
  assert.deepEqual([row.phase, row.from, row.restart, row.refresh], ['done', '2', true, false])
})

test('failure shows the server message', async () => {
  const row = await run(fakeApi([{ state: 'failed', failure: { message: 'boom' } }]))
  assert.deepEqual([row.phase, row.msg], ['error', 'boom'])
})

test('rolled-back without a message falls back to the state', async () => {
  assert.equal((await run(fakeApi([{ state: 'rolled-back' }]))).msg, 'rolled-back')
})

test('a thrown request becomes an error row', async () => {
  const row = await run(fakeApi([], async () => { throw new Error('403') }))
  assert.deepEqual([row.phase, row.msg], ['error', 'Update failed (403)'])
})
