import test from 'node:test'
import assert from 'node:assert/strict'
import { detectRestartMode } from '../src/host/mode.js'
import { performRestart } from '../src/host/perform.js'
import { handleRestart } from '../src/host/index.js'

const base = { platform: 'linux', env: {}, argv: ['node', 'dsh', 'web'], versions: {}, cgroup: '', execve: true }

test('systemd user unit is detected from the cgroup', () => {
  const how = detectRestartMode({ ...base, env: { INVOCATION_ID: 'x' }, cgroup: '0::/user.slice/user-1000.slice/user@1000.service/app.slice/dsh-web.service\n' })
  assert.deepEqual(how, { mode: 'systemd', unit: 'dsh-web.service', user: true })
})

test('system unit is not a user unit', () => {
  const how = detectRestartMode({ ...base, env: { INVOCATION_ID: 'x' }, cgroup: '0::/system.slice/dsh.service\n' })
  assert.deepEqual(how, { mode: 'systemd', unit: 'dsh.service', user: false })
})

test('plain terminal falls back to in-place, Windows and desktop have none', () => {
  assert.equal(detectRestartMode(base).mode, 'in-place')
  assert.equal(detectRestartMode({ ...base, platform: 'win32' }).mode, null)
  assert.equal(detectRestartMode({ ...base, versions: { electron: '1' } }).mode, null)
  assert.equal(detectRestartMode({ ...base, argv: ['node', 'dsh', '--port', '0'] }).mode, null)
})

test('systemd restart schedules a timer; failures are reported', async () => {
  let seen
  const ok = await performRestart({ mode: 'systemd', unit: 'u.service', user: true }, { run: (cmd, args, _o, cb) => { seen = [cmd, args]; cb(null, '', '') } })
  assert.deepEqual(ok, { ok: true })
  assert.deepEqual(seen[1].slice(-4), ['systemctl', '--user', 'restart', 'u.service'])
  const bad = await performRestart({ mode: 'systemd', unit: 'u', user: false }, { run: (_c, _a, _o, cb) => cb(new Error('x'), '', ' nope ') })
  assert.deepEqual(bad, { ok: false, error: 'nope' })
})

test('in-place restart defers execve', async () => {
  let fn
  const r = await performRestart({ mode: 'in-place' }, { later: (f) => { fn = f }, execve: () => { fn.called = true } })
  assert.deepEqual(r, { ok: true })
  fn(); assert.equal(fn.called, true)
})

test('route: GET reports support, POST restarts, unsupported is 409', async () => {
  const detect = () => ({ mode: 'systemd', unit: 'u', user: true })
  const perform = async () => ({ ok: true })
  assert.equal((await (await handleRestart({ method: 'GET' }, { detect, perform })).json()).supported, true)
  assert.equal((await handleRestart({ method: 'POST' }, { detect, perform })).status, 202)
  assert.equal((await handleRestart({ method: 'POST' }, { detect: () => ({ mode: null, reason: 'x' }), perform })).status, 409)
})
