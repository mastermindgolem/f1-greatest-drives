function gridOffset(timeline, code) {
  return timeline.gridOffsets?.[code] ?? 0
}

function withGrid(raw, offset) {
  return raw < 1 ? raw - offset * (1 - raw) : raw
}

function withoutGrid(distance, offset) {
  return distance < 1 ? (distance + offset) / (1 + offset) : distance
}

export function distanceAt(timeline, code, t) {
  const values = timeline.drivers[code]
  if (!values) throw new Error(`No timeline for ${code}`)

  const { start, step } = timeline
  const rawIndex = (t - start) / step
  const index = Math.max(0, Math.min(rawIndex, values.length - 1))

  const before = Math.floor(index)
  const after = Math.min(before + 1, values.length - 1)
  const fraction = index - before
  const raw = values[before] + (values[after] - values[before]) * fraction

  return withGrid(raw, gridOffset(timeline, code))
}

export function timeReaching(timeline, code, distance) {
  const values = timeline.drivers[code]
  if (!values) throw new Error(`No timeline for ${code}`)

  const raw = withoutGrid(distance, gridOffset(timeline, code))
  if (raw > values.at(-1)) return null

  let low = 0
  let high = values.length - 1
  while (low < high) {
    const middle = (low + high) >> 1
    if (values[middle] < raw) low = middle + 1
    else high = middle
  }
  if (low === 0) return timeline.start

  const before = values[low - 1]
  const after = values[low]
  const fraction = after > before ? (raw - before) / (after - before) : 1

  return timeline.start + (low - 1 + fraction) * timeline.step
}

export function officialPositionAt(timeline, code, time) {
  const changes = timeline.positions?.[code]
  if (!changes?.length) return null

  let position = changes[0][1]
  for (const [changeTime, changePosition] of changes) {
    if (changeTime > time) break
    position = changePosition
  }

  return position
}
