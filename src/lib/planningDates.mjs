import { shift } from './planner.mjs'

// A historical start is context. New obligations begin no earlier than today.
export function planningDates(start, window, today) {
  const original = window?.day || start
  const day = original < today ? today : original
  return {
    day,
    startedOn: original < today ? original : undefined,
    window: window && {
      ...window,
      day,
      end: window.end < day
        ? shift(day, Math.max(0, (Date.parse(window.end) - Date.parse(original)) / 86400000))
        : window.end,
      kind: window.kind === 'month' && original < today ? 'range' : window.kind,
    },
  }
}
