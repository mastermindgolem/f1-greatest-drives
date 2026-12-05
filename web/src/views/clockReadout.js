export function createClockReadout(container, clock) {
  const display = document.createElement('time')
  container.append(display)

  function formatTime(seconds) {
    const total = Math.floor(seconds)
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor((total % 3600) / 60)
    const remainingSeconds = total % 60
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
  }

  return clock.subscribe(({ t }) => {
    display.textContent = formatTime(t)
    display.dateTime = `PT${t}S`
  })
}
