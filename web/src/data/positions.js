export function distanceAt(timeline, code, t) {
  const values = timeline.drivers[code]
  if (!values) throw new Error(`No timeline for ${code}`)
      
  const {start, step} = timeline
  const rawIndex = (t - start) / step
  const index = Math.max(0, Math.min(rawIndex, values.length - 1))

  const before = Math.floor(index)
  const after = Math.min(before + 1, values.length - 1)
  const fraction = index - before

  return values[before] + (values[after] - values[before]) * fraction
}
