export const API_BASE = '/dsh-market/api/v1'
export const GLOBAL_KEY = '__dshUpdateKit'
export const DISMISS_KEY = 'dshUpdateKit.dismissed'
export const FIRST_CHECK_MS = 3_000
export const CHECK_EVERY_MS = 6 * 3_600_000
export const POLL_MS = 1_000
export const POLL_LIMIT = 900 // 15 min of polling, then give up
export const TERMINAL_FAILED = ['failed', 'cancelled', 'rolled-back']
