const FILES = ['race', 'laps', 'track', 'timeline', 'moments']

async function fetchJson(url) {
  const response = await fetch(url)
  const isJson = response.headers.get('content-type')?.includes('json')
  if (!response.ok) throw new Error(`Could not load ${url} (HTTP ${response.status})`)
  if (!isJson) throw new Error(`Not found: ${url}`)
  return response.json()
}

function validate(data) {
  const { race, laps, timeline } = data
  const focus = race.focusDriver
  if (!race.drivers.some((driver) => driver.code === focus)) {
    throw new Error(`Focus driver ${focus} is not in race.json`)
  }
  if (!laps[focus]) throw new Error(`No laps for ${focus} in laps.json`)
  if (!timeline.drivers[focus]) throw new Error(`No timeline for ${focus} in timeline.json`)
}

export async function loadRace(id) {
  const base = `${import.meta.env.BASE_URL}data/races/${id}/`
  const parts = await Promise.all(FILES.map((name) => fetchJson(`${base}${name}.json`)))
  const data = { id, ...Object.fromEntries(FILES.map((name, i) => [name, parts[i]])) }
  validate(data)
  return data
}
// Returns { id, race, laps, track, timeline, moments }.
//
// race:     { id, title, year, event, circuit, session, date, focusDriver, totalLaps, raceDuration,
//             drivers: [{ code, number, name, team, teamColor, grid, finish, classified, status, laps }],
//             trackStatus: [{ type: 'SC' | 'VSC' | 'RED', start, end }],
//             suspensions: [{ start, end }] }
// laps:     { [code]: [{ lapNumber, position, startTime, endTime, lapTime, compound, tyreLife,
//                        stint, pitIn, pitOut, trackStatus }] }   missing values are null
// track:    { width, height, lapLength, points: [[x, y]], corners: [{ number, letter, x, y, at }] }
//             SVG coords (y down), points in driving order from the timing line, at = fraction of lap
// timeline: { step, start, drivers: { [code]: [dist] } }   dist[i] = laps covered at t = start + i * step
// moments:  [{ id, lap, title, text, time, positionBefore, positionAfter, corner?,
//              clip: { videoId, start, end } }]
