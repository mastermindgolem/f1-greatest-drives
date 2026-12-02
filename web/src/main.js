import './style.css'
import * as d3 from 'd3'
import { loadRace } from './data/loadRace.js'
import { createRaceClock } from './clock.js'
import { createClockReadout } from './views/clockReadout.js'
import { createControls } from './views/controls.js'
import { createPositionChart } from './views/positionChart.js'
import { createTrackMap } from './views/trackMap.js'
import { createCars } from './views/cars.js'
import { createSelection } from './selection.js'
import { createDriverChips } from './views/driverChips.js'
import { createGapChart } from './views/gapChart.js'
import { createGapPanel } from './views/gapPanel.js'
import { createMomentMarkers } from './views/momentMarkers.js'
import { createMomentCard } from './views/momentCard.js'
import { createNavigator } from './navigator.js'
import { createNavigatorBar } from './views/navigatorBar.js'
import { createClipStage } from './views/clipStage.js'
import { createMapFraming } from './views/mapFraming.js'

const DEFAULT_RACE = 'brazil-2024-ver'
const app = d3.select('#app')
const raceId = new URLSearchParams(location.search).get('race') ?? DEFAULT_RACE

let data = null
try {
  data = await loadRace(raceId)
} catch (error) {
  console.error(error)
  app.append('p').attr('class', 'load-error').text(`Could not load race "${raceId}": ${error.message}`)
}

if (data) {
  const { race } = data
  document.title = race.title

  const header = app.append('header').attr('class', 'race-header')
  header.append('strong').text(race.title)
  header.append('span').text(` · ${race.year} ${race.event}, ${race.circuit}`)

  const trackMap = createTrackMap(app.append('div').attr('class', 'map').node(), data)

  const timelineDrivers = Object.values(data.timeline.drivers)
  const sampleCount = timelineDrivers[0]?.length ?? 0
  const endTime = data.timeline.start + (sampleCount - 1) * data.timeline.step
  const clock = createRaceClock(endTime, { speed: 30 })
  const selection = createSelection(race.focusDriver)

  const navigator = createNavigator(clock, data.moments)

  createCars(trackMap.trackPath, data, clock, selection)

  createMomentMarkers(trackMap.trackPath, data, navigator)

  createMapFraming(trackMap, data, navigator)

  createClockReadout(
    app.append('div').attr('class', 'clock-readout').node(),
    clock,
    () => navigator.userInput()
  )

  createControls(app.append('div').attr('class', 'race-controls').node(), clock, {
    start: data.timeline.start,
    end: endTime,
    jumpSeconds: data.laps[race.focusDriver].find((lap) => lap.lapTime)?.lapTime ?? 90,
    onUserInput: () => navigator.userInput()
  })

  createNavigatorBar(
    app.append('div').attr('class', 'navigator-bar').node(),
    data.moments,
    navigator
  )

  const clipStage = app.append('section').attr('class', 'clip-section')
  createClipStage(clipStage.append('div').node(), data, navigator)

  const chipsSection = app.append('section').attr('class', 'driver-chips')
  chipsSection.append('p')
    .attr('class', 'driver-chips-hint')
    .text('Click to show drivers on the chart')

  createDriverChips(chipsSection.node(), data, selection)

  const positionSection = app.append('section').attr('class', 'position-chart')
  positionSection.append('h2').text('Position by Lap')
  createPositionChart(
    positionSection.append('div').node(),
    data,
    clock,
    selection,
    navigator
  )

  const gapSection = app.append('section').attr('class', 'gap-chart')
  createGapChart(gapSection.append('div').node(), data, clock)
  const momentCard = app.append('section').attr('class', 'moment-section')
  createMomentCard(momentCard.append('div').node(), data, navigator)

  const gapPanel = app.append('section').attr('class', 'gap-panel')
  createGapPanel(gapPanel.append('div').node(), data, clock, selection, navigator)
}
