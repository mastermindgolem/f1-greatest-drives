import * as d3 from 'd3'
import { contextFor } from '../contexts/index.js'

const AFTER_DELAY_MS = 600

export function createContextPopup(data, navigator) {
  const context = contextFor(data.id)
  if (!context) return () => {}

  const lastIndex = data.moments.length - 1
  let kind = null
  let afterTimer = null
  let wasAtEnd = false

  const dialog = d3.select('body')
    .append('dialog')
    .attr('class', 'context-popup')
    .attr('aria-labelledby', 'context-popup-title')

  function render() {
    const popup = context[kind]
    dialog.selectChildren().remove()

    const content = dialog.append('div').attr('class', 'context-popup-content')
    const header = content.append('div').attr('class', 'context-popup-header')
    header.append('p').attr('class', 'context-popup-label').text(`Context - ${popup.label}`)
    header.append('h2').attr('id', 'context-popup-title').text(popup.title)

    popup.render(content, data)

    content.append('button')
      .attr('type', 'button')
      .attr('class', 'context-popup-action')
      .attr('autofocus', '')
      .text(popup.action ?? 'Close')
      .on('click', () => close(kind === 'before'))
  }

  function open(nextKind) {
    if (!context[nextKind]) return
    clearTimeout(afterTimer)
    kind = nextKind
    render()
    if (!dialog.node().open) dialog.node().showModal()
  }

  function close(startRace) {
    dialog.node().close()
    if (startRace) navigator.goTo(0, true)
  }

  function onKeydown(event) {
    if (dialog.node().open) {
      event.stopPropagation()
      const onButton = event.target.closest?.('button')
      if ((event.key === 'Enter' || event.key === ' ') && !onButton && !event.repeat) {
        event.preventDefault()
        close(kind === 'before')
      }
      return
    }

    if (event.key !== 'ArrowLeft' || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return
    const { phase, index } = navigator.getState()
    if (context.before && index === 0 && phase === 'arrived') {
      event.stopPropagation()
      event.preventDefault()
      open('before')
    }
  }

  window.addEventListener('keydown', onKeydown, true)

  dialog.on('click', event => {
    if (event.target === dialog.node()) dialog.node().close()
  })

  const unsubscribe = navigator.subscribe(({ phase, index }) => {
    const atEnd = phase === 'done' && index === lastIndex
    if (atEnd && !wasAtEnd) afterTimer = setTimeout(() => open('after'), AFTER_DELAY_MS)
    if (!atEnd) clearTimeout(afterTimer)
    wasAtEnd = atEnd
  })

  const openDialog = document.querySelector('dialog[open]')
  if (openDialog) openDialog.addEventListener('close', () => open('before'), { once: true })
  else open('before')

  return () => {
    clearTimeout(afterTimer)
    unsubscribe()
    window.removeEventListener('keydown', onKeydown, true)
    dialog.remove()
  }
}
