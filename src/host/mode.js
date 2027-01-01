import { readFileSync } from 'node:fs'

const readCgroup = () => { try { return readFileSync('/proc/self/cgroup', 'utf8') } catch { return '' } }

/**
 * How this dsh process can restart itself: { mode: 'systemd', unit, user } | { mode: 'in-place' } | { mode: null }.
 * Everything is injectable for tests.
 */
export function detectRestartMode({ platform = process.platform, env = process.env, argv = process.argv,
  versions = process.versions, cgroup = platform === 'linux' ? readCgroup() : '', execve = typeof process.execve === 'function' } = {}) {
  if (versions.electron) return { mode: null, reason: 'desktop app' } // the desktop app owns its lifecycle
  const randomPort = argv.some((a, i) => a === '--port=0' || (a === '--port' && argv[i + 1] === '0'))
  if (randomPort) return { mode: null, reason: 'random port' } // a restart would land on another port
  const unit = platform === 'linux' && env.INVOCATION_ID ? /([^/\s]+\.service)\s*$/m.exec(cgroup)?.[1] : undefined
  if (unit) return { mode: 'systemd', unit, user: /user@|\/user\.slice\//.test(cgroup) }
  if (execve && platform !== 'win32') return { mode: 'in-place' }
  return { mode: null, reason: 'no restart method on this platform' }
}
