import * as d3 from 'd3'
import { distanceAt } from '../data/positions.js'

export function createCars(trackPath, data, clock, selection) {
  const svg = d3.select(trackPath.ownerSVGElement)
  const totalLength = trackPath.getTotalLength()
  const focus = data.race.focusDriver

  const activeDrivers = data.race.drivers
    .filter(driver => driver.laps > 0)

  const focusDriver = activeDrivers.find(
    driver => driver.code === focus,
  )
  if (!focusDriver) {
    throw new Error(`Focus driver ${focus} is not drawable`)
  }

  const drivers = [
    ...activeDrivers.filter(driver => driver.code !== focus),
    focusDriver,
  ]

  const retirementTimes = new Map(
    data.race.drivers
      .filter(driver => driver.laps > 0 && driver.laps < data.race.totalLaps)
      .map(driver => [
        driver.code,
        data.laps[driver.code].at(-1)?.endTime,
      ]),
  )

  const cars = svg
    .append('g')
    .attr('class', 'cars')
    .selectAll('.car')
    .data(drivers, driver => driver.code)
    .join('circle')
    .attr('class', driver => driver.code === focus ? 'car car-focus' : 'car')
    .attr('r', driver => driver.code === focus ? 7 : 5)
    .attr('fill', driver => driver.teamColor)
    .on('mouseenter', (_event, driver) => selection.setHovered(driver.code))
    .on('mouseleave', () => selection.setHovered(null))

  const unsubscribeSelection = selection.subscribe(({ hovered }) => {
    cars
      .classed('car-hovered', driver => driver.code === hovered)
      .classed('car-dimmed', driver => hovered !== null && driver.code !== hovered)
  })

  const unsubscribe = clock.subscribe(({ t }) => {
    cars.each(function (driver) {
      const distance = distanceAt(data.timeline, driver.code, t)
      const lapFraction = distance - Math.floor(distance)
      const point = trackPath.getPointAtLength(lapFraction * totalLength)
      const retirementTime = retirementTimes.get(driver.code)

      d3.select(this)
        .attr('cx', point.x)
        .attr('cy', point.y)
        .classed('car-retired', retirementTime !== undefined && t >= retirementTime)
    })
  })

  return () => {
    unsubscribe()
    unsubscribeSelection()
  }
}
