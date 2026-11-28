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

export function createControls(container, data) {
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
  
  const focus = data.race.focusDriver
  const driver = data.race.drivers.find(driver=> driver.code === focus)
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
    .domain([0, data.race.totalLength])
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
    .attr('height', height -  margin.top - margin.bottom)
}
