import * as d3 from 'd3'

function lapAtTime(time, laps) {
  let previousLap = 0

  for (const lap of laps) {
    const start = lap.startTime
    const end = lap.endTime
    if (time < start) return previousLap
    if (time <= end) {
      const fraction = (time - start) / (end - start)
      return lap.lapNumber - 1 + fraction
    }

    previousLap = lap.lapNumber
  }

  return previousLap
}

export function createPositionChart(container, data) {
  const focus = data.race.focusDriver
  const width = 800
  const height = 420
  const margin = {
    top: 35,
    right: 45,
    bottom: 35,
    left: 45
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

  const points = [
    {
      lap: 0,
      position: driver.grid
    },
    ...laps.filter(lap => lap.position !== null)
    .map(lap => ({
      lap: lap.lapNumber,
      position: lap.position
    }))
  ]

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
    .attr('class', type => `status-band status-${type}`)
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
        .tickFormat(position => `P${position}`),
    )

  const color = driver?.teamColor ?? '#2563eb'

  const line = d3.line()
    .x(point => x(point.lap))
    .y(point => y(point.position))

  plot.append('path')
    .datum(points)
    .attr('fill', 'none')
    .attr('stroke', color)
    .attr('stroke-width', 3)
    .attr('d', line)

  plot.selectAll('.position-point')
    .data(points)
    .join('circle')
    .attr('class', 'position-point')
    .attr('cx', point => x(point.lap))
    .attr('cy', point => y(point.position))
    .attr('r', 3)
    .attr('fill', color)

  svg.append('text')
    .attr('x', width / 2)
    .attr('y', height - 5)
    .attr('text-anchor', 'middle')
    .text('Lap')

  svg.append('text')
    .attr('transform', 'rotate(-90)')
    .attr('x', -height / 2)
    .attr('y', 8)
    .attr('text-anchor', 'middle')
    .text('Position')
}
