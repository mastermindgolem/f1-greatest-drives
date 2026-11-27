import './style.css'
import * as d3 from 'd3'
import { loadRace } from './data/loadRace.js'
import * as TrackMap from './views/TrackMap.js'

const DEFAULT_RACE = 'brazil-2024-ver'
const app = d3.select('#app')
const raceId = new URLSearchParams(location.search).get('race') ?? DEFAULT_RACE

try {
  const data = await loadRace(raceId)
  console.log(data)
  const { race } = data
  document.title = race.title

  const header = app.append('header').attr('class', 'race-header')
  header.append('strong').text(race.title)
  header.append('span').text(` · ${race.year} ${race.event}, ${race.circuit}`)

  TrackMap.create(app.append('div').attr('class', 'map').node(), data)
} catch (error) {
  console.error(error)
  app.append('p').attr('class', 'load-error').text(`Could not load race "${raceId}": ${error.message}`)
}
