import * as d3 from 'd3'
import { distanceAt } from '../data/positions.js'

export function createMomentMarkers(trackPath, data, momentState, selectMoment) {
  const svg = d3.select(trackPath.ownerSVGElement)
  const totalLength = trackPath.getTotalLength()
  const focus = data.race.focusDriver

  const markerData = data.moments.map((moment, index) => {
    const distance = distanceAt(data.timeline, focus, moment.time)
    const fraction = distance - Math.floor(distance)
    const point = trackPath.getPointAtLength(fraction * totalLength)

    return {
      moment,
      index,
      x: point.x,
      y: point.y
    }
  })

  const sharedPoints = d3.group(
    markerData,
    item => `${Math.round(item.x)},${Math.round(item.y)}`,
  )

  for (const items of sharedPoints.values()) {
    items.forEach((item, index) => {
      const offset = (index - (items.length - 1) / 2) * 14
      item.x += offset
      item.y -= offset * 0.5
    })
  }

  const markers = svg.append('g')
    .attr('class', 'moment-map-markers')
    .selectAll('.moment-map-marker')
    .data(markerData, item => item.moment.id)
    .join('g')
    .attr('class', 'moment-map-marker')
    .attr('tabindex', 0)
    .attr('role', 'button')
    .attr('aria-label', item => `Moment: ${item.moment.title}`)
    .attr('transform', item => `translate(${item.x}, ${item.y})`)
    .on('click', (_event, item) => {
      selectMoment(item.index)
    })
    .on('keydown', (event, item) => {
      if (event.key !== 'Enter' && event.key !== ' ') return

      event.preventDefault()
      selectMoment(item.index)
    })

  markers.append('path')
    .attr('class', 'moment-map-diamond')
    .attr('d', 'M0,-9 L9,0 L0,9 L-9,0 Z')

  const unsubscribe = momentState.subscribe(({ index }) => {
    markers.classed(
      'moment-map-marker-selected',
      item => item.index === index
    )
  })

  return unsubscribe
}
