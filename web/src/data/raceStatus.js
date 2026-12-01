import { distanceAt } from './positions.js'

const START_SETTLE_SECONDS = 30

export function raceStatusAtTime(data, time) {
  const finished = data.race.drivers
    .filter(driver => driver.laps === data.race.totalLaps)
    .every(driver => distanceAt(data.timeline, driver.code, time) >= data.race.totalLaps)

  if (finished) return 'finished'
  if (time < START_SETTLE_SECONDS) return 'start'

  const status = data.race.trackStatus.find(
    status => time >= status.start && time <= status.end,
  )

  if (status) return status.type.toLowerCase()

  return 'racing'
}

export function raceStatusLabel(status) {
  return {
    racing: 'RACING',
    start: 'START',
    vsc: 'VSC',
    sc: 'SAFETY CAR',
    red: 'RED FLAG',
    finished: 'FINISHED'
  }[status]
}

export function raceStatusNote(status) {
  return {
    racing: '',
    start: 'Gaps appear after the first corners',
    red: 'Session stopped',
    sc: 'Safety Car',
    vsc: 'Virtual Safety Car',
    finished: 'Final running order',
  }[status]
}
