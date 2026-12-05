export function leaderFastestLaps(laps, focus) {
  const timed = Object.entries(laps)
    .flatMap(([code, rows]) => rows
      .filter(row => row.lapTime !== null && row.endTime !== null)
      .map(row => ({ code, ...row })))
    .sort((a, b) => a.endTime - b.endTime)

  const events = []
  let best = Infinity
  for (const row of timed) {
    if (row.lapTime >= best) continue
    const previous = best
    best = row.lapTime
    if (row.code !== focus || row.position !== 1) continue
    events.push({
      time: row.endTime,
      lap: row.lapNumber,
      lapTime: row.lapTime,
      improvement: Number.isFinite(previous) ? previous - row.lapTime : null
    })
  }
  return events
}
