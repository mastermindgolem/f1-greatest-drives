import * as d3 from 'd3'
import { feature, mesh } from 'topojson-client'
import world from 'world-atlas/countries-110m.json'

const WIDTH = 960
const HEIGHT = 500
const EDGE = 12
const MARKER_RADIUS = 7
const LABEL_GAP = 10

export function createRaceMap(container, races, { onOpen, onHover }) {
  const projection = d3.geoNaturalEarth1()
    .fitExtent([[EDGE, EDGE], [WIDTH - EDGE, HEIGHT - EDGE]], { type: 'Sphere' })
  const path = d3.geoPath(projection)

  const svg = d3.select(container)
    .append('svg')
    .attr('class', 'race-map')
    .attr('viewBox', `0 0 ${WIDTH} ${HEIGHT}`)
    .attr('role', 'img')
    .attr('aria-label', 'World map of the featured races')

  svg.append('path')
    .attr('class', 'race-map-sphere')
    .attr('d', path({ type: 'Sphere' }))

  svg.append('path')
    .attr('class', 'race-map-graticule')
    .attr('d', path(d3.geoGraticule10()))

  svg.append('path')
    .attr('class', 'race-map-land')
    .attr('d', path(feature(world, world.objects.land)))

  svg.append('path')
    .attr('class', 'race-map-borders')
    .attr('d', path(mesh(world, world.objects.countries, (a, b) => a !== b)))

  const markers = svg.append('g')
    .attr('class', 'race-markers')
    .selectAll('g')
    .data(races, entry => entry.id)
    .join('g')
    .attr('class', 'race-marker')
    .attr('transform', entry => `translate(${projection(entry.location)})`)
    .attr('role', 'button')
    .attr('tabindex', 0)
    .attr('aria-label', entry => `Watch ${entry.race.title}`)
    .on('click', (_event, entry) => onOpen(entry.id))
    .on('keydown', (event, entry) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      onOpen(entry.id)
    })
    .on('pointerenter focus', (_event, entry) => onHover(entry.id))
    .on('pointerleave blur', () => onHover(null))

  markers.append('circle')
    .attr('class', 'race-marker-pulse')
    .attr('r', MARKER_RADIUS)

  markers.append('circle')
    .attr('class', 'race-marker-dot')
    .attr('r', MARKER_RADIUS)

  markers.append('text')
    .attr('class', 'race-marker-label')
    .attr('y', -MARKER_RADIUS - LABEL_GAP)
    .text(entry => entry.race.circuit)

  return {
    highlight(id) {
      markers.classed('is-active', entry => entry.id === id)
    }
  }
}
