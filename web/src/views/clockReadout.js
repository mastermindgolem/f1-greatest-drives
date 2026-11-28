export function createClockReadout(container, clock) {
  const display = document.createElement('time')
  const button = document.createElement('button')

  button.type = 'button'
  button.addEventListener('click', clock.toggle)
  container.append(display, button)

  function formatTime(seconds) {
    const total = Math.floor(seconds)
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor((total % 3600) / 60)
    const remainingSeconds = total % 60
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
  }

  const unsubscribe = clock.subscribe(({ t, playing }) => {
    display.textContent = formatTime(t)
    display.dateTime = `PT${t}S`
    button.textContent = playing ? 'Pause' : 'Play'
  })

  return () => {
    unsubscribe()
    button.removeEventListener('click', clock.toggle)
  }
}
