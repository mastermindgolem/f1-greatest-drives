import { distanceAt } from './positions.js'

export function raceStatusAtTime(data, time) {
  const finished = data.race.drivers
    .filter(driver => driver.laps === data.race.totalLaps)
    .every(driver => distanceAt(data.timeline, driver.code, time) >= data.race.totalLaps)

  if (finished) return 'finished'

  const status = data.race.trackStatus.find(
    status => time >= status.start && time <= status.end
  )

  if (status) return status.type.toLowerCase()

  return 'racing'
}

const SAME_MOMENT_SECONDS = 1

export function trackStatusAt(trackStatus, time) {
  return trackStatus.find(status => time >= status.start && time < status.end)?.type ?? 'GREEN'
}

export function trackStatusChanges(trackStatus) {
  const starts = trackStatus.map(status => ({ time: status.start, type: status.type }))
  const ends = trackStatus
    .filter(status => !trackStatus.some(other => Math.abs(other.start - status.end) < SAME_MOMENT_SECONDS))
    .map(status => ({ time: status.end, type: status.type === 'RED' ? 'RESTART' : 'GREEN' }))
  return [...starts, ...ends].sort((a, b) => a.time - b.time)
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
    finished: 'Final running order'
  }[status]
}
