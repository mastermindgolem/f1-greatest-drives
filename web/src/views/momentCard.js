import * as d3 from 'd3'

export function createMomentCard(container, data, navigator) {
  const article = d3.select(container)
    .append('article')
    .attr('class', 'moment-card')
    .attr('aria-live', 'polite')

  const meta = article.append('p')
    .attr('class', 'moment-card-meta')

  const title = article.append('h2')

  const text = article.append('p')
    .attr('class', 'moment-card-text')

  const position = article.append('p')
    .attr('class', 'moment-card-position')

  const phase = article.append('p')
    .attr('class', 'moment-card-phase')

  const unsubscribe = navigator.subscribe(({ index, phase: momentPhase }) => {
    article.classed('is-visible', index !== null)

    if (index === null) return

    const moment = data.moments[index]

    meta.text(`Moment ${index + 1} of ${data.moments.length} - `)
    meta.append('span')
      .attr('class', 'moment-card-lap')
      .text(`Lap ${Math.floor(moment.lap)}`)
    title.text(moment.title)
    text.text(moment.text)
    position.text(`P${moment.positionBefore} → P${moment.positionAfter}`)
    phase.text({
      travelling: 'Moving',
      arrived: 'Paused',
      playing: 'Playing',
      done: 'Finished'
    }[momentPhase] ?? '')
  })

  return unsubscribe
}
