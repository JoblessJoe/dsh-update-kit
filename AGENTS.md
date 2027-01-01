# Project instructions

dsh-update-kit: shared update card bundled into Jo's dsh plugins.

- One concern per file, small functions, no magic numbers (see `src/constants.js`). Tests mirror `src/`.
- Zero runtime dependencies; plain ESM. Only talks to dsh's own `ctx.remote.pluginManager`; no other plugin required.
- Keep the repo clean: no backups, no scratch files. Run `npm test` before finishing.
- No AI attribution in commits, code or docs.
