import './style.css'
import { loadRace } from './data/loadRace.js'

const DEFAULT_RACE = 'brazil-2024-ver'
const app = document.querySelector('#app')
const raceId = new URLSearchParams(location.search).get('race') ?? DEFAULT_RACE

try {
  const data = await loadRace(raceId)
  console.log(data)
  document.title = data.race.title
  app.textContent = `${data.race.title} · ${data.race.year} ${data.race.event}`
} catch (error) {
  console.error(error)
  app.textContent = `Could not load race "${raceId}": ${error.message}`
}
