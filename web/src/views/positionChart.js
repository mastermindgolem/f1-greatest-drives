import * as d3 from 'd3'
import { lapAtTime, positionAtLap, positionPoints } from '../data/laps.js'

export function createPositionChart(container, data, clock, selection, navigator) {
  const focus = data.race.focusDriver
  const width = 800
  const height = 420
  const margin = {
    top: 55,
    right: 45,
    bottom: 35,
    left: 60,
  }

  const svg = d3.select(container)
    .append('svg')
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('width', '100%')
    .attr('role', 'img')
    .attr('aria-label', `${focus} position by lap`)

  const driver = data.race.drivers.find(driver => driver.code === focus)
  if (!driver) throw new Error(`Focus driver ${focus} is missing from race.json`)
  const laps = data.laps[focus]

  const focusPoints = positionPoints(driver, laps)
  const markerSpacing = 14

  const momentData = data.moments.map((moment, index) => {
    const lap = lapAtTime(moment.time, laps)
    const endLap = moment.endTime === undefined
      ? null
      : lapAtTime(moment.endTime, laps)
    const markerLap = endLap ?? lap

    return {
      moment,
      index,
      lap,
      endLap,
      markerLap,
      position: positionAtLap(markerLap, focusPoints),
    }
  })

  function markerOffsets(items) {
    const clusters = []
    for (const item of items) {
      const cluster = clusters.find(group => group.some(other => (
        Math.hypot(other.px - item.px, other.py - item.py) < markerSpacing
      )))
      if (cluster) cluster.push(item)
      else clusters.push([item])
    }

    const offsets = new Map()
    for (const cluster of clusters) {
      cluster.forEach((item, index) => {
        offsets.set(item.moment.id, (index - (cluster.length - 1) / 2) * markerSpacing)
      })
    }
    return offsets
  }

  function spanPoints({ lap, endLap }) {
    return [
      { lap, position: positionAtLap(lap, focusPoints) },
      ...focusPoints.filter(point => point.lap > lap && point.lap < endLap),
      { lap: endLap, position: positionAtLap(endLap, focusPoints) },
    ]
  }

  function getDriver(code) {
    return data.race.drivers.find(driver => driver.code === code)
  }

  function getPoints(code) {
    const driver = getDriver(code)

    return positionPoints(driver, data.laps[code])
  }

  function orderedCodes(selected) {
    const otherCodes = [...selected].filter(code => code !== focus)

    return [...otherCodes, focus]
  }

  const x = d3.scaleLinear()
    .domain([0, data.race.totalLaps])
    .range([margin.left, width - margin.right])

  const y = d3.scaleLinear()
    .domain([1, data.race.drivers.length])
    .range([margin.top, height - margin.bottom])

  const bands = data.race.trackStatus.map(status => ({
    ...status,
    x0: lapAtTime(status.start, laps),
    x1: lapAtTime(status.end, laps)
  }))

  const plot = svg.append('g')
  plot.selectAll('.status-band')
    .data(bands)
    .join('rect')
    .attr('class', d => `status-band status-${d.type}`)
    .attr('x', d => x(d.x0))
    .attr('y', margin.top)
    .attr('width', d => Math.max(1, x(d.x1) - x(d.x0)))
    .attr('height', height - margin.top - margin.bottom)

  plot.selectAll('.red-flag-marker')
    .data(bands.filter(band => band.type === 'RED'))
    .join('line')
    .attr('class', 'red-flag-marker')
    .attr('x1', band => x(band.x0))
    .attr('x2', band => x(band.x0))
    .attr('y1', margin.top)
    .attr('y2', height - margin.bottom)

  const statusTypes = [...new Set(bands.map(band => band.type))]
  const legend = svg.append('g')
    .attr('class', 'status-legend')
    .attr('transform', `translate(${margin.left}, 12)`)

  const legendItems = legend.selectAll('.status-legend-item')
    .data(statusTypes)
    .join('g')
    .attr('class', 'status-legend-item')
    .attr('transform', (_type, index) => `translate(${index * 70}, 0)`)

  legendItems.append('rect')
    .attr('class', type => `status-swatch status-${type}`)
    .attr('width', 10)
    .attr('height', 10)

  legendItems.append('text')
    .attr('x', 15)
    .attr('y', 9)
    .text(type => type)

  plot.append('g')
    .attr('transform', `translate(0, ${height - margin.bottom})`)
    .call(
      d3.axisBottom(x)
      .ticks(10)
      .tickFormat(value => value === 0 ? 'Grid' : `L${value}`)
    )

  plot.append('g')
    .attr('transform', `translate(${margin.left},0)`)
    .call(
      d3.axisLeft(y)
        .ticks(data.race.drivers.length)
        .tickFormat(position => `P${position}`)
    )

  const momentLayer = plot.append('g')
    .attr('class', 'moment-markers')

  const offsets = markerOffsets(momentData.map(item => ({
    ...item,
    px: x(item.markerLap),
    py: y(item.position),
  })))

  const momentMarkers = momentLayer
    .selectAll('.moment-marker')
    .data(momentData, item => item.moment.id)
    .join('circle')
    .attr('class', 'moment-marker')
    .attr('tabindex', 0)
    .attr('role', 'button')
    .attr('aria-label', item => `Moment: ${item.moment.title}`)
    .attr('cx', item => x(item.markerLap) + offsets.get(item.moment.id))
    .attr('cy', item => y(item.position))
    .attr('r', 6)
    .on('click', (_event, item) => {
      navigator.goTo(item.index)
    })
    .on('keydown', (event, item) => {
      if (event.key !== 'Enter' && event.key !== ' ') return

      event.preventDefault()
      navigator.goTo(item.index)
    })

  const color = driver.teamColor

  const line = d3.line()
    .x(point => x(point.lap))
    .y(point => y(point.position))

  const momentSpans = momentLayer
    .selectAll('.moment-span')
    .data(momentData.filter(item => item.endLap !== null), item => item.moment.id)
    .join(enter => enter.insert('path', '.moment-marker'))
    .attr('class', 'moment-span')
    .attr('d', item => line(spanPoints(item)))

  const clipId = 'position-chart-reveal'

  const clipPath = svg.append('defs')
    .append('clipPath')
    .attr('id', clipId)

  const revealRect = clipPath.append('rect')
    .attr('x', 0)
    .attr('y', 0)
    .attr('width', 0)
    .attr('height', height)

  const revealed = plot.append('g')
    .attr('clip-path', `url(#${clipId})`)

  const lineLayer = revealed.append('g')
    .attr('class', 'driver-lines')

  const hitLayer = revealed.append('g')
    .attr('class', 'driver-line-hits')

  function updateLines(selected, hovered) {
    const codes = orderedCodes(selected)

    const visibleLines = lineLayer
      .selectAll('.driver-line')
      .data(codes, code => code)
      .join(
        enter => enter.append('path').attr('class', 'driver-line'),
        update => update,
        exit => exit.remove()
      )
    visibleLines
      .attr('d', code => line(getPoints(code)))
      .attr('stroke', code => getDriver(code).teamColor)
      .attr('stroke-width', code => {
        if (code === focus) return code === hovered ? 5 : 3
        return code === hovered ? 3 : 1.5
      })
      .attr('opacity', code => (hovered !== null && code !== hovered) ? 0.2 : 1)

    const hitLines = hitLayer
      .selectAll('.driver-line-hit')
      .data(codes, code => code)
      .join(
        enter => enter.append('path').attr('class', 'driver-line-hit'),
        update => update,
        exit => exit.remove()
      )
    hitLines
      .attr('d', code => line(getPoints(code)))
      .on('mouseenter', (_event, code) => selection.setHovered(code))
      .on('mouseleave', () => selection.setHovered(null))
  }

  const unsubscribeSelection = selection.subscribe(({ selected, hovered }) => {
    updateLines(selected, hovered)
  })

  const playhead = plot.append('line')
    .attr('class', 'position-playhead')
    .attr('y1', margin.top)
    .attr('y2', height - margin.bottom)

  const currentDot = plot.append('circle')
    .attr('class', 'current-position')
    .attr('r', 6)
    .attr('fill', color)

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
    .text('Position')

  const unsubscribeClock = clock.subscribe(({ t }) => {
    const lap = lapAtTime(t, laps)
    const xPosition = x(lap)
    const position = positionAtLap(lap, focusPoints)

    playhead
      .attr('x1', xPosition)
      .attr('x2', xPosition)

    revealRect
      .attr('width', Math.max(0, xPosition))

    currentDot
      .attr('cx', xPosition)
      .attr('cy', y(position))
  })

  const unsubscribeMoments = navigator.subscribe(({ index }) => {
    momentMarkers
      .classed('moment-marker-selected', item => item.index === index)
      .attr('r', item => item.index === index ? 9 : 6)
    momentSpans
      .classed('moment-span-selected', item => item.index === index)
  })

  momentLayer.raise()

  return () => {
    unsubscribeClock()
    unsubscribeSelection()
    unsubscribeMoments()
  }
}
