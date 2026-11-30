import * as d3 from 'd3'
import { gapPoints, lapAtTime } from '../data/laps.js'
import { gapsAtTime } from '../data/gaps.js'
import {
  raceStatusAtTime,
  raceStatusLabel,
  raceStatusNote,
} from '../data/raceStatus.js'

export function createGapChart(container, data, clock) {
  const width = 800
  const height = 300
  const margin = {
    top: 35,
    right: 45,
    bottom: 50,
    left: 60,
  }

  const focus = data.race.focusDriver
  const focusLaps = data.laps[focus]
  const focusDriver = data.race.drivers.find(
    driver => driver.code === focus,
  )

  const root = d3.select(container)
  const header = root.append('div')
    .attr('class', 'gap-chart-header')

  header.append('h2').text('Gap to Leader')

  const readout = header.append('span')
    .attr('class', 'gap-chart-readout')

  const note = header.append('span')
    .attr('class', 'gap-chart-note')

  const statusPill = header.append('span')
    .attr('class', 'gap-status-pill')

  const points = gapPoints(data.laps, focus, data.race.trackStatus)

  const displayPoints = points.map(point => ({
    ...point,
    gap: point.gap ?? interpolateGap(point.lap, points),
  }))

  const values = points.filter(pt => pt.gap !== null).map(pt => pt.gap)

  const [min, max] = d3.extent(values)

  const padding = Math.max(1, (max - min) * 0.1)

  const svg = root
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

  const ribbon = plot.append('g')
    .attr('class', 'gap-status-ribbon')

  const ribbonItems = ribbon.selectAll('.gap-ribbon-item')
    .data(bands)
    .join('g')
    .attr('class', 'gap-ribbon-item')

  ribbonItems.append('rect')
    .attr('class', band => `status-${band.type}`)
    .attr('x', band => x(band.x0))
    .attr('y', height - margin.bottom - 18)
    .attr('width', band => Math.max(2, x(band.x1) - x(band.x0)))
    .attr('height', 12)

  const statusTypes = [...new Set(bands.map(band => band.type))]
  const legend = svg.append('g')
    .attr('class', 'gap-status-legend')
    .attr('transform', `translate(${margin.left}, 12)`)

  const legendItems = legend.selectAll('.gap-status-legend-item')
    .data(statusTypes)
    .join('g')
    .attr('class', 'gap-status-legend-item')
    .attr('transform', (_type, index) => `translate(${index * 70}, 0)`)

  legendItems.append('rect')
    .attr('class', type => `status-swatch status-${type}`)
    .attr('width', 10)
    .attr('height', 10)

  legendItems.append('text')
    .attr('x', 15)
    .attr('y', 9)
    .text(type => type)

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
    .attr('stroke', focusDriver.teamColor)
    .attr('d', line)

  revealed.selectAll('.gap-status-line')
    .data(bands.map(statusSegment))
    .join('path')
    .attr('class', 'gap-status-line')
    .attr('stroke', focusDriver.teamColor)
    .attr('d', band => line(band.points))

  revealed.selectAll('.gap-point')
    .data(points.filter(point => point.gap !== null))
    .join('circle')
    .attr('class', 'gap-point')
    .attr('cx', point => x(point.lap))
    .attr('cy', point => y(point.gap))
    .attr('r', 3)

  const ghostLine = plot.append('path')
    .datum(displayPoints)
    .attr('class', 'gap-ghost-line')
    .attr('d', line)

  ghostLine.lower()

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

  const playhead = plot.append('line')
    .attr('class', 'gap-playhead')
    .attr('y1', margin.top)
    .attr('y2', height - margin.bottom)

  const currentDot = plot.append('circle')
    .attr('class', 'gap-current-dot')
    .attr('r', 5)
    .attr('fill', focusDriver.teamColor)

  svg.append('text')
    .attr('class', 'gap-axis-title')
    .attr('transform', 'rotate(-90)')
    .attr('x', -height / 2)
    .attr('y', 14)
    .attr('text-anchor', 'middle')
    .text('+ behind / − ahead')

  const unsubscribe = clock.subscribe(({ t }) => {
    const status = raceStatusAtTime(data, t)
    const gaps = status === 'racing' ? gapsAtTime(data, t) : null
    const lap = lapAtTime(t, focusLaps)
    const xPos = x(lap)
    const currentPoint = lap < displayPoints[0].lap
      ? displayPoints[0]
      : interpolatePoint(lap, displayPoints)

    playhead.attr('x1', xPos).attr('x2', xPos)
    revealRect.attr('width', xPos)

    if (currentPoint) {
      currentDot
        .attr('cx', xPos)
        .attr('cy', y(currentPoint.gap))
    }

    readout.text(formatLiveGap(gaps))
    note.text(raceStatusNote(status))
    statusPill
      .attr('class', `gap-status-pill status-${status}`)
      .text(raceStatusLabel(status))
    svg.classed('gap-chart-suspended', status !== 'racing')
  })

  return unsubscribe
}

function formatLiveGap(gaps) {
  if (!gaps) return '—'

  const leader = gaps
    .filter(gap => gap.gap < 0)
    .sort((a, b) => a.gap - b.gap)[0]

  if (leader) return `+${Math.abs(leader.gap).toFixed(1)}s to the lead`

  const closest = gaps
    .filter(gap => gap.gap > 0)
    .sort((a, b) => a.gap - b.gap)[0]

  return closest ? `leading by ${closest.gap.toFixed(1)}s` : 'leading'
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
