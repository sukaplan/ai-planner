import { date, shift } from './planner.mjs'
export const activities = ['Strength', 'Walking', 'Yoga']
export const weekdays = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
]
export const weekday = (k) => (date(k).getDay() + 6) % 7
export const workoutIntent = (text) =>
  /\b(?:work(?:ing)?[ -]?outs?|gym|strength train(?:ing)?|yoga|walk(?:ing|s)?|exercis(?:e|ing)|fitness|get fit|lift(?:ing)? weights)\b/i.test(
    text,
  ) &&
  !(
    /\b(?:cancel|buy|book|membership|gear|clothes|shoes|dog|directions|route|reservation|pick up|remind me|tomorrow at|appointment|payment|pay for|after school)\b/i.test(
      text,
    ) || /\d\s*(?:am|pm)\b|\d:\d\d/i.test(text)
  )
export function countsFor(text) {
  text = text
    .toLowerCase()
    .replace(/\b(one|two|three|four|five|six|seven)\b/g, (n) =>
      String(
        ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'].indexOf(n),
      ),
    )
  const kinds = [/strength|weight|lifting/i, /walk/i, /yoga/i]
  const counts = kinds.map((r) => (r.test(text) ? 1 : 0))
  const total = counts.reduce((a, b) => a + b, 0)
  if (!total) {
    const n = Number(
      text.match(
        /\b([1-7])(?: times?| workouts?| days?| sessions?|x)\b/,
      )?.[1] || 3,
    )
    return [Math.floor((n + 2) / 3), Math.floor((n + 1) / 3), Math.floor(n / 3)]
  }
  return counts.map((n, i) => {
    if (!n) return 0
    const activity = ['strength(?: training)?', 'walk(?:ing|s)?', 'yoga'][i]
    const m = text.match(
      new RegExp(
        '([1-7])\\s*(?:x |times? )?' +
          activity +
          '|' +
          activity +
          '(?: sessions?)?\\s*([1-7])',
        'i',
      ),
    )
    return Math.min(
      i ? 7 : 3,
      Number(m?.[1] || m?.[2] || (total === 1 ? 3 : 1)),
    )
  })
}
export function datesFor(week, day) {
  const cursor =
    day < week.start ? week.start : week.end && day > week.end ? week.end : day
  // Seven-day blocks anchored to the chosen start date, including across daylight saving.
  const offset = (weekday(cursor) - weekday(week.start) + 7) % 7
  const start = shift(cursor, -offset)
  return week.days.map((d) => shift(start, (d - weekday(start) + 7) % 7))
}
export const occurs = (week, d) =>
  week.start <= d &&
  (!week.end || d <= week.end) &&
  week.days.includes(weekday(d))
export function displayGoal(a, day) {
  if (!a.week) return { ...a, done: a.done || a.steps.map((_, i) => i < a.at) }
  const past = a.pastWeeks?.find((w) => day <= w.through)
  if (past?.steps) {
    const { days, kinds, time, steps } = past
    a = { ...a, archived: true, week: { ...a.week, days, kinds, time }, steps }
  }
  const dates = datesFor(a.week, day)
  return { ...a, dates, done: dates.map((k) => !!a.history?.[k]) }
}
export const slots = (a) =>
  a.steps
    .map((_, i) => i)
    .filter(
      (i) =>
        !a.week ||
        ((!a.week.end || a.dates[i] <= a.week.end) &&
          !a.taskOptions?.[a.dates[i]]?.deleted),
    )
export const score = (a) => {
  const ids = slots(a)
  return { count: ids.filter((i) => a.done[i]).length, total: ids.length }
}
export function conflicts(events, k, time) {
  const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
  return events.some(
    (a) => a.day === k && a.time && Math.abs(mins(a.time) - mins(time)) < 45,
  )
}
export function arrange({ counts, office, start, time, events, end }) {
  // Evaluate all possible weekly day sets, then assign the most demanding sessions first.
  const total = counts.reduce((a, b) => a + b, 0)
  let best = [],
    cost = Infinity
  for (let mask = 1; mask < 128; mask++) {
    const chosen = Array.from({ length: 7 }, (_, i) => i).filter(
      (i) => mask & (1 << i),
    )
    if (chosen.length !== total) continue
    const score = chosen.reduce((sum, i, n) => {
      const k = shift(start, i)
      const gap = (chosen[n + 1] ?? chosen[0] + 7) - i
      return (
        sum +
        (end && k > end ? 10000 : 0) +
        (conflicts(events, k, time) ? 1000 : 0) +
        (office.includes(weekday(k)) ? 100 : 0) +
        gap * gap
      )
    }, 0)
    if (score < cost) {
      cost = score
      best = chosen
    }
  }
  const rows = []
  for (const j of [0, 2, 1]) {
    for (let n = 0; n < counts[j]; n++) {
      const occupied = rows.filter((r) => r.kind === j)
      const weight = (i) =>
        (office.includes(weekday(shift(start, i))) ? 12 : 0) +
        occupied.reduce(
          (cost, r) =>
            cost +
            (7 - Math.min(Math.abs(i - r.i), 7 - Math.abs(i - r.i))) ** 2,
          0,
        )
      best.sort((a, b) => weight(a) - weight(b) || a - b)
      rows.push({ i: best.shift(), kind: j })
    }
  }
  return rows
    .sort((a, b) => a.i - b.i)
    .map(({ i, kind }) => ({ day: weekday(shift(start, i)), kind }))
}
export function fallback(small) {
  return [
    [
      'Try chair squats and wall push-ups',
      small ? 5 : 15,
      'Try one comfortable sit-to-stand',
    ],
    [
      'Walk a familiar route at an easy pace',
      small ? 5 : 15,
      'Walk to the end of the block',
    ],
    [
      'Practice a gentle seated yoga flow',
      small ? 5 : 10,
      'Try one comfortable seated stretch',
    ],
  ]
}
