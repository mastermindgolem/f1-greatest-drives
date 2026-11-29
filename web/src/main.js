import './style.css'
import * as d3 from 'd3'
import { loadRace } from './data/loadRace.js'
import { createRaceClock } from './clock.js'
import { createClockReadout } from './views/clockReadout.js'
import { createControls } from './views/controls.js'
import { createPositionChart } from './views/positionChart.js'
import * as TrackMap from './views/TrackMap.js'

const DEFAULT_RACE = 'brazil-2024-ver'
const app = d3.select('#app')
const raceId = new URLSearchParams(location.search).get('race') ?? DEFAULT_RACE

let data = null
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
if (data) {
  const title = document.createElement('h1')
  title.textContent = `${data.race.title} · ${data.race.year} ${data.race.event}`
  app.append(title)

  const timelineDrivers = Object.values(data.timeline.drivers)
  const sampleCount = timelineDrivers[0]?.length ?? 0
  const endTime = data.timeline.start + (sampleCount - 1) * data.timeline.step
  const clock = createRaceClock(endTime, { speed: 30 })
  const clockContainer = document.createElement('div')
  clockContainer.className = 'clock-readout'
  app.append(clockContainer)
  createClockReadout(clockContainer, clock)

  const controlsContainer = document.createElement('div')
  controlsContainer.className = 'race-controls'
  app.append(controlsContainer)
  createControls(controlsContainer, clock, {
    start: data.timeline.start,
    end: endTime,
    jumpSeconds: data.laps[data.race.focusDriver].find((lap) => lap.lapTime)?.lapTime ?? 90,
  })

  const positionSection = document.createElement('section')
  positionSection.className = 'position-chart'

  const positionHeader = document.createElement('h2')
  positionHeader.textContent = 'Position by Lap'

  const positionContainer = document.createElement('div')
  positionSection.append(positionHeader, positionContainer)
  app.append(positionSection)

  createPositionChart(positionContainer, data, clock)
}
