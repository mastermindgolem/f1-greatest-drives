import * as d3 from 'd3'
import { gapsAtTime } from '../data/gaps.js'
import { distanceAt } from '../data/positions.js'
import {
  raceStatusAtTime,
  raceStatusLabel,
  raceStatusNote,
} from '../data/raceStatus.js'

export function createGapPanel(container, data, clock, selection) {
  const width = 800
  const height = 170
  const windowSeconds = 15
  const margin = {
    left: 55,
    right: 55,
  }
  const baselineY = 120
  const focus = data.race.focusDriver
  const root = d3.select(container)

  const summary = root.append('div')
    .attr('class', 'gap-panel-summary')

  summary.append('strong')
    .text(`Around ${focus}`)

  const position = summary.append('span')
    .attr('class', 'gap-panel-position')

  const leaderGap = summary.append('span')
    .attr('class', 'gap-panel-leader')

  summary.append('span')
    .attr('class', 'gap-panel-mode')
    .text('Time gaps · ±15s')

  const statusRow = root.append('div')
    .attr('class', 'gap-status-row')

  const statusPill = statusRow.append('span')
    .attr('class', 'gap-status-pill')

  const statusNote = statusRow.append('span')
    .attr('class', 'gap-status-note')

  const svg = root
    .append('svg')
    .attr('class', 'gap-ruler')
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('width', '100%')
    .attr('role', 'img')
    .attr('aria-label', `Gaps around ${focus}`)

  const x = d3.scaleLinear()
    .domain([-windowSeconds, windowSeconds])
    .range([margin.left, width - margin.right])
    .clamp(true)

  const plot = svg.append('g')

  plot.append('rect')
    .attr('class', 'gap-beyond gap-beyond-ahead')
    .attr('x', margin.left - 12)
    .attr('y', baselineY - 22)
    .attr('width', 12)
    .attr('height', 44)

  plot.append('rect')
    .attr('class', 'gap-beyond gap-beyond-behind')
    .attr('x', x(windowSeconds))
    .attr('y', baselineY - 22)
    .attr('width', 12)
    .attr('height', 44)

  const drsAhead = plot.append('rect')
    .attr('class', 'gap-drs gap-drs-ahead')
    .attr('x', x(-1))
    .attr('y', baselineY - 22)
    .attr('width', x(0) - x(-1))
    .attr('height', 44)

  const drsBehind = plot.append('rect')
    .attr('class', 'gap-drs gap-drs-behind')
    .attr('x', x(0))
    .attr('y', baselineY - 22)
    .attr('width', x(1) - x(0))
    .attr('height', 44)

  plot.append('line')
    .attr('class', 'gap-baseline')
    .attr('x1', x(-windowSeconds))
    .attr('x2', x(windowSeconds))
    .attr('y1', baselineY)
    .attr('y2', baselineY)

  const tickValues = [-15, -10, -5, 0, 5, 10, 15]
  const ticks = plot.selectAll('.gap-tick')
    .data(tickValues)
    .join('g')
    .attr('class', 'gap-tick')
    .attr('transform', value => `translate(${x(value)}, ${baselineY})`)

  ticks.append('line').attr('y2', 8)
  ticks.append('text')
    .attr('y', 22)
    .attr('text-anchor', 'middle')
    .text(value => value === 0 ? '0' : `${value > 0 ? '+' : ''}${value}s`)

  const drivers = data.race.drivers
    .filter(driver => driver.laps > 0 && driver.code !== focus)

  const cars = plot.append('g')
    .attr('class', 'gap-cars')
    .selectAll('.gap-dot')
    .data(drivers, driver => driver.code)
    .join(enter => {
      const group = enter.append('g')
        .attr('class', 'gap-dot')
        .on('mouseenter', (_event, driver) => {
          selection.setHovered(driver.code)
        })
        .on('mouseleave', () => selection.setHovered(null))

      const lane = group.append('g')
        .attr('class', 'gap-dot-lane')

      lane.append('circle')
        .attr('r', 7)
        .attr('fill', driver => driver.teamColor)

      lane.append('text')
        .attr('class', 'gap-dot-code')
        .attr('y', -10)
        .attr('text-anchor', 'middle')
        .text(driver => driver.code)

      lane.append('text')
        .attr('class', 'gap-dot-value')
        .attr('y', 22)
        .attr('text-anchor', 'middle')

      return group
    })

  const edgeLabels = plot.selectAll('.gap-edge-label')
    .data([
      { side: 'ahead', value: -windowSeconds },
      { side: 'behind', value: windowSeconds },
    ])
    .join('text')
    .attr('class', d => `gap-edge-label gap-edge-${d.side}`)
    .attr('x', d => x(d.value))
    .attr('y', baselineY - 12)
    .attr('text-anchor', 'middle')

  const focusDriver = data.race.drivers.find(
    driver => driver.code === focus,
  )

  const focusMarker = plot.append('g')
    .attr('class', 'gap-focus')
    .attr('transform', `translate(${x(0)}, ${baselineY})`)

  focusMarker.append('circle')
    .attr('r', 10)
    .attr('fill', focusDriver.teamColor)

  focusMarker.append('text')
    .attr('y', 4)
    .attr('text-anchor', 'middle')
    .text(focus)

  let currentGaps = new Map()
  let hovered = null
  let selected = new Set([focus])

  function updateLabels() {
    const values = [...currentGaps.values()]
    const closestAhead = values
      .filter(gap => gap.gap < 0)
      .sort((a, b) => b.gap - a.gap)[0]
    const closestBehind = values
      .filter(gap => gap.gap > 0)
      .sort((a, b) => a.gap - b.gap)[0]
    const labelled = new Set([
      closestAhead?.code,
      closestBehind?.code,
      hovered,
      ...selected,
    ])

    cars.select('.gap-dot-code')
      .classed('gap-label-visible', driver => labelled.has(driver.code))

    cars.select('.gap-dot-value')
      .classed('gap-label-visible', driver => labelled.has(driver.code))
      .text(driver => {
        const gap = currentGaps.get(driver.code)?.gap
        return gap === undefined ? '' : `${gap >= 0 ? '+' : ''}${gap.toFixed(1)}s`
      })
  }

  const unsubscribeClock = clock.subscribe(({ t }) => {
    const status = raceStatusAtTime(data, t)
    const gaps = status === 'racing' ? gapsAtTime(data, t) : null
    const gapByCode = new Map(gaps?.map(gap => [gap.code, gap]) ?? [])
    currentGaps = gapByCode

    const runningOrder = data.race.drivers
      .filter(driver => driver.laps > 0)
      .map(driver => ({
        code: driver.code,
        distance: distanceAt(data.timeline, driver.code, t),
      }))
      .sort((a, b) => b.distance - a.distance)

    const focusPosition = runningOrder.findIndex(
      driver => driver.code === focus,
    ) + 1

    const leader = gaps
      ?.filter(gap => gap.gap < 0)
      .sort((a, b) => a.gap - b.gap)[0]
    const panelBehind = gaps
      ?.filter(gap => gap.gap > 0)
      .sort((a, b) => a.gap - b.gap)[0]

    position.text(focusPosition ? `P${focusPosition}` : '')
    leaderGap.text(
      leader
        ? `+${Math.abs(leader.gap).toFixed(1)}s to the lead`
        : panelBehind
          ? `leading by ${panelBehind.gap.toFixed(1)}s`
          : ''
    )

    const laneByCode = new Map(
      runningOrder.map((driver, rank) => [driver.code, rank % 4]),
    )

    cars
      .classed('gap-dot-hidden', driver => {
        const gap = gapByCode.get(driver.code)?.gap
        return gap === undefined || Math.abs(gap) > windowSeconds
      })
      .attr('transform', driver => {
        const gap = gapByCode.get(driver.code)?.gap ?? 0
        return `translate(${x(gap)}, 0)`
      })

    cars.select('.gap-dot-lane')
      .attr('transform', driver => {
        const lane = laneByCode.get(driver.code) ?? 0
        return `translate(0, ${baselineY - 22 - lane * 18})`
      })

    const aheadCount = gaps?.filter(gap => gap.gap < -windowSeconds).length ?? 0
    const behindCount = gaps?.filter(gap => gap.gap > windowSeconds).length ?? 0

    const closestAhead = gaps
      ?.filter(gap => gap.gap < 0)
      .sort((a, b) => b.gap - a.gap)[0]
    const closestBehind = gaps
      ?.filter(gap => gap.gap > 0)
      .sort((a, b) => a.gap - b.gap)[0]

    drsAhead.classed('gap-drs-active', closestAhead?.gap >= -1)
    drsBehind.classed('gap-drs-active', closestBehind?.gap <= 1)

    edgeLabels
      .classed('gap-edge-hidden', d => (
        d.side === 'ahead' ? aheadCount === 0 : behindCount === 0
      ))
      .text(d => {
        const count = d.side === 'ahead' ? aheadCount : behindCount
        return `${d.side === 'ahead' ? '−' : '+'}${count}`
      })

    const suspended = status !== 'racing'
    svg.classed('gap-panel-suspended', suspended)
    statusPill
      .attr('class', `gap-status-pill status-${status}`)
      .text(raceStatusLabel(status))
    statusNote.text(raceStatusNote(status))
    updateLabels()
  })

  const unsubscribeSelection = selection.subscribe(state => {
    hovered = state.hovered
    selected = state.selected
    cars
      .classed('gap-dot-hovered', driver => driver.code === hovered)
      .classed('gap-dot-dimmed', driver => (
        hovered !== null && driver.code !== hovered
      ))
    updateLabels()
  })

  return () => {
    unsubscribeClock()
    unsubscribeSelection()
  }
}
