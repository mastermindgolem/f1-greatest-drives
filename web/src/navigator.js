import { createFreeState, step } from './navigatorState.js'
import { sameGroup } from './data/momentGroups.js'
import { distanceAt, timeReaching } from './data/positions.js'
import { trackStatusAt, trackStatusChanges } from './data/raceStatus.js'
import { leaderFastestLaps } from './data/fastestLaps.js'

export const LEAD = 3
const TRAVEL_SPEED = 60
const MOMENT_SPEED = 1
const DEFAULT_LENGTH = 5
const MIN_LAP_RUN = 0.15
const SKIP_FADE_MS = 350
const SKIP_HOLD_MS = 1400
export const STATUS_HOLD_MS = 2400
const MAX_STEP_FRAMES = 0.3

export function createNavigator(clock, data) {
  const { moments } = data
  const focus = data.race.focusDriver
  const statusChanges = trackStatusChanges(data.race.trackStatus)
  const fastestLaps = data.race.fastestLapToasts ? leaderFastestLaps(data.laps, focus) : []
  let state = createFreeState()
  let startAt = null
  let endAt = null
  let busy = false
  let chaining = false
  let delayTimer = null
  let delayLeft = 0
  let delayStarted = 0
  let lapSkip = null
  let banner = null
  let skipTimers = []
  let cause = null
  let statusFlash = null
  let statusTimer = null
  let flashCount = 0
  let fastestFlash = null
  let previousT = clock.getState().t

  const listeners = new Set()

  function snapshot() {
    return { ...state, banner, cause, statusFlash, fastestFlash }
  }

  function notify() {
    const current = snapshot()

    for (const listener of listeners) listener(current)
  }

  function planLapSkip(from, to) {
    const fromDistance = distanceAt(data.timeline, focus, from)
    const firstFastest = fastestLaps.find(event => event.time > from && event.time < to)
    const toDistance = distanceAt(data.timeline, focus, firstFastest?.time ?? to)

    let leaveLap = Math.ceil(fromDistance)
    if (leaveLap - fromDistance < MIN_LAP_RUN) leaveLap += 1
    let joinLap = Math.floor(toDistance)
    if (toDistance - joinLap < MIN_LAP_RUN) joinLap -= 1
    if (joinLap <= leaveLap) return null

    const leaveAt = timeReaching(data.timeline, focus, leaveLap)
    const joinAt = timeReaching(data.timeline, focus, joinLap)
    if (leaveAt === null || joinAt === null) return null

    return { leaveAt, joinAt, laps: joinLap - leaveLap, lap: joinLap + 1, started: false }
  }

  function clearLapSkip() {
    skipTimers.forEach(clearTimeout)
    skipTimers = []
    lapSkip = null
    banner = null
  }

  function travelStop(t) {
    const target = lapSkip && !lapSkip.started ? lapSkip.leaveAt : startAt
    const change = statusChanges.find(change => change.time > t)
    return change && change.time < target ? change.time : target
  }

  function resumeTravel() {
    clock.setStopAt(travelStop(clock.getState().t))
    clock.play()
  }

  function showStatus(change) {
    flashCount += 1
    statusFlash = { ...change, id: flashCount }
    notify()
  }

  function holdForStatus(change, then) {
    statusTimer = setTimeout(() => {
      statusTimer = null
      then()
    }, STATUS_HOLD_MS)
    clock.pause()
    showStatus(change)
  }

  function clearStatus() {
    clearTimeout(statusTimer)
    statusTimer = null
  }

  function crossed(events, from, to, speed) {
    const step = to - from
    if (step <= 0 || step > speed * MAX_STEP_FRAMES) return null
    return events.find(event => from < event.time && event.time <= to) ?? null
  }

  function announceFastest(from, to, speed) {
    const event = crossed(fastestLaps, from, to, speed)
    if (!event) return
    flashCount += 1
    fastestFlash = { ...event, id: flashCount }
    notify()
  }

  function startLapSkip() {
    const skip = lapSkip
    const leftAt = clock.getState().t
    skip.started = true
    clock.pause()
    banner = {
      title: `${skip.laps} lap${skip.laps === 1 ? '' : 's'} later`,
      subtitle: `Lap ${skip.lap}`
    }
    notify()

    skipTimers.push(setTimeout(() => {
      clock.seek(skip.joinAt)
      skipTimers.push(setTimeout(() => {
        const before = trackStatusAt(data.race.trackStatus, leftAt)
        const after = trackStatusAt(data.race.trackStatus, skip.joinAt)
        lapSkip = null
        banner = null
        notify()
        if (after === before) resumeTravel()
        else holdForStatus({ time: skip.joinAt, type: before === 'RED' && after === 'GREEN' ? 'RESTART' : after }, resumeTravel)
      }, SKIP_HOLD_MS))
    }, SKIP_FADE_MS))
  }

  function skipSuspension(t) {
    const suspension = data.race.suspensions.find(
      s => t >= s.start && t < s.end && startAt > s.end
    )
    if (!suspension) return false

    const near = change => change.time >= suspension.start - 5 && change.time <= suspension.end + 5
    const red = statusChanges.find(change => change.type === 'RED' && near(change))
    const restart = statusChanges.find(change => change.type === 'RESTART' && near(change))
    const jump = () => {
      if (restart) holdForStatus({ ...restart, time: suspension.end }, resumeTravel)
      clock.seek(suspension.end)
      if (!restart && !lapSkip?.started) resumeTravel()
    }
    if (red) holdForStatus(red, jump)
    else jump()
    return true
  }

  function dispatch(event) {
    if (busy) return

    const hasResume = state.phase === 'free'
      && ['goTo', 'next', 'prev'].includes(event.type)
    const nextEvent = hasResume
      ? { ...event, resume: clock.getState() }
      : event
    const nextState = step(state, nextEvent, { momentCount: moments.length })

    if (nextState === state) return

    const previous = state
    state = nextState
    cause = event.type
    if (event.type === 'rewind' || event.type === 'finish') chaining = false
    busy = true
    let reachedImmediately = false

    try {
      reachedImmediately = applyTransition(previous, nextState, event)
      notify()
    } finally {
      busy = false
    }

    if (reachedImmediately) dispatch({ type: 'reached' })

    continueChain(event)
  }

  function continueChain(event) {
    const finished = event.type === 'reached' || event.type === 'clipEnded'

    if (state.phase === 'done' && finished && sameGroup(moments, state.index, state.index + 1)) {
      chaining = true
      dispatch({ type: 'next' })
    } else if (state.phase === 'arrived' && chaining) {
      chaining = false
      dispatch({ type: 'play' })
    } else if (state.phase !== 'travelling') {
      chaining = false
    }
  }

  function clearDelay() {
    clearTimeout(delayTimer)
    delayTimer = null
    delayLeft = 0
  }

  function startDelay(ms) {
    delayStarted = performance.now()
    delayLeft = ms
    delayTimer = setTimeout(() => {
      delayTimer = null
      delayLeft = 0
      clock.play()
    }, ms)
  }

  function togglePause() {
    if (state.phase !== 'playing') return

    if (delayTimer) {
      clearTimeout(delayTimer)
      delayTimer = null
      delayLeft -= performance.now() - delayStarted
    } else if (delayLeft > 0) {
      startDelay(delayLeft)
    } else {
      clock.toggle()
    }
  }

  function applyTransition(previous, next, event) {
    clearDelay()
    clearLapSkip()
    clearStatus()
    clock.setStopAt(null)

    if (next.phase === 'travelling') {
      const moment = moments[next.index]
      const now = clock.getState().t
      startAt = Math.max(0, moment.time - LEAD)
      endAt = startAt + momentLength(moment)

      if (startAt <= now) {
        clock.seek(startAt)
        return true
      }

      lapSkip = planLapSkip(now, startAt)
      clock.setStopAt(travelStop(now))
      clock.setSpeed(TRAVEL_SPEED, true)
      clock.play()
      return false
    }

    if (next.phase === 'arrived') {
      clock.pause()
      clock.seek(startAt)
      return false
    }

    if (next.phase === 'playing') {
      const moment = moments[next.index]
      if (previous.phase === 'done') clock.seek(startAt)
      clock.setSpeed(moment.speed ?? MOMENT_SPEED)
      if (!moment.hold) {
        if (moment.clipOffset) startDelay(moment.clipOffset * 1000)
        else clock.play()
      }
      return false
    }

    if (next.phase === 'done') {
      clock.pause()
      if (!moments[next.index].hold) clock.seek(endAt)
      return false
    }

    if (next.phase === 'free' && event.type !== 'userInput' && previous.resume) {
      const heldMoment = previous.phase === 'done'
        && moments[previous.index]?.hold
      const restoreTime = previous.phase === 'travelling'
        || previous.phase === 'arrived'
        || heldMoment
        ? previous.resume.t
        : clock.getState().t

      clock.pause()
      clock.seek(restoreTime)
      clock.setSpeed(previous.resume.speed, true)
      if (previous.resume.playing) clock.play()
    }

    return false
  }

  const unsubscribeClock = clock.subscribe(({ t, speed }) => {
    const from = previousT
    previousT = t
    if (busy) return

    if (state.phase === 'travelling') {
      if (lapSkip?.started || statusTimer) return
      announceFastest(from, t, speed)
      const change = crossed(statusChanges, from, t, speed)
      if (change && change.time < startAt) holdForStatus(change, resumeTravel)
      else if (lapSkip && t >= lapSkip.leaveAt) startLapSkip()
      else if (t >= startAt) dispatch({ type: 'reached' })
      else skipSuspension(t)
    } else if (state.phase === 'playing') {
      announceFastest(from, t, speed)
      const change = crossed(statusChanges, from, t, speed)
      if (change) showStatus(change)
      if (t >= endAt) dispatch({ type: 'reached' })
    }
  })

  return {
    goTo: (index, autoplay = false) => {
      chaining = autoplay
      dispatch({ type: 'goTo', index })
    },
    next: () => dispatch({ type: 'next' }),
    prev: () => dispatch({ type: 'prev' }),
    play: () => dispatch({ type: 'play' }),
    rewind: () => dispatch({ type: 'rewind' }),
    finish: () => dispatch({ type: 'finish' }),
    togglePause,
    exit: () => dispatch({ type: 'exit' }),
    userInput: () => dispatch({ type: 'userInput' }),
    subscribe(listener) {
      listeners.add(listener)
      listener(snapshot())
      return () => listeners.delete(listener)
    },
    getState: snapshot,
    clipEnded: () => dispatch({ type: 'clipEnded' }),
    destroy: unsubscribeClock
  }
}

export function momentLength(moment) {
  if (moment.endTime !== undefined) return moment.endTime - moment.time
  if (!moment.clip) return DEFAULT_LENGTH
  const playable = moment.clip.end - moment.clip.start - (moment.clipOffset ?? 0)
  return playable * (moment.speed ?? MOMENT_SPEED)
}
