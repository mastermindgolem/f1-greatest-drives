import * as d3 from 'd3'
import { distanceAt } from '../data/positions.js'

const MOMENT_PHASES = new Set(['arrived', 'playing', 'done'])

export function createCars(trackPath, data, clock, selection, navigator) {
  const svg = d3.select(trackPath.ownerSVGElement)
  const totalLength = trackPath.getTotalLength()
  const focus = data.race.focusDriver

  const activeDrivers = data.race.drivers
    .filter(driver => driver.laps > 0)

  const focusDriver = activeDrivers.find(
    driver => driver.code === focus
  )
  if (!focusDriver) {
    throw new Error(`Focus driver ${focus} is not drawable`)
  }

  const drivers = [
    ...activeDrivers.filter(driver => driver.code !== focus),
    focusDriver
  ]

  const retirementTimes = new Map(
    data.race.drivers
      .filter(driver => driver.laps > 0 && driver.laps < data.race.totalLaps)
      .map(driver => [
        driver.code,
        data.laps[driver.code].at(-1)?.endTime
      ])
  )

  const layer = svg.append('g').attr('class', 'cars')

  const cars = layer
    .selectAll('.car')
    .data(drivers, driver => driver.code)
    .join('circle')
    .attr('class', driver => driver.code === focus ? 'car car-focus' : 'car')
    .attr('fill', driver => driver.teamColor)
    .on('mouseenter', (_event, driver) => selection.setHovered(driver.code))
    .on('mouseleave', () => selection.setHovered(null))

  const labels = layer
    .selectAll('.car-label')
    .data(drivers, driver => driver.code)
    .join('text')
    .attr('class', driver => driver.code === focus ? 'car-label car-label-focus' : 'car-label')
    .attr('fill', driver => driver.teamColor)
    .attr('dy', '-1.1em')
    .text(driver => driver.code)

  let hovered = null
  let highlighted = []

  function updateEmphasis() {
    const highlighting = highlighted.length > 0

    cars
      .classed('car-hovered', driver => driver.code === hovered)
      .classed('car-highlighted', driver => highlighted.includes(driver.code))
      .classed('car-dimmed', driver => (
        hovered !== null
          ? driver.code !== hovered
          : highlighting && driver.code !== focus && !highlighted.includes(driver.code)
      ))

    labels.classed('car-label-visible', driver => driver.code === focus || driver.code === hovered)
  }

  const unsubscribeSelection = selection.subscribe(state => {
    hovered = state.hovered
    updateEmphasis()
  })

  const unsubscribeNavigator = navigator.subscribe(({ index, phase }) => {
    const moment = index === null ? null : data.moments[index]
    highlighted = moment && MOMENT_PHASES.has(phase) ? moment.driverHighlight ?? [] : []
    updateEmphasis()
  })

  const unsubscribe = clock.subscribe(({ t }) => {
    const points = new Map()

    cars.each(function (driver) {
      const distance = distanceAt(data.timeline, driver.code, t)
      const lapFraction = distance - Math.floor(distance)
      const point = trackPath.getPointAtLength(lapFraction * totalLength)
      const retirementTime = retirementTimes.get(driver.code)
      points.set(driver.code, point)

      d3.select(this)
        .attr('cx', point.x)
        .attr('cy', point.y)
        .classed('car-retired', retirementTime !== undefined && t >= retirementTime)
    })

    labels
      .attr('x', driver => points.get(driver.code).x)
      .attr('y', driver => points.get(driver.code).y)
  })

  return () => {
    unsubscribe()
    unsubscribeSelection()
    unsubscribeNavigator()
  }
}
