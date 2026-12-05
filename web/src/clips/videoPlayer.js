const WATCHDOG_MS = 8000
const FADE_SECONDS = 0.4

export function createVideoPlayer(container, { onEvent }) {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  container.append(video)

  let watchdog = null

  const show = () => video.classList.add('is-visible')
  const hide = () => video.classList.remove('is-visible')

  video.addEventListener('playing', () => {
    clearTimeout(watchdog)
    show()
    onEvent({ type: 'play' })
  })

  video.addEventListener('timeupdate', () => {
    if (video.duration - video.currentTime <= FADE_SECONDS) hide()
  })

  video.addEventListener('ended', () => {
    hide()
    onEvent({ type: 'end' })
  })

  video.addEventListener('error', () => {
    clearTimeout(watchdog)
    onEvent({ type: 'error' })
  })

  function play(source) {
    clearTimeout(watchdog)
    hide()
    watchdog = setTimeout(() => onEvent({ type: 'error' }), WATCHDOG_MS)
    video.src = source
    video.play().catch(error => {
      if (error.name === 'NotAllowedError') {
        video.muted = true
        video.play().catch(() => onEvent({ type: 'error' }))
      } else if (error.name !== 'AbortError') {
        onEvent({ type: 'error' })
      }
    })
  }

  function stop() {
    clearTimeout(watchdog)
    hide()
    video.pause()
    video.removeAttribute('src')
    video.load()
  }

  return {
    play,
    stop,
    togglePause: () => { if (video.paused) video.play(); else video.pause() },
    mute: () => { video.muted = true },
    unmute: () => { video.muted = false }
  }
}
