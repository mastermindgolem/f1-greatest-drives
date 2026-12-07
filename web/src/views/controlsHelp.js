import * as d3 from 'd3'

const SEEN_KEY = 'greatest-drives:controls-seen'

const KEY_ROWS = [
  { keys: ['Enter', 'Space'], text: 'Play/pause a moment or go to the next moment' },
  { keys: ['→'], text: 'Next moment, or skip to the end of the current one' },
  { keys: ['←'], text: 'Previous moment, or back to the start of the current one' },
  { keys: ['M'], text: 'Mute or unmute the clip' }
]

const CLICK_ROWS = [
  { target: 'Moment dots and markers', text: 'Go to that moment' },
  { target: 'Driver chips', text: 'Show or hide drivers on the Position by Lap chart' },
  { target: 'Video', text: 'Play or pause the clip' }
]

export function createControlsHelp(trigger) {
  const dialog = d3.select('body')
    .append('dialog')
    .attr('class', 'controls-help')
    .attr('aria-labelledby', 'controls-help-title')

  const content = dialog.append('div').attr('class', 'controls-help-content')

  const header = content.append('div').attr('class', 'controls-help-header')
  header.append('h2')
    .attr('id', 'controls-help-title')
    .text('Controls')
  header.append('button')
    .attr('type', 'button')
    .attr('class', 'controls-help-close')
    .attr('aria-label', 'Close')
    .text('×')
    .on('click', () => dialog.node().close())

  content.append('h3').text('Keyboard')
  const keyRows = content.append('dl')
    .attr('class', 'controls-help-list')
    .selectAll('div')
    .data(KEY_ROWS)
    .join('div')
  keyRows.append('dt')
    .selectAll('kbd')
    .data(row => row.keys)
    .join('kbd')
    .text(key => key)
  keyRows.append('dd').text(row => row.text)

  content.append('h3').text('Mouse')
  const clickRows = content.append('dl')
    .attr('class', 'controls-help-list')
    .selectAll('div')
    .data(CLICK_ROWS)
    .join('div')
  clickRows.append('dt').text(row => row.target)
  clickRows.append('dd').text(row => row.text)

  content.append('button')
    .attr('type', 'button')
    .attr('class', 'controls-help-done')
    .attr('autofocus', '')
    .text('Got it')
    .on('click', () => dialog.node().close())

  dialog
    .on('click', event => {
      if (event.target === dialog.node()) dialog.node().close()
    })
    .on('close', () => {
      localStorage.setItem(SEEN_KEY, '1')
      // a focused button swallows Enter, which should start travelling
      trigger.blur()
    })

  // keeps the dashboard's key handlers from firing behind the dialog; Esc still closes it
  window.addEventListener('keydown', event => {
    if (dialog.node().open) event.stopPropagation()
  }, true)

  trigger.addEventListener('click', () => dialog.node().showModal())

  if (!localStorage.getItem(SEEN_KEY)) dialog.node().showModal()
}
