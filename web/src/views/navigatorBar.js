export function createNavigatorBar(container, moments, navigator) {
  const previous = document.createElement('button')
  previous.type = 'button'
  previous.textContent = 'Prev'

  const status = document.createElement('div')
  status.className = 'navigator-status'

  const current = document.createElement('span')
  current.className = 'navigator-current'

  const dots = document.createElement('ol')
  dots.className = 'moment-dots'
  dots.setAttribute('aria-label', 'Moments')

  const dotButtons = moments.map((moment, index) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.title = `Lap ${Math.floor(moment.lap)} - ${moment.title}`
    button.setAttribute('aria-label', `Moment ${index + 1}: ${moment.title}`)
    button.addEventListener('click', () => navigator.goTo(index, true))

    const item = document.createElement('li')
    item.append(button)
    dots.append(item)
    return button
  })

  status.append(current, dots)

  const next = document.createElement('button')
  next.type = 'button'
  next.textContent = 'Next'

  const action = document.createElement('button')
  action.type = 'button'
  action.className = 'primary'

  container.append(status, previous, action, next)

  previous.addEventListener('click', navigator.prev)
  next.addEventListener('click', navigator.next)
  action.addEventListener('click', onAction)

  let lastFinished = null

  function upcomingIndex() {
    return lastFinished === null || lastFinished + 1 >= moments.length ? 0 : lastFinished + 1
  }

  function onAction() {
    const state = navigator.getState()

    if (state.phase === 'free') navigator.goTo(upcomingIndex(), true)
    else if (state.phase === 'arrived') navigator.play()
    else if (state.phase === 'done') navigator.play()
    else navigator.exit()
  }

  function onKeyAction() {
    const state = navigator.getState()

    if (state.phase === 'free') navigator.goTo(upcomingIndex(), true)
    else if (state.phase === 'arrived') navigator.play()
    else if (state.phase === 'done') navigator.exit()
    else if (state.phase === 'playing' && !moments[state.index].hold) navigator.togglePause()
  }

  function update({ phase, index }) {
    if (phase === 'done') lastFinished = index
    current.textContent = index === null
      ? `No moment selected`
      : `Moment ${index + 1} of ${moments.length}`

    previous.disabled = index === null || index === 0
    next.disabled = index !== null
      && index === moments.length - 1
      && phase !== 'done'

    dotButtons.forEach((button, i) => {
      button.classList.toggle('is-current', i === index)
      button.classList.toggle('is-past', index !== null && i < index)
    })

    action.classList.toggle('is-ready', phase === 'arrived')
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
    if ((event.key === 'Enter' || event.key === ' ') && event.target.closest?.('button, a')) return

    const phase = navigator.getState().phase

    if (event.key === 'ArrowRight') {
      event.preventDefault()
      if (phase === 'free' || phase === 'done') navigator.next()
      else navigator.finish()
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      if (phase === 'free' || phase === 'arrived') navigator.prev()
      else navigator.rewind()
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onKeyAction()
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
