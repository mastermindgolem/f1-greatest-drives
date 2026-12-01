const SPEEDS = [1, 2, 5, 10, 30, 60]
const DEFAULT_JUMP_SECONDS = 90

function isTextField(target) {
  return target instanceof HTMLTextAreaElement
    || (target instanceof HTMLInputElement && target.type !== 'range')
}

export function createControls(container, clock, { start, end, jumpSeconds = DEFAULT_JUMP_SECONDS, onUserInput = () => {} }) {
  const speedLabel = document.createElement('label')
  speedLabel.textContent = 'Speed '

  const speed = document.createElement('select')
  speed.setAttribute('aria-label', 'Playback speed')
  for (const value of SPEEDS) {
    const option = document.createElement('option')
    option.value = String(value)
    option.textContent = `${value}×`
    speed.append(option)
  }
  speed.value = String(clock.getState().speed)
  speedLabel.append(speed)

  const scrubber = document.createElement('input')
  scrubber.type = 'range'
  scrubber.min = String(start)
  scrubber.max = String(end)
  scrubber.step = '1'
  scrubber.value = String(clock.getState().t)
  scrubber.setAttribute('aria-label', 'Race time')

  const scrubberLabel = document.createElement('label')
  scrubberLabel.textContent = 'Race time '
  scrubberLabel.append(scrubber)
  container.append(speedLabel, scrubberLabel)

  let dragging = false
  const onSpeedChange = () => {
    onUserInput()
    clock.setSpeed(Number(speed.value))
  }
  const onPointerDown = () => { dragging = true }
  const onPointerUp = () => { dragging = false }
  const onScrub = () => {
    onUserInput()
    clock.seek(Number(scrubber.value))
  }
  speed.addEventListener('change', onSpeedChange)
  scrubber.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerUp)
  scrubber.addEventListener('input', onScrub)

  const unsubscribe = clock.subscribe(({ t, speed: playbackSpeed }) => {
    if (!dragging) scrubber.value = String(t)
    speed.value = String(playbackSpeed)
  })

  function onKeydown(event) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return

    if (event.key === ' ') {
      if (event.target instanceof HTMLButtonElement
        || event.target instanceof HTMLSelectElement
        || isTextField(event.target)) return
      event.preventDefault()
      onUserInput()
      clock.toggle()
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (event.target instanceof HTMLSelectElement || isTextField(event.target)) return
      event.preventDefault()
      const dir = event.key === 'ArrowLeft' ? -1 : 1
      onUserInput()
      clock.seek(clock.getState().t + dir * jumpSeconds)
    }
  }

  document.addEventListener('keydown', onKeydown)

  return () => {
    unsubscribe()
    speed.removeEventListener('change', onSpeedChange)
    scrubber.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
    scrubber.removeEventListener('input', onScrub)
    document.removeEventListener('keydown', onKeydown)
  }
}
