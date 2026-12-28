import { fmt, key } from './planner.mjs'

export const today = () => key(new Date())
export const monthName = (k) => fmt(k, { month: 'long', year: 'numeric' })
export const timeLabel = (t) =>
  t
    ? (+t.slice(0, 2) % 12 || 12) +
      t.slice(2) +
      (+t.slice(0, 2) >= 12 ? ' PM' : ' AM')
    : 'All day'
export const labelWindow = (w) => {
  if (!w) return ''
  if (w.kind === 'month') return monthName(w.day)
  if (w.kind === 'day') return fmt(w.day, { dateStyle: 'medium' })
  return (
    fmt(
      w.day,
      w.day.slice(0, 4) === w.end.slice(0, 4)
        ? undefined
        : { dateStyle: 'medium' },
    ) +
    ' – ' +
    fmt(w.end, { dateStyle: 'medium' })
  )
}
export const contains = (w, k) => !!w && w.day <= k && k <= w.end
export const firstDay = (w, k) => (contains(w, k) ? k : w.day)
