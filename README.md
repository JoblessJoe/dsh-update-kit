# dsh-update-kit

One shared "plugin update available" card for DeepSeek Harness (dsh) plugins.

When a plugin that bundles the kit is outdated, a small card appears bottom-right with **Update** and **Later**. Update installs through dsh's built-in plugin manager, then offers **Reload**. Every plugin on the page shares one card. It also tells you when a newer version needs a different dsh.

## Use it

```sh
npm i -D dsh-update-kit        # or: npm i -D github:JoblessJoe/dsh-update-kit
```

1. In the plugin's client entry, inject dsh's remote services:

   ```js
   export const inject = [/* your services */, 'slots', 'remote', 'remote:pluginManager']
   ```

2. In `apply(ctx)`:

   ```js
   import { registerUpdateNotice } from 'dsh-update-kit'

   export function apply(ctx) {
     ctx.effect(() => registerUpdateNotice(ctx, 'your-package-name'), 'your-plugin: update notice')
   }
   ```

3. **Restart button:** in the plugin's *host* `apply(ctx)` add the restart route (the first plugin that loads claims it, the others skip):

   ```js
   import { registerUpdateHost } from 'dsh-update-kit/host'

   export function apply(ctx) {
     ctx.effect(() => registerUpdateHost(ctx), 'your-plugin: update restart route')
   }
   ```

4. Bundle it into `lib/client.js` (esbuild does this for a dev dependency; keep `react` external, dsh provides it; `react` is an optional peer, only the client bundle uses it). Users need nothing extra.

## How it works

- **No third-party plugin needed.** It uses dsh's own plugin manager (`ctx.remote.pluginManager`): `listVersions` asks the registry the plugin was installed from, `updateBundle` installs in place. Same engine as dsh's Plugins page.
- A **blue dot** appears on the sidebar's Plugins icon while updates wait (pure CSS, keyed to the plugin pinwheel icon), and an **Updates** tab on dsh's Plugins page (`plugins.tab` slot) shows the same overview, **Update all** and queue inside the normal plugin UI.
- Re-checks every 15 min, when the tab regains focus, and right when the user clicks the Plugins icon.
- Shows as a small pill ("3 updates available") that expands into an overview with **Update all**, per-plugin **Update**, and a live queue. It opens itself only when a restart is needed.
- Checks 3 s after load. Only packages registered via `registerUpdateNotice` are shown, in one card shared by all plugins on the page.
- Only stable, non-deprecated versions count. The newest version that is **compatible with the running dsh** is offered. If every newer version needs another dsh, the card says so and offers no button.
- **Update all** appears when 2+ updates wait. **Later** hides that exact version; a newer release shows again.
- After an update dsh hot-loads it: press **Reload** to use the new UI; no restart. Only if dsh reports `restart-required`, the card prompts **Restart now** (one shared button when several wait). The restart goes through the route from step 3: a systemd unit is restarted with `systemd-run`, otherwise dsh re-executes itself in place (Linux/macOS). The page reloads once dsh is back. One restart applies every waiting update.
- No restart route (step 3 skipped, desktop app, Windows, `--port 0`): the card tells the user to restart dsh themselves.
- Not updatable (linked, local or Git installs) or the check fails: the kit stays silent.

## Limits

- Updates plugins installed from an npm registry. Git-installed copies need a commit-pinned spec and are not handled yet.
- Bundled, so a kit fix reaches users only when the plugin is rebuilt and republished.
- No per-step install progress, only "updating…".
- The in-place restart is abrupt (no graceful session shutdown); systemd restarts are clean.

## Develop

`npm test` (node:test, no dependencies). Source is in `src/`, one concern per file; tests in `test/` mirror it.

MIT © Johannes Tebbert
