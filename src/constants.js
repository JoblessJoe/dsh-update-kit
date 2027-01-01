export const GLOBAL_KEY = '__dshUpdateKit.v2'  // bumped with the shape: an older bundled kit must not receive this one's object
export const DISMISS_KEY = 'dshUpdateKit.dismissed'
export const FIRST_CHECK_MS = 3_000
export const CHECK_EVERY_MS = 15 * 60_000
export const CLICK_REFRESH_GAP_MS = 5_000 // clicking the Plugins icon re-checks, at most this often
export const FOCUS_REFRESH_GAP_MS = 2 * 60_000 // coming back to the tab re-checks, at most this often
export const TAB_ID = 'dsh-update-kit'
