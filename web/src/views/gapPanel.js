import * as d3 from 'd3'
import { gapsAtTime } from '../data/gaps.js'
import { distanceAt } from '../data/positions.js'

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

  const svg = d3.select(container)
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
        .attr('y', -10)
        .attr('text-anchor', 'middle')
        .text(driver => driver.code)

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

  const message = plot.append('text')
    .attr('class', 'gap-suspended-message')
    .attr('x', width / 2)
    .attr('y', 35)
    .attr('text-anchor', 'middle')
    .text('Race suspended')
    .style('display', 'none')

  const unsubscribeClock = clock.subscribe(({ t }) => {
    const gaps = gapsAtTime(data, t)
    const gapByCode = new Map(gaps?.map(gap => [gap.code, gap]) ?? [])

    const runningOrder = data.race.drivers
      .filter(driver => driver.laps > 0)
      .map(driver => ({
        code: driver.code,
        distance: distanceAt(data.timeline, driver.code, t),
      }))
      .sort((a, b) => b.distance - a.distance)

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

    edgeLabels
      .classed('gap-edge-hidden', d => (
        d.side === 'ahead' ? aheadCount === 0 : behindCount === 0
      ))
      .text(d => {
        const count = d.side === 'ahead' ? aheadCount : behindCount
        return `${d.side === 'ahead' ? '−' : '+'}${count}`
      })

    svg.classed('gap-panel-suspended', gaps === null)
    message.style('display', gaps === null ? null : 'none')
  })

  const unsubscribeSelection = selection.subscribe(({ hovered }) => {
    cars
      .classed('gap-dot-hovered', driver => driver.code === hovered)
      .classed('gap-dot-dimmed', driver => (
        hovered !== null && driver.code !== hovered
      ))
  })

  return () => {
    unsubscribeClock()
    unsubscribeSelection()
  }
}
