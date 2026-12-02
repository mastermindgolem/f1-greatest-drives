import { distanceAt, officialPositionAt, timeReaching } from './positions.js'

const SMOOTHING_OFFSETS = [-2, -1, 0, 1, 2]
const SMOOTHING_WEIGHTS = [1, 2, 3, 2, 1]
const DEFAULT_LAP_SECONDS = 90

const lapSecondsCache = new WeakMap()

function typicalLapSeconds(data) {
  if (lapSecondsCache.has(data)) return lapSecondsCache.get(data)

  const times = data.laps[data.race.focusDriver]
    .map(lap => lap.lapTime)
    .filter(lapTime => lapTime !== null)
    .sort((a, b) => a - b)
  const median = times[Math.floor(times.length / 2)] ?? DEFAULT_LAP_SECONDS

  lapSecondsCache.set(data, median)
  return median
}

function relativeMeters(data, code, time) {
  const focus = data.race.focusDriver
  const focusDistance = distanceAt(data.timeline, focus, time)
  const driverDistance = distanceAt(data.timeline, code, time)

  return (
    (focusDistance - driverDistance)
    * data.track.lapLength
  )
}

function smoothed(measure, data, code, time) {
  let sum = 0
  let weight = 0

  SMOOTHING_OFFSETS.forEach((offset, index) => {
    sum += measure(data, code, time + offset) * SMOOTHING_WEIGHTS[index]
    weight += SMOOTHING_WEIGHTS[index]
  })

  return sum / weight
}

export function gapUnitAtTime(data, time) {
  const focus = data.race.focusDriver
  const lapOneEnd = data.laps[focus][0].endTime

  return time < lapOneEnd ? 'distance' : 'time'
}

function relativeGap(data, code, time) {
  const { timeline } = data
  const focus = data.race.focusDriver
  const focusDistance = distanceAt(timeline, focus, time)
  const driverDistance = distanceAt(timeline, code, time)

  const meetingPoint = Math.min(focusDistance, driverDistance)
  const driverTime = timeReaching(timeline, code, meetingPoint)
  const focusTime = timeReaching(timeline, focus, meetingPoint)

  if (driverTime === null || focusTime === null) {
    return (focusDistance - driverDistance) * typicalLapSeconds(data)
  }

  return driverTime - focusTime
}

function smoothedGap(data, code, time) {
  let sum = 0
  let weight = 0

  SMOOTHING_OFFSETS.forEach((offset, index) => {
    sum += relativeGap(data, code, time + offset) * SMOOTHING_WEIGHTS[index]
    weight += SMOOTHING_WEIGHTS[index]
  })

  return sum / weight
}

export function gapsAtTime(data, time) {
  const focus = data.race.focusDriver

  return data.race.drivers
    .filter(driver => driver.laps > 0 && driver.code !== focus)
    .map(driver => ({
      code: driver.code,
      teamColor: driver.teamColor,
      gap: smoothed(relativeGap, data, driver.code, time),
      meters: smoothed(relativeMeters, data, driver.code, time),
    }))
}

export function leaderGapText(data, time, gaps, unit = 'time') {
  if (!gaps) return null

  const focus = data.race.focusDriver
  const focusPosition = officialPositionAt(data.timeline, focus, time)
  const targetPosition = focusPosition === 1 ? 2 : 1

  const rival = data.race.drivers.find(driver => (
    driver.code !== focus
    && officialPositionAt(data.timeline, driver.code, time) === targetPosition
  ))
  const gap = gaps.find(entry => entry.code === rival?.code)
  if (!gap) return null

  const amount = unit === 'distance'
    ? `${Math.round(Math.abs(gap.meters))} m`
    : `${Math.abs(gap.gap).toFixed(1)}s`

  return focusPosition === 1
    ? `leading by ${amount}`
    : `+${amount} to the lead`
}
