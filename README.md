# dsh-update-kit

One shared "plugin update available" card for DeepSeek Harness (dsh) plugins.

When a plugin that bundles the kit is outdated, a small card appears bottom-right with **Update** and **Later**. Update installs through dshmarket, shows progress, then offers **Restart** or **Reload**. Every plugin on the page shares one card.

## Use it

```sh
npm i -D dsh-update-kit
```

In your plugin's client `apply(ctx)`:

```js
import { registerUpdateNotice } from 'dsh-update-kit'

export function apply(ctx) {
  ctx.effect(() => registerUpdateNotice('your-package-name'), 'your-plugin: update notice')
}
```

Bundle it into `lib/client.js` (esbuild does this by default for a dev dependency). Users then need nothing extra, except dshmarket.

## How it works

- Talks only to dshmarket's public [update API v1](https://dshmarket.com) (`/dsh-market/api/v1`): `capabilities`, `updates/summary`, `updates`, `operations`, `restart`.
- Checks 3 s after load, then every 6 h. Only packages registered via `registerUpdateNotice` are shown.
- **Later** hides that exact version; a newer release shows again.
- Restart is offered only if dshmarket reports it as supported; otherwise the card says "restart dsh".
- **No dshmarket, not signed in, or offline: the kit stays silent.** It never shows an error for a failed check.

## Limits

- Needs dshmarket installed (its update API is marked beta).
- Bundled, so a kit fix reaches users only when the plugin is rebuilt and republished.
- It does not yet warn that a plugin is incompatible with the running dsh version.

## Develop

`npm test` (node:test, no dependencies). Source is in `src/`, one concern per file; tests in `test/` mirror it.

MIT © Johannes Tebbert
