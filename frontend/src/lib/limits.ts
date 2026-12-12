// Copied from the Limits table in docs/api.md, which the backend's app/limits.py follows too.
// Change them together. The backend may keep a database size instead of the API limit, such as
// EMAIL_MAX_LENGTH = 255 (the column) where api.md allows 254 for an email.
export const NAME_MAX = 100
export const EMAIL_MAX_BYTES = 254
export const PASSWORD_MIN = 8
export const PASSWORD_MAX_BYTES = 72
export const EVENT_CODE_MAX = 50
export const EVENT_TEXT_MAX = 200
// A string, because money never goes through Number.
export const PRICE_MAX = '99999999.99'
export const SEATS_MAX = 100000
export const TICKETS_MAX = 100000
