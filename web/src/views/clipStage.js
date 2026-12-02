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

  const link = stage.append('a')
    .attr('class', 'clip-link')
    .attr('target', '_blank')
    .attr('rel', 'noopener')

  const controls = stage.append('div')
    .attr('class', 'clip-controls')

  const replay = controls.append('button')
    .attr('type', 'button')
    .attr('class', 'clip-replay')
    .text('Replay')

  const sound = controls.append('button')
    .attr('type', 'button')
    .attr('class', 'clip-sound')
    .attr('aria-pressed', 'false')
    .text('Sound off')

  const credit = stage.append('p')
    .attr('class', 'clip-credit')

  let player = null
  let playerPromise = null
  let playingIndex = null
  let soundOn = false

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

  replay.on('click', navigator.play)

  sound.on('click', () => {
    soundOn = !soundOn
    sound
      .attr('aria-pressed', soundOn)
      .text(soundOn ? 'Sound on' : 'Sound off')

    if (soundOn) player?.unmute()
    else player?.mute()
  })

  const unsubscribe = navigator.subscribe(({ index, phase }) => {
    const clip = index === null ? null : data.moments[index].clip

    if (!clip || phase === 'free' || phase === 'travelling') {
      stopClip()
      setState('idle')
      stage.style('display', 'none')
      return
    }

    stage.style('display', null)
    link
      .attr('href', `https://www.youtube.com/watch?v=${clip.videoId}&t=${Math.floor(clip.start)}s`)
      .text(`Watch on YouTube at ${formatTime(clip.start)}`)
    credit.text(`${clip.title} · ${clip.channel}`)

    if (phase === 'arrived') {
      stopClip()
      setState('idle')
    } else if (phase === 'playing') {
      if (playingIndex !== index) startClip(index, clip)
    } else if (phase === 'done') {
      stopClip()
      setState('ended')
    }
  })

  return unsubscribe
}
