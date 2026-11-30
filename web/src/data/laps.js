export function lapAtTime(time, laps) {
  let previousLap = 0

  for (const lap of laps) {
    const start = lap.startTime
    const end = lap.endTime
    if (time < start) return previousLap
    if (time <= end) {
      const fraction = (time - start) / (end - start)
      return lap.lapNumber - 1 + fraction
    }

    previousLap = lap.lapNumber
  }

  return previousLap
}

export function positionAtLap(lap, points) {
  if (lap <= points[0].lap) {
    return points[0].position
  }

  for (let i = 1; i < points.length; i += 1) {
    const before = points[i - 1]
    const after = points[i]

    if (lap <= after.lap) {
      const fraction =
        (lap - before.lap) /
        (after.lap - before.lap)

      return before.position +
        fraction * (after.position - before.position)
    }
  }

  return points.at(-1).position
}

export function positionPoints(driver, laps) {
  const gridPoint = {
    lap: 0,
    position: driver.grid,
  }

  const lapPoints = laps
    .filter(lap => lap.position !== null)
    .map(lap => ({
      lap: lap.lapNumber,
      position: lap.position,
    }))

  return [gridPoint, ...lapPoints]
}

export function gapPoints(laps, focusCode, trackStatus) {
  const focusLaps = laps[focusCode] ?? []
  const points = []

  for (let i = 0; i < focusLaps.length; i++) {
    const focusLap = focusLaps[i]

    if (focusLap.position === null || focusLap.endTime === null) {
      points.push({
        lap: focusLap.lapNumber,
        gap: null,
      })
      continue
    }

    const compPos = focusLap.position === 1 ? 2 : 1

    const compLap = Object.values(laps)
      .map(laps => laps.find(lap =>
        lap.lapNumber === focusLap.lapNumber &&
        lap.position === compPos &&
        lap.endTime !== null
      ))
      .find(lap => lap !== undefined)

    if (!compLap) {
      points.push({
        lap: focusLap.lapNumber,
        gap: null,
      })
      continue
    }

    const underControl = trackStatus.some(status =>
      focusLap.startTime < status.end && focusLap.endTime > status.start
    )

    const prevLap = focusLaps[i - 1]

    const rsLap =
      prevLap?.endTime !== null &&
      prevLap?.endTime !== undefined &&
      focusLap.startTime !== null &&
      focusLap.startTime - prevLap.endTime > 0.02

    points.push({
      lap: focusLap.lapNumber,
      gap: underControl || rsLap ? null : focusLap.endTime - compLap.endTime
    })
  }

  return points
}
