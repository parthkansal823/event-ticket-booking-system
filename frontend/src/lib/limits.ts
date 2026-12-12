// Copied from the Limits table in docs/api.md, like the backend's app/limits.py.
// The two must change together.
export const NAME_MAX = 100
export const EMAIL_MAX = 254
export const PASSWORD_MIN = 8
export const PASSWORD_MAX_BYTES = 72
export const EVENT_CODE_MAX = 50
export const EVENT_TEXT_MAX = 200
// A string, because money never goes through Number.
export const PRICE_MAX = '99999999.99'
export const SEATS_MAX = 100000
