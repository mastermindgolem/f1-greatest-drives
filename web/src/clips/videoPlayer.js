const WATCHDOG_MS = 8000

export function createVideoPlayer(container, { onEvent }) {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  container.append(video)

  let watchdog = null

  video.addEventListener('playing', () => {
    clearTimeout(watchdog)
    onEvent({ type: 'play' })
  })

  video.addEventListener('ended', () => onEvent({ type: 'end' }))

  video.addEventListener('error', () => {
    clearTimeout(watchdog)
    onEvent({ type: 'error' })
  })

  function play(source) {
    clearTimeout(watchdog)
    watchdog = setTimeout(() => onEvent({ type: 'error' }), WATCHDOG_MS)
    video.src = source
    video.play().catch(error => {
      if (error.name !== 'AbortError') onEvent({ type: 'error' })
    })
  }

  function stop() {
    clearTimeout(watchdog)
    video.pause()
    video.removeAttribute('src')
    video.load()
  }

  return {
    play,
    stop,
    mute: () => { video.muted = true },
    unmute: () => { video.muted = false }
  }
}
