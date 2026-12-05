const MAX_FRAME_GAP = 0.25
const SPEED_EASE_SECONDS = 0.35
const APPROACH_RATE = 2.5
const APPROACH_MIN_SPEED = 2

export function createRaceClock(endTime, { speed = 30 } = {}) {
  if (!Number.isFinite(endTime) || endTime < 0) {
    throw new RangeError('endTime must be a non-negative number')
  }
  if (!Number.isFinite(speed) || speed <= 0) {
    throw new RangeError('speed must be greater than zero')
  }

  let state = {
    t: 0,
    playing: false,
    speed
  }

  const listeners = new Set()
  let frameId = null
  let previousFrame = null
  let effectiveSpeed = speed
  let stopAt = null

  function notify() {
    const snapshot = { ...state }
    for (const listener of listeners) {
      listener(snapshot)
    }
  }

  function stopFrame() {
    if (frameId !== null) {
      cancelAnimationFrame(frameId)
      frameId = null
    }
    previousFrame = null
  }

  function easedSpeed(elapsed) {
    const blend = 1 - Math.exp(-elapsed / SPEED_EASE_SECONDS)
    const eased = effectiveSpeed * (state.speed / effectiveSpeed) ** blend
    if (stopAt === null || stopAt <= state.t) return eased
    return Math.min(eased, Math.max(APPROACH_MIN_SPEED, (stopAt - state.t) * APPROACH_RATE))
  }

  function tick(timestamp) {
    if (!state.playing) return

    if (previousFrame !== null) {
      const elapsed = (timestamp - previousFrame) / 1000
      if (elapsed < MAX_FRAME_GAP) {
        effectiveSpeed = easedSpeed(elapsed)
        state.t = Math.min(state.t + elapsed * effectiveSpeed, endTime)

        if (state.t >= endTime) {
          state.t = endTime
          state.playing = false
        }

        notify()
      }
    }

    previousFrame = timestamp
    if (state.playing) {
      frameId = requestAnimationFrame(tick)
    } else {
      stopFrame()
    }
  }

  function play() {
    if (state.playing || state.t >= endTime) return
    state.playing = true
    previousFrame = null
    notify()
    frameId = requestAnimationFrame(tick)
  }

  function pause() {
    if (!state.playing) return
    state.playing = false
    stopFrame()
    notify()
  }

  function toggle() {
    if (state.playing) pause()
    else play()
  }

  function seek(time) {
    if (!Number.isFinite(time)) {
      throw new TypeError('time must be a number')
    }
    state.t = Math.max(0, Math.min(time, endTime))
    if (state.t >= endTime) {
      state.playing = false
      stopFrame()
    } else {
      previousFrame = null
    }
    notify()
  }

  function setSpeed(nextSpeed, smooth = false) {
    if (!Number.isFinite(nextSpeed) || nextSpeed <= 0) {
      throw new RangeError('speed must be greater than zero')
    }
    state.speed = nextSpeed
    if (!smooth) effectiveSpeed = nextSpeed
    notify()
  }

  function setStopAt(time) {
    stopAt = time
  }

  function subscribe(listener) {
    listeners.add(listener)
    listener({ ...state })
    return () => listeners.delete(listener)
  }

  return {
    play,
    pause,
    toggle,
    seek,
    setSpeed,
    setStopAt,
    subscribe,
    getState: () => ({ ...state })
  }
}
