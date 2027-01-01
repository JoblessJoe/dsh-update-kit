/**
 * Watch `packageName` for updates and show the shared update card. Returns a disposer; call it inside `ctx.effect`.
 * The plugin's client must inject `slots`, `remote` and `remote:pluginManager`. `ctx` is a dsh client context.
 */
export function registerUpdateNotice(ctx: unknown, packageName: string): () => void
