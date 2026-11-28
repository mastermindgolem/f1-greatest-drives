import * as d3 from 'd3'

function lapAtTime(time, laps) {

  for (const lap of laps) {
    const start = lap.startTime
    const end = lap.endTime

    if (start <= time && time <= end) {
      const fraction = (time - start) / (end - start)
      return lap.lapNumber - 1 + fraction
    }

    if (time < start) {
      return lap.lapNumber - 1
    }
  }

  return laps.at(-1)?.lapNumber ?? 0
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
}
