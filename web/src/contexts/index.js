import brazil2024Ver from './brazil-2024-ver.js'

const CONTEXTS = {
  'brazil-2024-ver': brazil2024Ver
}

export function contextFor(raceId) {
  return CONTEXTS[raceId] ?? null
}
