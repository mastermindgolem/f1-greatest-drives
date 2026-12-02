import { distanceAt } from './positions.js'

export function raceStatusAtTime(data, time) {
  const finished = data.race.drivers
    .filter(driver => driver.laps === data.race.totalLaps)
    .every(driver => distanceAt(data.timeline, driver.code, time) >= data.race.totalLaps)

  if (finished) return 'finished'

  const status = data.race.trackStatus.find(
    status => time >= status.start && time <= status.end,
  )

  if (status) return status.type.toLowerCase()

  return 'racing'
}

export function raceStatusLabel(status) {
  return {
    racing: 'RACING',
    vsc: 'VSC',
    sc: 'SAFETY CAR',
    red: 'RED FLAG',
    finished: 'FINISHED'
  }[status]
}

export function raceStatusNote(status) {
  return {
    racing: '',
    red: 'Session stopped',
    sc: 'Safety Car',
    vsc: 'Virtual Safety Car',
    finished: 'Final running order',
  }[status]
}
