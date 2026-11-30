import * as d3 from 'd3'

export function createMomentCard(container, data, momentState) {
  const article = d3.select(container)
    .append('article')
    .attr('class', 'moment-card')
    .attr('aria-live', 'polite')
    .style('display', 'none')

  const meta = article.append('p')
    .attr('class', 'moment-card-meta')

  const title = article.append('h2')

  const text = article.append('p')
    .attr('class', 'moment-card-text')

  const position = article.append('p')
    .attr('class', 'moment-card-position')

  const unsubscribe = momentState.subscribe(({ index }) => {
    if (index === null) {
      article.style('display', 'none')
      return
    }

    const moment = data.moments[index]

    article.style('display', null)
    meta.text(`Moment ${index + 1} of ${data.moments.length} · Lap ${moment.lap}`)
    title.text(moment.title)
    text.text(moment.text)
    position.text(`P${moment.positionBefore} → P${moment.positionAfter}`)
  })

  return unsubscribe
}
