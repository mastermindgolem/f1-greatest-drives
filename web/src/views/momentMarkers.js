import * as d3 from 'd3'
import { distanceAt } from '../data/positions.js'

const MARKER_RADIUS = 19
const MARKER_OFFSET = 58
const MARKER_SPREAD = 44
const NORMAL_STEP = 0.004
const ZOOMED_PHASES = new Set(['arrived', 'playing', 'done'])

function layoutMarkers(trackPath, data) {
  const totalLength = trackPath.getTotalLength()
  const box = trackPath.getBBox()
  const centre = [box.x + box.width / 2, box.y + box.height / 2]
  const pointAt = fraction => {
    const point = trackPath.getPointAtLength((((fraction % 1) + 1) % 1) * totalLength)
    return [point.x, point.y]
  }

  const placed = []
  data.moments.forEach((moment, index) => {
    const distance = distanceAt(data.timeline, data.race.focusDriver, moment.time)
    const fraction = distance - Math.floor(distance)
    const anchor = pointAt(fraction)
    const ahead = pointAt(fraction + NORMAL_STEP)
    const behind = pointAt(fraction - NORMAL_STEP)

    let nx = -(ahead[1] - behind[1])
    let ny = ahead[0] - behind[0]
    const length = Math.hypot(nx, ny) || 1
    nx /= length
    ny /= length
    if (nx * (anchor[0] - centre[0]) + ny * (anchor[1] - centre[1]) < 0) {
      nx = -nx
      ny = -ny
    }

    const candidate = step => {
      const along = (step % 2 ? 1 : -1) * Math.ceil(step / 2) * MARKER_SPREAD
      return [anchor[0] + nx * MARKER_OFFSET + ny * along, anchor[1] + ny * MARKER_OFFSET - nx * along]
    }
    let step = 0
    while (step < 20 && placed.some(other => Math.hypot(other.x - candidate(step)[0], other.y - candidate(step)[1]) < MARKER_SPREAD)) {
      step += 1
    }
    const [x, y] = candidate(step)
    placed.push({ moment, index, anchor, x, y })
  })
  return placed
}

export function createMomentMarkers(trackMap, data, clock, navigator) {
  const markerData = layoutMarkers(trackMap.trackPath, data)
  trackMap.includeInFullView(markerData.flatMap(item => [
    [item.x - MARKER_RADIUS, item.y - MARKER_RADIUS],
    [item.x + MARKER_RADIUS, item.y + MARKER_RADIUS]
  ]))

  const layer = d3.select(trackMap.svg)
    .insert('g', '.cars')
    .attr('class', 'moment-map-markers')

  const markers = layer
    .selectAll('.moment-map-marker')
    .data(markerData, item => item.moment.id)
    .join('g')
    .attr('class', 'moment-map-marker')
    .attr('role', 'button')
    .attr('aria-label', item => `Moment ${item.index + 1}: ${item.moment.title}`)
    .on('click', (_event, item) => navigator.goTo(item.index))
    .on('keydown', (event, item) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      navigator.goTo(item.index)
    })

  markers.append('line')
    .attr('x1', item => item.anchor[0])
    .attr('y1', item => item.anchor[1])
    .attr('x2', item => item.x)
    .attr('y2', item => item.y)

  markers.append('circle')
    .attr('class', 'moment-map-anchor')
    .attr('r', 4)
    .attr('cx', item => item.anchor[0])
    .attr('cy', item => item.anchor[1])

  markers.append('circle')
    .attr('class', 'moment-map-badge')
    .attr('r', MARKER_RADIUS)
    .attr('cx', item => item.x)
    .attr('cy', item => item.y)

  markers.append('text')
    .attr('x', item => item.x)
    .attr('y', item => item.y)
    .text(item => item.index + 1)

  markers.append('title')
    .text(item => `Lap ${Math.floor(item.moment.lap)} - ${item.moment.title}`)

  let shown = null

  function neighbours(t) {
    const { index, phase } = navigator.getState()
    if (index !== null) return { previous: index - 1, current: index, next: index + 1, zoomed: ZOOMED_PHASES.has(phase) }

    const next = data.moments.findIndex(moment => moment.time >= t)
    const upcoming = next === -1 ? data.moments.length : next
    return { previous: upcoming - 1, current: null, next: upcoming, zoomed: false }
  }

  function update() {
    const state = neighbours(clock.getState().t)
    const key = `${state.previous}|${state.current}|${state.next}|${state.zoomed}`
    if (key === shown) return
    shown = key

    const visible = item => [state.previous, state.current, state.next].includes(item.index)
    layer.classed('is-zoomed', state.zoomed)
    markers
      .classed('is-previous', item => item.index === state.previous)
      .classed('is-current', item => item.index === state.current)
      .classed('is-next', item => item.index === state.next)
      .classed('is-hidden', item => !visible(item))
      .attr('tabindex', item => visible(item) && !state.zoomed ? 0 : -1)
    markers.filter(item => item.index === state.current).raise()
  }

  const unsubscribeClock = clock.subscribe(update)
  const unsubscribeNavigator = navigator.subscribe(update)

  return () => {
    unsubscribeClock()
    unsubscribeNavigator()
  }
}
