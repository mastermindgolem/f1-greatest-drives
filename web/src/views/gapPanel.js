import * as d3 from 'd3'
import {
  gapUnitAtTime,
  gapsAtTime,
  leaderGapText
} from '../data/gaps.js'
import { officialPositionAt } from '../data/positions.js'
import {
  raceStatusAtTime,
  raceStatusLabel,
  raceStatusNote
} from '../data/raceStatus.js'

export function createGapPanel(container, data, clock, selection, navigator) {
  const width = Math.max(300, Math.round(container.clientWidth))
  const height = 130
  const time = {
    window: 15,
    ticks: [-15, -10, -5, 0, 5, 10, 15],
    value: gap => gap.gap,
    format: value => `${value >= 0 ? '+' : ''}${value.toFixed(1)}s`,
    tick: value => value === 0
      ? '0'
      : `${value > 0 ? '+' : ''}${value}s`,
    label: 'Time gaps · ±15s',
    drs: true
  }
  const units = {
    time,
    closeTime: {
      ...time,
      window: 3,
      ticks: [-3, -2, -1, 0, 1, 2, 3],
      label: 'Time gaps · ±3s'
    },
    distance: {
      window: 100,
      ticks: [-100, -50, 0, 50, 100],
      value: gap => gap.meters,
      format: value => `${value >= 0 ? '+' : ''}${Math.round(value)} m`,
      tick: value => value === 0
        ? '0'
        : `${value > 0 ? '+' : ''}${value} m`,
      label: 'Track distance · ±100 m',
      drs: false
    }
  }
  const margin = {
    left: 55,
    right: 55
  }
  const baselineY = 100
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

  const mode = summary.append('span')
    .attr('class', 'gap-panel-mode')
    .text('Time gaps · ±15s')

  const statusPill = summary.append('span')
    .attr('class', 'gap-status-pill')

  const statusNote = summary.append('span')
    .attr('class', 'gap-status-note')

  const svg = root
    .append('svg')
    .attr('class', 'gap-ruler')
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('width', '100%')
    .attr('role', 'img')
    .attr('aria-label', `Gaps around ${focus}`)

  const x = d3.scaleLinear()
    .domain([-units.time.window, units.time.window])
    .range([margin.left, width - margin.right])
    .clamp(true)

  const plot = svg.append('g')

  plot.append('rect')
    .attr('class', 'gap-beyond gap-beyond-ahead')
    .attr('x', margin.left - 12)
    .attr('y', baselineY - 20)
    .attr('width', 12)
    .attr('height', 40)

  plot.append('rect')
    .attr('class', 'gap-beyond gap-beyond-behind')
    .attr('x', width - margin.right)
    .attr('y', baselineY - 20)
    .attr('width', 12)
    .attr('height', 40)

  const drsAhead = plot.append('rect')
    .attr('class', 'gap-drs gap-drs-ahead')
    .attr('y', baselineY - 20)
    .attr('height', 40)

  const drsBehind = plot.append('rect')
    .attr('class', 'gap-drs gap-drs-behind')
    .attr('y', baselineY - 20)
    .attr('height', 40)

  plot.append('line')
    .attr('class', 'gap-baseline')
    .attr('x1', margin.left)
    .attr('x2', width - margin.right)
    .attr('y1', baselineY)
    .attr('y2', baselineY)

  const axis = plot.append('g')
    .attr('class', 'gap-axis')
    .attr('transform', `translate(0, ${baselineY})`)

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
        .attr('r', 6)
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
      { side: 'ahead', value: -units.time.window },
      { side: 'behind', value: units.time.window }
    ])
    .join('text')
    .attr('class', d => `gap-edge-label gap-edge-${d.side}`)
    .attr('x', d => x(d.value))
    .attr('y', baselineY - 12)
    .attr('text-anchor', 'middle')

  const focusDriver = data.race.drivers.find(
    driver => driver.code === focus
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
  let currentUnit = units.time
  let currentUnitName = null

  function updateLabels() {
    const values = [...currentGaps.values()]
    const closestAhead = values
      .filter(gap => currentUnit.value(gap) < 0)
      .sort((a, b) => currentUnit.value(b) - currentUnit.value(a))[0]
    const closestBehind = values
      .filter(gap => currentUnit.value(gap) > 0)
      .sort((a, b) => currentUnit.value(a) - currentUnit.value(b))[0]
    const labelled = new Set([
      closestAhead?.code,
      closestBehind?.code,
      hovered,
      ...selected
    ])

    cars.select('.gap-dot-code')
      .classed('gap-label-visible', driver => labelled.has(driver.code))

    cars.select('.gap-dot-value')
      .classed('gap-label-visible', driver => labelled.has(driver.code))
      .text(driver => {
        const gap = currentGaps.get(driver.code)
        return gap ? currentUnit.format(currentUnit.value(gap)) : ''
      })
  }

  function inMoment() {
    return ['arrived', 'playing', 'done'].includes(navigator.getState().phase)
  }

  const unsubscribeClock = clock.subscribe(({ t }) => {
    const status = raceStatusAtTime(data, t)
    const gaps = status === 'racing' ? gapsAtTime(data, t) : null
    const momentUnit = inMoment() ? data.moments[navigator.getState().index].gapUnit : undefined
    const baseUnitName = momentUnit ?? gapUnitAtTime(data, t)
    const unitName = baseUnitName === 'time' && inMoment() ? 'closeTime' : baseUnitName
    const unit = units[unitName]
    const gapByCode = new Map(gaps?.map(gap => [gap.code, gap]) ?? [])
    currentGaps = gapByCode
    currentUnit = unit

    if (unitName !== currentUnitName) {
      currentUnitName = unitName
      x.domain([-unit.window, unit.window])
      mode.text(unit.label)
      axis.call(
        d3.axisBottom(x)
          .tickValues(unit.ticks)
          .tickFormat(unit.tick)
      )
    }

    drsAhead
      .attr('x', x(-1))
      .attr('width', x(0) - x(-1))
      .classed('gap-drs-active', unit.drs)

    drsBehind
      .attr('x', x(0))
      .attr('width', x(1) - x(0))
      .classed('gap-drs-active', unit.drs)

    const runningOrder = data.race.drivers
      .filter(driver => driver.laps > 0)
      .map(driver => ({
        code: driver.code,
        position: officialPositionAt(data.timeline, driver.code, t) ?? Infinity
      }))
      .sort((a, b) => a.position - b.position)

    const focusPosition = officialPositionAt(data.timeline, focus, t)

    position.text(focusPosition ? `P${focusPosition}` : '')
    leaderGap.text(
      leaderGapText(data, t, gaps, currentUnitName) ?? ''
    )

    const laneByCode = new Map(
      runningOrder.map((driver, rank) => [driver.code, rank % 4])
    )

    cars
      .classed('gap-dot-hidden', driver => {
        const gap = gapByCode.get(driver.code)
        const value = gap ? unit.value(gap) : 0
        return !gap || Math.abs(value) > unit.window
      })
      .attr('transform', driver => {
        const gap = gapByCode.get(driver.code)
        const value = gap ? unit.value(gap) : 0
        return `translate(${x(value)}, 0)`
      })

    cars.select('.gap-dot-lane')
      .attr('transform', driver => {
        const lane = laneByCode.get(driver.code) ?? 0
        return `translate(0, ${baselineY - 20 - lane * 15})`
      })

    const aheadCount = gaps
      ?.filter(gap => unit.value(gap) < -unit.window).length ?? 0
    const behindCount = gaps
      ?.filter(gap => unit.value(gap) > unit.window).length ?? 0

    const closestAhead = gaps
      ?.filter(gap => unit.value(gap) < 0)
      .sort((a, b) => unit.value(b) - unit.value(a))[0]
    const closestBehind = gaps
      ?.filter(gap => unit.value(gap) > 0)
      .sort((a, b) => unit.value(a) - unit.value(b))[0]

    drsAhead.classed(
      'gap-drs-active',
      unit.drs && closestAhead?.gap >= -1
    )
    drsBehind.classed(
      'gap-drs-active',
      unit.drs && closestBehind?.gap <= 1
    )

    edgeLabels
      .attr('x', d => d.side === 'ahead' ? x(-unit.window) : x(unit.window))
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
