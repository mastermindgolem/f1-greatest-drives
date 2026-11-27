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
// Returns { id, race, laps, track, timeline, moments }; 
// shapes are the TypedDicts in pipeline/models.py.
