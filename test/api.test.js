import test from 'node:test'
import assert from 'node:assert/strict'
import { createApi } from '../src/api.js'

const listed = (versions) => ({ listVersions: async () => ({ ok: true, value: { status: 'listed', installed: '1.0.0', registry: 'r', versions } }) })
const v = (version, extra = {}) => ({ version, prerelease: false, bundle: true, tags: [], ...extra })

test('latest picks the newest stable compatible version', async () => {
  const api = createApi(() => listed([v('3.0.0-rc.1', { prerelease: true }), v('2.0.0', { incompatible: {} }), v('1.5.0'), v('1.2.0')]))
  assert.deepEqual(await api.latest('p'), { installed: '1.0.0', registry: 'r', target: '1.5.0', newest: '2.0.0', blocked: false })
})

test('latest is blocked when every newer version is incompatible', async () => {
  const r = await createApi(() => listed([v('2.0.0', { incompatible: {} })])).latest('p')
  assert.deepEqual([r.target, r.newest, r.blocked], [null, '2.0.0', true])
})

test('latest skips deprecated and non-bundle versions, and refusals', async () => {
  assert.equal(await createApi(() => listed([v('2.0.0', { deprecated: 'x' }), v('1.1.0', { bundle: false })])).latest('p'), null)
  assert.equal(await createApi(() => ({ listVersions: async () => ({ ok: true, value: { status: 'refused' } }) })).latest('p'), null)
  assert.equal(await createApi(() => ({ listVersions: async () => ({ ok: false, error: { message: 'x' } }) })).latest('p'), null)
})

const manager = (answer) => ({ updateBundle: async (...args) => { manager.args = args; return answer } })

test('update passes version, registry and a request id', async () => {
  const m = manager({ ok: true, value: { step: 'install', result: { application: 'applied' } } })
  assert.deepEqual(await createApi(() => m, () => 'rid').update('p', '1.5.0', 'reg'), { ok: true, restart: false })
  assert.deepEqual(manager.args, ['p', '1.5.0', { registry: 'reg', requestId: 'rid' }])
})

test('restart-required is reported', async () => {
  const m = manager({ ok: true, value: { step: 'install', result: { application: 'restart-required' } } })
  assert.equal((await createApi(() => m).update('p', '2', null)).restart, true)
})

test('failed, wrong step, refused and thrown all give ok:false', async () => {
  const failed = manager({ ok: true, value: { step: 'install', result: { application: 'failed' } } })
  const restored = manager({ ok: true, value: { step: 'restore', result: { application: 'applied' } } })
  const refused = manager({ ok: false, error: { message: 'nope' } })
  const thrown = { updateBundle: async () => { throw new Error('boom') } }
  for (const m of [failed, restored, refused, thrown]) assert.equal((await createApi(() => m).update('p', '2', null)).ok, false)
  assert.equal((await createApi(() => refused).update('p', '2', null)).message, 'nope')
})

test('no live plugin manager: latest is null and update reports it, nothing throws', async () => {
  const api = createApi(() => null)
  assert.equal(await api.latest('p'), null)
  assert.equal((await api.update('p', '2', null)).ok, false)
})
