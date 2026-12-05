import * as d3 from 'd3'
import { lapAtTime } from '../data/laps.js'
import { STATUS_HOLD_MS } from '../navigator.js'

const LABELS = {
  VSC: { title: 'Virtual Safety Car', tone: 'vsc' },
  SC: { title: 'Safety Car', tone: 'sc' },
  RED: { title: 'Red Flag', tone: 'red' },
  GREEN: { title: 'Green Flag', tone: 'green' },
  RESTART: { title: 'Restart', tone: 'green' }
}

export function createTrackStatusFlash(container, navigator, data) {
  const focusLaps = data.laps[data.race.focusDriver]

  const root = d3.select(container)
    .append('div')
    .attr('class', 'status-flash')
    .attr('role', 'status')

  const title = root.append('span').attr('class', 'status-flash-title')
  const subtitle = root.append('span').attr('class', 'status-flash-subtitle')

  let shownId = null
  let hideTimer = null

  function show(change) {
    const label = LABELS[change.type]
    clearTimeout(hideTimer)
    root
      .attr('data-tone', label.tone)
      .classed('is-visible', true)
    title.text(label.title)
    subtitle.text(`Lap ${Math.floor(lapAtTime(change.time, focusLaps)) + 1}`)
    hideTimer = setTimeout(() => root.classed('is-visible', false), STATUS_HOLD_MS)
  }

  const unsubscribe = navigator.subscribe(({ statusFlash }) => {
    if (!statusFlash || statusFlash.id === shownId) return
    shownId = statusFlash.id
    show(statusFlash)
  })

  return () => {
    unsubscribe()
    clearTimeout(hideTimer)
  }
}
