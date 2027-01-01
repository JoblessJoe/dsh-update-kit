import { execFile } from 'node:child_process'

const DELAY_MS = 300 // let the HTTP reply land before the process goes away

/** Start the restart chosen by detectRestartMode. Resolves { ok } or { ok:false, error }. */
export function performRestart(how, { run = execFile, execve = (...a) => process.execve(...a), later = setTimeout } = {}) {
  if (how.mode === 'systemd') {
    const scope = how.user ? ['--user'] : []
    const args = [...scope, '--on-active=1', '--timer-property=AccuracySec=100ms', 'systemctl', ...scope, 'restart', how.unit]
    return new Promise(resolve => run('systemd-run', args, { timeout: 10_000 },
      (err, _out, stderr) => resolve(err ? { ok: false, error: (stderr || err.message).trim() } : { ok: true })))
  }
  if (how.mode === 'in-place') {
    // ponytail: abrupt execve, no graceful session shutdown. Add a ctx.appExit hook if dsh exposes one.
    later(() => execve(process.execPath, [process.execPath, ...process.execArgv, ...process.argv.slice(1)], process.env), DELAY_MS)
    return Promise.resolve({ ok: true })
  }
  return Promise.resolve({ ok: false, error: 'restart is not supported here' })
}
