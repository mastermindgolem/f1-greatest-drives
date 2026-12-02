import { createFreeState, step } from './navigatorState.js'

const LEAD = 3
const TRAVEL_SPEED = 60
const MOMENT_SPEED = 1
const DEFAULT_LENGTH = 5

export function createNavigator(clock, moments) {
  let state = createFreeState()
  let startAt = null
  let endAt = null
  let busy = false

  const listeners = new Set()

  function notify() {
    const snapshot = { ...state }

    for (const listener of listeners) listener(snapshot)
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
    busy = true
    let reachedImmediately = false

    try {
      reachedImmediately = applyTransition(previous, nextState, event)
      notify()
    } finally {
      busy = false
    }

    if (reachedImmediately) dispatch({ type: 'reached' })
  }

  function applyTransition(previous, next, event) {
    if (next.phase === 'travelling') {
      const moment = moments[next.index]
      startAt = Math.max(0, moment.time - LEAD)
      endAt = startAt + momentLength(moment)

      if (startAt <= clock.getState().t) {
        clock.seek(startAt)
        return true
      }

      clock.setSpeed(TRAVEL_SPEED)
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
      if (!moment.hold) clock.play()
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
      clock.setSpeed(previous.resume.speed)
      if (previous.resume.playing) clock.play()
    }

    return false
  }

  const unsubscribeClock = clock.subscribe(({ t }) => {
    if (busy) return

    if (state.phase === 'travelling' && t >= startAt) {
      dispatch({ type: 'reached' })
    } else if (state.phase === 'playing' && t >= endAt) {
      dispatch({ type: 'reached' })
    }
  })

  return {
    goTo: index => dispatch({ type: 'goTo', index }),
    next: () => dispatch({ type: 'next' }),
    prev: () => dispatch({ type: 'prev' }),
    play: () => dispatch({ type: 'play' }),
    exit: () => dispatch({ type: 'exit' }),
    userInput: () => dispatch({ type: 'userInput' }),
    subscribe(listener) {
      listeners.add(listener)
      listener({ ...state })
      return () => listeners.delete(listener)
    },
    getState: () => ({ ...state }),
    clipEnded: () => dispatch({ type: 'clipEnded' }),
    destroy: unsubscribeClock
  }
}

export function momentLength(moment,) {
  if (moment.endTime !== undefined) return moment.endTime - moment.time
  if (!moment.clip) return DEFAULT_LENGTH
  return (moment.clip.end - moment.clip.start) * (moment.speed ?? MOMENT_SPEED)
}
