import * as d3 from 'd3'

const PADDING = 50
const LABEL_OFFSET = 26
const START_TICK = 14
const ZOOM_MS = 800

function nearestIndex(points, x, y) {
  return d3.minIndex(points, ([px, py]) => (px - x) ** 2 + (py - y) ** 2)
}

function outwardNormal(points, i) {
  const n = points.length
  const [ax, ay] = points[(i - 1 + n) % n]
  const [bx, by] = points[(i + 1) % n]
  const length = Math.hypot(bx - ax, by - ay) || 1
  const normal = [-(by - ay) / length, (bx - ax) / length]
  const [px, py] = points[i]
  const probe = [px + normal[0], py + normal[1]]
  return d3.polygonContains(points, probe) ? [-normal[0], -normal[1]] : normal
}

function labelPosition(points, corner) {
  const i = nearestIndex(points, corner.x, corner.y)
  const [nx, ny] = outwardNormal(points, i)
  const [px, py] = points[i]
  return [px + nx * LABEL_OFFSET, py + ny * LABEL_OFFSET]
}

function startTick(points) {
  const [px, py] = points[0]
  const [nx, ny] = outwardNormal(points, 0)
  return [
    [px - nx * START_TICK, py - ny * START_TICK],
    [px + nx * START_TICK, py + ny * START_TICK],
  ]
}

export function createTrackMap(container, data) {
  const { width, height, points, corners } = data.track

  const pathPoints = [
    points.at(-1),
    ...points.slice(0, -1),
  ]
  const outline = d3.line().curve(d3.curveCatmullRomClosed)(pathPoints)

  const fullView = [
    -PADDING,
    -PADDING,
    width + 2 * PADDING,
    height + 2 * PADDING
  ]

  const svg = d3
    .select(container)
    .append('svg')
    .attr('class', 'track-map')

  svg.append('path').attr('class', 'track-edge').attr('d', outline)
  const trackPath = svg.append('path').attr('class', 'track-surface').attr('d', outline)

  svg
    .append('path')
    .attr('class', 'start-line')
    .attr('d', d3.line()(startTick(points)))

  svg
    .append('g')
    .attr('class', 'corner-labels')
    .selectAll('text')
    .data(corners)
    .join('text')
    .attr('transform', (corner) => `translate(${labelPosition(points, corner)})`)
    .text((corner) => `${corner.number}${corner.letter}`)
  
  let view = fullView

  function pixelsPerUnit(box) {
    const bounds = svg.node().getBoundingClientRect()
    
    return Math.min(bounds.width / box[2], bounds.height / box[3])
  }

  function applyView(box) {
    view = box

    svg
      .attr('viewBox', box)
      .style('--map-scale', pixelsPerUnit(box) / pixelsPerUnit(fullView) || 1)
  }

  function zoomTo(box) {
    const from = view

    svg.interrupt('zoom')
      .transition('zoom')
      .duration(ZOOM_MS)
      .ease(d3.easeCubicInOut)
      .tween('viewBox', () => {
        return t => applyView(d3.interpolateArray(from, box)(t))
      })
  }

  applyView(fullView)

  return { 
    svg: svg.node(), 
    trackPath: trackPath.node(),
    fullView,
    zoomTo,
    reset: () => zoomTo(fullView)
  }
}
