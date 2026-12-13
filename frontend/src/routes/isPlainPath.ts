// A path on this site only: "/" first, and then neither "/" nor "\", which browsers read
// as the start of another site ("//evil.com", "/\evil.com") (F-97).
export function isPlainPath(from: unknown): from is string {
  return typeof from === 'string' && from[0] === '/' && from[1] !== '/' && from[1] !== '\\'
}
