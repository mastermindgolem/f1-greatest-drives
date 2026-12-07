import * as d3 from 'd3'
import { createVideoPlayer } from '../clips/videoPlayer.js'

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60)
  const sec = String(Math.floor(seconds % 60)).padStart(2, '0')

  return `${mins}:${sec}`
}

export function createClipStage(container, data, navigator) {
  const stage = d3.select(container)
    .append('section')
    .attr('class', 'clip-stage')
    .attr('data-state', 'idle')
    .style('display', 'none')

  const frame = stage.append('div')
    .attr('class', 'clip-frame')

  const playButton = frame.append('button')
    .attr('type', 'button')
    .attr('class', 'clip-play')
    .text('▶ Play moment')

  const link = stage.append('a')
    .attr('class', 'clip-link')
    .attr('target', '_blank')
    .attr('rel', 'noopener')

  const controls = stage.append('div')
    .attr('class', 'clip-controls')

  const replay = frame.append('button')
    .attr('type', 'button')
    .attr('class', 'clip-replay')
    .text('Replay')

  const sound = controls.append('button')
    .attr('type', 'button')
    .attr('class', 'clip-sound')
    .attr('aria-pressed', 'true')
    .text('Sound on')

  const credit = controls.append('a')
    .attr('class', 'clip-credit')
    .attr('target', '_blank')
    .attr('rel', 'noopener')

  let player = null
  let playerPromise = null
  let playingIndex = null
  let soundOn = true
  let lastPhase = null

  function setState(value) {
    stage.attr('data-state', value)
  }

  function onEvent({ type }) {
    if (playingIndex === null) return

    if (type === 'play') {
      setState('playing')
    } else if (type === 'end') {
      setState('ended')
      if (data.moments[playingIndex].hold) navigator.clipEnded()
    } else {
      setState('link')
    }
  }

  function ensurePlayer() {
    playerPromise ??= Promise.resolve(createVideoPlayer(frame.node(), { onEvent }))

    return playerPromise
  }

  function stopClip() {
    playingIndex = null
    player?.stop()
  }

  async function startClip(index, clip) {
    playingIndex = index
    setState('loading')

    try {
      player = await ensurePlayer()
      if (playingIndex !== index) return

      if (soundOn) player.unmute()
      else player.mute()
      player.play(`${import.meta.env.BASE_URL}clips/${data.id}/${data.moments[index].id}.mp4`)
    } catch (error) {
      console.error(error)
      if (playingIndex === index) setState('link')
    }
  }

  frame.on('click', event => {
    if (event.target.tagName !== 'VIDEO') return
    document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
  })

  replay.on('click', navigator.play)
  playButton.on('click', navigator.play)

  sound.on('click', () => {
    soundOn = !soundOn
    sound
      .attr('aria-pressed', soundOn)
      .text(soundOn ? 'Sound on' : 'Sound off')

    if (soundOn) player?.unmute()
    else player?.mute()
  })

  function onKeydown(event) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return

    if (event.key.toLowerCase() === 'm') {
      sound.node().click()
    } else if ((event.key === 'Enter' || event.key === ' ') && !event.target.closest?.('button, a')) {
      if (navigator.getState().phase === 'playing') player?.togglePause()
    }
  }

  document.addEventListener('keydown', onKeydown, true)

  const unsubscribe = navigator.subscribe(({ index, phase, cause }) => {
    const clip = index === null ? null : data.moments[index].clip

    if (!clip || phase === 'free' || phase === 'travelling') {
      stopClip()
      setState('idle')
      stage.style('display', 'none')
      lastPhase = phase
      return
    }

    const youtubeUrl = `https://www.youtube.com/watch?v=${clip.videoId}&t=${Math.floor(clip.start)}s`

    stage.style('display', null)
    link
      .attr('href', youtubeUrl)
      .text(`Watch on YouTube at ${formatTime(clip.start)}`)
    credit
      .attr('href', youtubeUrl)
      .attr('title', `Watch on YouTube at ${formatTime(clip.start)}`)
      .text(`${clip.title} - ${clip.channel}`)

    if (phase === 'arrived') {
      stopClip()
      setState('idle')
    } else if (phase === 'playing') {
      if (playingIndex !== index || lastPhase === 'done') startClip(index, clip)
    } else if (phase === 'done') {
      if (cause === 'finish') stopClip()
      setState('ended')
    }
    lastPhase = phase
  })

  return () => {
    unsubscribe()
    document.removeEventListener('keydown', onKeydown, true)
  }
}
