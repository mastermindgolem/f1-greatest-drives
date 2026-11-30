import { distanceAt } from './positions.js'

export function gapsAtTime(data, time) {
  const focus = data.race.focusDriver

  const suspended = data.race.trackStatus.some(
    status => time >= status.start && time <= status.end,
  )

  if (suspended) return null

  const focusDistance = distanceAt(data.timeline, focus, time)

  const focusLap = data.laps[focus].find(
    lap => time >= lap.startTime && time <= lap.endTime,
  )

  const pace = focusLap?.lapTime ?? 90

  return data.race.drivers
    .filter(driver => driver.laps > 0 && driver.code !== focus)
    .map(driver => {
      const driverDistance = distanceAt(
        data.timeline,
        driver.code,
        time,
      )

      return {
        code: driver.code,
        teamColor: driver.teamColor,
        gap: (focusDistance - driverDistance) * pace,
      }
    })
}
