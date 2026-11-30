import * as d3 from 'd3'
import { gapPoints, lapAtTime } from '../data/laps.js'

export function createGapChart(container, data, clock) {
  const width = 800
  const height = 260
  const margin = {
    top: 35,
    right: 45,
    bottom: 35,
    left: 60,
  }

  const focus = data.race.focusDriver
  const focusLaps = data.laps[focus]

  const points = gapPoints(data.laps, focus, data.race.trackStatus)

  const displayPoints = points.map(point => ({
    ...point,
    gap: point.gap ?? interpolateGap(point.lap, points),
  }))

  const values = points.filter(pt => pt.gap !== null).map(pt => pt.gap)

  const [min, max] = d3.extent(values)

  const padding = Math.max(1, (max - min) * 0.1)

  const svg = d3.select(container)
    .append('svg')
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('width', '100%')
    .attr('role', 'img')
    .attr('aria-label', `${focus} gap to leader`)

  const x = d3.scaleLinear()
    .domain([0, data.race.totalLaps])
    .range([margin.left, width - margin.right])

  const y = d3.scaleLinear()
    .domain([min - padding, max + padding])
    .range([margin.top, height - margin.bottom])
    .nice()

  const plot = svg.append('g')

  const bands = data.race.trackStatus.map(status => ({
    ...status,
    x0: lapAtTime(status.start, focusLaps),
    x1: lapAtTime(status.end, focusLaps),
  }))

  plot.selectAll('.status-band')
    .data(bands)
    .join('rect')
    .attr('class', d => `status-band status-${d.type}`)
    .attr('x', d => x(d.x0))
    .attr('y', margin.top)
    .attr('width', d => Math.max(1, x(d.x1) - x(d.x0)))
    .attr('height', height - margin.top - margin.bottom)

  plot.append('line')
    .attr('class', 'gap-zero-line')
    .attr('x1', margin.left)
    .attr('x2', width - margin.right)
    .attr('y1', y(0))
    .attr('y2', y(0))

  const line = d3.line()
    .defined(pt => pt.gap !== null)
    .x(pt => x(pt.lap))
    .y(pt => y(pt.gap))

  function statusSegment(band) {
    const segment = [
      interpolatePoint(band.x0, displayPoints),
      ...displayPoints.filter(
        point => point.lap > band.x0 && point.lap < band.x1,
      ),
      interpolatePoint(band.x1, displayPoints),
    ]

    return {
      ...band,
      points: segment.filter(point => point !== null),
    }
  }

  const clipId = 'gap-chart-reveal'

  const revealRect = svg.append('defs')
    .append('clipPath')
    .attr('id', clipId)
    .append('rect')
    .attr('x', 0)
    .attr('y', 0)
    .attr('width', 0)
    .attr('height', height)

  const revealed = plot.append('g')
    .attr('clip-path', `url(#${clipId})`)

  revealed.append('path')
    .datum(displayPoints)
    .attr('class', 'gap-line')
    .attr('d', line)

  revealed.selectAll('.gap-status-line')
    .data(bands.map(statusSegment))
    .join('path')
    .attr('class', 'gap-status-line')
    .attr('d', band => line(band.points))

  revealed.selectAll('.gap-point')
    .data(points.filter(point => point.gap !== null))
    .join('circle')
    .attr('class', 'gap-point')
    .attr('cx', point => x(point.lap))
    .attr('cy', point => y(point.gap))
    .attr('r', 3)

  plot.append('g')
    .attr('transform', `translate(0, ${height - margin.bottom})`)
    .call(d3.axisBottom(x).ticks(10).tickFormat(v => v === 0 ? 'Grid' : `L${v}`))

  plot.append('g')
    .attr('transform', `translate(${margin.left}, 0)`)
    .call(d3.axisLeft(y).ticks(5).tickFormat(v => `${v.toFixed(1)}s`))

  svg.append('text')
    .attr('x', width / 2)
    .attr('y', height - 5)
    .attr('text-anchor', 'middle')
    .text('Lap')

  svg.append('text')
    .attr('transform', 'rotate(-90)')
    .attr('x', -height / 2)
    .attr('y', 14)
    .attr('text-anchor', 'middle')
    .text('+ behind / − ahead')

  const playhead = plot.append('line')
    .attr('class', 'gap-playhead')
    .attr('y1', margin.top)
    .attr('y2', height - margin.bottom)

  const unsubscribe = clock.subscribe(({ t }) => {
    const lap = lapAtTime(t, focusLaps)
    const xPos = x(lap)

    playhead.attr('x1', xPos).attr('x2', xPos)
    revealRect.attr('width', xPos)
  })

  return unsubscribe
}

function interpolateGap(lap, points) {
  const before = points
    .filter(point => point.gap !== null && point.lap <= lap)
    .at(-1)

  const after = points.find(
    point => point.gap !== null && point.lap >= lap,
  )

  if (!before || !after) return null
  if (before.lap === after.lap) return before.gap

  const fraction = (lap - before.lap) / (after.lap - before.lap)
  return before.gap + fraction * (after.gap - before.gap)
}

function interpolatePoint(lap, points) {
  const gaps = interpolateGap(lap, points)
  if (gaps === null) return null
  return { lap, gap: gaps }
}
