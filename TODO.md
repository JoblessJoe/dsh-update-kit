# TODO

- [ ] **Survive a slow `updateBundle`.** A gateway `upstream-timeout` (seen 2027-01-01 on `/api/pluginManager/updateBundle` via dsh-passwords) can kill an update midway and leave the plugin removed from `dsh.profile.bundles`. After any error, re-read the real state (`listVersions` / bundle list) instead of trusting the failed response, and tell the user if the plugin is no longer active. Consider a longer gateway timeout for that path.
- [ ] **Run one real multi-plugin update end to end** through the new pill / Updates tab (only mocked installs and real version checks were tested so far).
- [ ] Git-installed plugins (`update: 'git'`) are not handled, only registry installs.
- [ ] Per-step install progress (today only "Installing…"); in-place restart is abrupt.
