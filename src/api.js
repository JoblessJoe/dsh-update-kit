/**
 * dsh's own plugin manager (`ctx.remote.pluginManager`) as the update engine:
 * `listVersions` asks the registry the plugin was installed from, `updateBundle` installs in place.
 * `getManager` returns a LIVE plugin manager or null, and is asked on every call: the plugin that first
 * registered may have been updated and unloaded since. Injectable for tests.
 */
export function createApi(getManager, newId = () => globalThis.crypto.randomUUID()) {
  return {
    /** Newest stable update for `name`: { installed, registry, target, blocked } or null when none/not updatable. */
    async latest(name) {
      const manager = getManager()
      if (!manager) return null
      const answer = await manager.listVersions(name, {})
      if (!answer.ok || answer.value.status !== 'listed') return null
      const { installed, registry, versions } = answer.value
      const stable = versions.filter(v => !v.prerelease && v.bundle && !v.deprecated)
      if (stable.length === 0) return null
      const usable = stable.find(v => !v.incompatible)
      return { installed, registry, target: usable?.version ?? null, newest: stable[0].version, blocked: usable === undefined }
    },
    /** Install `version` over the installed copy. Resolves { ok, restart, message }; never throws. */
    async update(name, version, registry) {
      const manager = getManager()
      if (!manager) return { ok: false, message: 'dsh is not ready, reload and try again' }
      try {
        const answer = await manager.updateBundle(name, version, { registry, requestId: newId() })
        if (!answer.ok) return { ok: false, message: answer.error.message }
        const { step, result } = answer.value
        const failed = result.application === 'failed' || result.application === 'cancelled'
        if (step !== 'install' || failed) return { ok: false, message: `Update ${result.application ?? 'failed'} (${step})` }
        return { ok: true, restart: result.application === 'restart-required' }
      } catch (e) {
        return { ok: false, message: `Update failed (${e.message})` }
      }
    },
  }
}
