import * as d3 from 'd3'

const MAX_TOASTS = 5
const FADE_MS = 350

function formatLapTime(seconds) {
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${(seconds - minutes * 60).toFixed(3).padStart(6, '0')}`
}

export function createFastestLapFlash(container, trackMap, navigator) {
  const stack = document.createElement('ol')
  stack.className = 'fastest-toasts'
  stack.setAttribute('aria-label', 'Fastest laps')
  stack.setAttribute('aria-live', 'polite')
  container.append(stack)

  let shownId = null
  let shownIndex = null
  let active = false
  let clearTimer = null

  function setActive(next) {
    active = next
    stack.classList.toggle('is-visible', next)
    d3.select(trackMap.svg).classed('is-hiding-cars', next)
  }

  function addToast(event) {
    clearTimeout(clearTimer)
    if (!active) {
      stack.replaceChildren()
      setActive(true)
    }
    stack.querySelector('.is-latest')?.classList.remove('is-latest')

    const toast = document.createElement('li')
    toast.className = 'fastest-toast is-latest'
    const title = document.createElement('span')
    title.className = 'fastest-toast-title'
    title.textContent = `Fastest lap - L${event.lap}`
    const time = document.createElement('strong')
    time.textContent = formatLapTime(event.lapTime)
    const gain = document.createElement('span')
    gain.className = 'fastest-toast-gain'
    gain.textContent = event.improvement === null ? '' : `−${event.improvement.toFixed(3)}`
    toast.append(title, time, gain)
    stack.append(toast)

    while (stack.children.length > MAX_TOASTS) stack.firstElementChild.remove()
  }

  function dismiss() {
    if (!active) return
    setActive(false)
    clearTimer = setTimeout(() => stack.replaceChildren(), FADE_MS)
  }

  const unsubscribe = navigator.subscribe(({ phase, index, fastestFlash }) => {
    if (phase !== 'travelling' || index !== shownIndex) dismiss()
    shownIndex = index
    if (!fastestFlash || fastestFlash.id === shownId) return
    shownId = fastestFlash.id
    if (phase === 'travelling') addToast(fastestFlash)
  })

  return () => {
    unsubscribe()
    clearTimeout(clearTimer)
    setActive(false)
    stack.remove()
  }
}
