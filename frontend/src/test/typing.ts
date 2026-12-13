import userEvent from '@testing-library/user-event'

// Types with no pause between keys. The default pause made long typing tests come near Vitest's
// 5-second limit under load; the limit stays and the typing is faster (F-283, F-288).
export function typeText(field: Element, text: string) {
  return userEvent.setup({ delay: null }).type(field, text)
}
