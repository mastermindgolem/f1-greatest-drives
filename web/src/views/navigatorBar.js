export function createNavigatorBar(container, moments, navigator) {
  const previous = document.createElement('button')
  previous.type = 'button'
  previous.textContent = 'Prev'

  const current = document.createElement('span')
  current.className = 'navigator-current'

  const next = document.createElement('button')
  next.type = 'button'
  next.textContent = 'Next'

  const action = document.createElement('button')
  action.type = 'button'

  container.append(previous, current, next, action)

  previous.addEventListener('click', navigator.prev)
  next.addEventListener('click', navigator.next)
  action.addEventListener('click', onAction)

  function onAction() {
    const state = navigator.getState()

    if (state.phase === 'free') navigator.goTo(0)
    else if (state.phase === 'arrived') navigator.play()
    else if (state.phase === 'done') navigator.play()
    else navigator.exit()
  }

  function update({ phase, index }) {
    current.textContent = index === null
      ? `No moment selected`
      : `Moment ${index + 1} of ${moments.length}`

    previous.disabled = index === null || index === 0
    next.disabled = index !== null
      && index === moments.length - 1
      && phase !== 'done'

    action.textContent = {
      free: 'Travel',
      travelling: 'Back to the race',
      arrived: 'Play moment',
      playing: 'Back to the race',
      done: 'Replay'
    }[phase]
  }

  const unsubscribe = navigator.subscribe(update)

  function isTypingTarget(target) {
    return target instanceof HTMLInputElement
      || target instanceof HTMLTextAreaElement
      || target instanceof HTMLSelectElement
      || target.isContentEditable
  }

  function onKeydown(event) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return
    if (isTypingTarget(event.target)) return
    if (event.key === 'Enter' && event.target instanceof HTMLButtonElement) return

    if (event.key === 'Escape') {
      event.preventDefault()
      navigator.exit()
    } else if (event.key.toLowerCase() === 'n') {
      event.preventDefault()
      navigator.next()
    } else if (event.key.toLowerCase() === 'p') {
      event.preventDefault()
      navigator.prev()
    } else if (event.key === 'Enter') {
      const state = navigator.getState()
      if (state.phase === 'travelling' || state.phase === 'playing') return
      event.preventDefault()
      onAction()
    }
  }

  document.addEventListener('keydown', onKeydown)

  return () => {
    unsubscribe()
    previous.removeEventListener('click', navigator.prev)
    next.removeEventListener('click', navigator.next)
    action.removeEventListener('click', onAction)
    document.removeEventListener('keydown', onKeydown)
  }
}
