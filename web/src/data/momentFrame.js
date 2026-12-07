import * as d3 from "d3"
import { distanceAt } from "./positions.js"
import { momentLength } from "../navigator.js"

const SAMPLE_COUNT = 24
const MIN_SIZE = 260
const PADDING_RATIO = 0.25
const FOLLOW_SIZE = 320

export function momentDistanceRange(data, moment) {
  if (moment.zoom === false) return [0, 1]
  if (moment.zoom) {
    const { from, to } = moment.zoom
    return [from, to < from ? to + 1 : to]
  }
  if (moment.lap === 0) return [-0.06, 0.04]

  const driver = moment.driver ?? data.race.focusDriver
  const from = distanceAt(data.timeline, driver, moment.time)
  const endTime = moment.time + momentLength(moment)
  const to = distanceAt(data.timeline, driver, endTime)

  return [from, to]
}

export function momentFrameBox(trackMap, data, moment) {
  const [from, to] = momentDistanceRange(data, moment)
  const totalLength = trackMap.trackPath.getTotalLength()

  if (to - from >= 0.95) return trackMap.fullView

  const points = d3.range(SAMPLE_COUNT + 1).map(i => {
    const frac = from + ((to - from) * i) / SAMPLE_COUNT
    const wrapped = ((frac % 1) + 1) % 1

    return trackMap.trackPath.getPointAtLength(wrapped * totalLength)
  })

  const [x0, x1] = d3.extent(points, p => p.x)
  const [y0, y1] = d3.extent(points, p => p.y)

  const rawWidth = Math.max(x1 - x0, MIN_SIZE)
  const rawHeight = Math.max(y1 - y0, MIN_SIZE)

  const width = rawWidth * (1 + 2 * PADDING_RATIO)
  const height = rawHeight * (1 + 2 * PADDING_RATIO)

  if (width >= trackMap.fullView[2] || height >= trackMap.fullView[3]) return trackMap.fullView

  return [
    (x0 + x1) / 2 - width / 2,
    (y0 + y1) / 2 - height / 2,
    width,
    height
  ]
}

export function momentFollowBox(trackMap, data, moment, t) {
  const driver = moment.driver ?? data.race.focusDriver
  const distance = distanceAt(data.timeline, driver, t)
  const lapFraction = distance - Math.floor(distance)
  const point = trackMap.trackPath.getPointAtLength(lapFraction * trackMap.trackPath.getTotalLength())

  return [point.x - FOLLOW_SIZE / 2, point.y - FOLLOW_SIZE / 2, FOLLOW_SIZE, FOLLOW_SIZE]
}
