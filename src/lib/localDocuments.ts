export const localHeaders = { 'X-Arknights-Local-Write': '1' }
export const localRequest = { mode: 'same-origin', credentials: 'omit', redirect: 'error', cache: 'no-store' } as const

export function isLocalApp() {
  return typeof window !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
}
