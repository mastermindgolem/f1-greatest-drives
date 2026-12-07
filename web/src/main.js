import '@fontsource/titillium-web/400.css'
import '@fontsource/titillium-web/600.css'
import '@fontsource/titillium-web/700.css'
import './style.css'
import * as d3 from 'd3'
import { loadRace } from './data/loadRace.js'
import { focusDriver, gridToFinish } from './data/raceSummary.js'
import { showHome } from './home.js'
import { createRaceClock } from './clock.js'
import { createClockReadout } from './views/clockReadout.js'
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
import { createLapSkipBanner } from './views/lapSkipBanner.js'
import { createTrackStatusFlash } from './views/trackStatusFlash.js'
import { createFastestLapFlash } from './views/fastestLapFlash.js'
import { createControlsHelp } from './views/controlsHelp.js'
import { createContextPopup } from './views/contextPopup.js'

const app = d3.select('#app')
const raceId = new URLSearchParams(location.search).get('race')

let data = null
try {
  if (raceId === null) await showHome(app)
  else data = await loadRace(raceId)
} catch (error) {
  console.error(error)
  const what = raceId === null ? 'the race list' : `race "${raceId}"`
  app.append('p').attr('class', 'load-error').text(`Could not load ${what}: ${error.message}`)
}

if (data) {
  const { race } = data
  document.title = race.title

  const timelineDrivers = Object.values(data.timeline.drivers)
  const sampleCount = timelineDrivers[0]?.length ?? 0
  const endTime = data.timeline.start + (sampleCount - 1) * data.timeline.step
  const clock = createRaceClock(endTime, { speed: 30 })
  const selection = createSelection(race.focusDriver)
  const navigator = createNavigator(clock, data)

  const dashboard = app.append('main').attr('class', 'dashboard')

  const header = dashboard.append('header').attr('class', 'dashboard-header')

  const titleGroup = header.append('div').attr('class', 'dashboard-title')
  titleGroup.append('a')
    .attr('class', 'back-link')
    .attr('href', import.meta.env.BASE_URL)
    .text('← All races')
  titleGroup.append('h1').text(race.title)
  const headerMeta = header.append('div').attr('class', 'dashboard-meta')
  headerMeta.append('span').text(`${race.focusDriver} - ${gridToFinish(focusDriver(race))}`)
  const helpButton = headerMeta.append('button')
    .attr('type', 'button')
    .attr('class', 'help-button')
    .attr('aria-label', 'Show controls')
    .attr('title', 'Controls')
    .text('i')
  createControlsHelp(helpButton.node())

  const mainContent = dashboard.append('div').attr('class', 'main-content')

  const mapPanel = mainContent.append('section').attr('class', 'map-panel')

  const trackMap = createTrackMap(mapPanel.append('div').attr('class', 'map').node(), data)

  createClockReadout(mapPanel.append('div').attr('class', 'clock-readout').node(), clock)
  createCars(trackMap.trackPath, data, clock, selection, navigator)
  createMomentMarkers(trackMap, data, clock, navigator)
  createMapFraming(trackMap, data, clock, navigator, () => mapPanel.select('.moment-card.is-visible').node())
  createLapSkipBanner(mapPanel.node(), trackMap, navigator)
  createTrackStatusFlash(mapPanel.node(), navigator, data)
  createFastestLapFlash(mapPanel.node(), trackMap, navigator)

  const dock = dashboard.append('section').attr('class', 'bottom-dock')
  const gapPanel = dock.append('div').attr('class', 'dock-ruler')
  createGapPanel(gapPanel.node(), data, clock, selection, navigator)

  const toolbar = dock.append('div').attr('class', 'toolbar')
  const left = toolbar.append('div').attr('class', 'toolbar-zone')

  createNavigatorBar(left.node(), data.moments, navigator)

  const momentCard = mapPanel.append('div').attr('class', 'moment-overlay')
  createMomentCard(momentCard.node(), data, navigator)

  const rightColumn = mainContent.append('div').attr('class', 'right-column')
  const rightTop = rightColumn.append('div').attr('class', 'right-top')

  const gapSection = rightTop.append('section').attr('class', 'gap-chart-view')
  createGapChart(gapSection.append('div').attr('class', 'chart-body').node(), data, clock)

  const clipSection = rightTop.append('section').attr('class', 'clip-view')
  createClipStage(clipSection.append('div').node(), data, navigator)

  navigator.subscribe(({ index, phase }) => {
    const hasClip = index !== null && data.moments[index].clip !== undefined
    rightTop.classed('is-moment', hasClip && phase !== 'travelling')
  })

  const positionSection = rightColumn.append('section').attr('class', 'position-chart')
  positionSection.append('h2').text('Position by Lap')

  const chipsSection = positionSection.append('div').attr('class', 'driver-chips')
  chipsSection.append('p').attr('class', 'driver-chips-hint').text('Click to show drivers on the chart')
  createDriverChips(chipsSection.node(), data, selection)
  createPositionChart(positionSection.append('div').attr('class', 'chart-body').node(), data, clock, selection, navigator)
  createContextPopup(data, navigator)

}
