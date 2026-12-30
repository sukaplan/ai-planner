// Only the workout schedule leaves the browser. A cleared time skips that day.
export function reminderPlan({ week, history = {}, taskOptions = {} }, today) {
  const { start, end, time, days } = week
  const skip = new Set(
    Object.keys(history).filter((day) => day >= today && history[day]),
  )
  const times = {}
  for (const day of Object.keys(taskOptions).sort()) {
    if (day < today || skip.has(day)) continue
    const slot = taskOptions[day]
    if (slot.deleted || slot.time === '') skip.add(day)
    else if (slot.time) times[day] = slot.time
  }
  return {
    start,
    end,
    time,
    days,
    skip: [...skip].sort().slice(0, 30),
    ...(Object.keys(times).length ? { times } : {}),
  }
}
