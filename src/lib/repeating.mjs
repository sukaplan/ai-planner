import { date, shift } from './planner.mjs'

export function repeatingPlan(text) {
  const words = ['one', 'two', 'three', 'four', 'five', 'six', 'seven']
  const normalized = text
    .toLowerCase()
    .replace(/\b(one|two|three|four|five|six|seven)\b/g, (word) =>
      String(words.indexOf(word) + 1),
    )
  const match = normalized.match(
    /\b([1-7])\s*(?:times?|sessions?|days?|x)\s*(?:a|per|each|every)?\s*week\b/,
  )
  if (!match) return null
  const minutes = Number(
    normalized.match(/\b(\d+)\s*(?:minutes?|mins?)\b/)?.[1] || 15,
  )
  const count = Number(match[1])
  const action = /\bread(?:ing)?\b/i.test(text)
    ? `Read for at least ${minutes} minutes`
    : text
        .replace(
          /\s*[,;]?\s*(?:at least\s*)?[1-7]\s*(?:times?|sessions?|days?|x)\s*(?:a|per|each|every)?\s*week.*$/i,
          '',
        )
        .trim()
  return {
    title: text,
    repeat: { count, minutes },
    steps: Array.from({ length: count }, () => [action, minutes, action]),
  }
}

export function repeatingWeek(start, count, end) {
  const weekday = (date(start).getDay() + 6) % 7
  const remaining = 7 - weekday
  // Keep a full weekly target on distinct days. A short first week rolls forward.
  if (remaining < count && !end) start = shift(start, remaining)
  const offset = (date(start).getDay() + 6) % 7
  const length = 7 - offset
  const days = Array.from(
    { length: count },
    (_, i) =>
      offset + (count === 1 ? 0 : Math.floor((i * (length - 1)) / (count - 1))),
  )
  return {
    start,
    end,
    days,
    kinds: days.map(() => -1),
    time: '',
    routine: true,
  }
}
