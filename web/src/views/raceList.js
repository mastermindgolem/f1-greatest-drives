import * as d3 from 'd3'
import { focusDriver, gridToFinish } from '../data/raceSummary.js'

export function createRaceList(container, races, { onOpen, onHover }) {
  const root = d3.select(container)

  root.append('h2').text('Featured races')

  const cards = root.append('ol')
    .attr('class', 'race-list')
    .selectAll('li')
    .data(races, entry => entry.id)
    .join('li')
    .attr('class', 'race-card')
    .on('pointerenter', (_event, entry) => onHover(entry.id))
    .on('pointerleave', () => onHover(null))

  cards.append('p')
    .attr('class', 'race-card-meta')
    .text(entry => `${entry.race.year} ${entry.race.event} · ${entry.race.circuit}`)

  cards.append('h3').text(entry => entry.race.title)

  cards.append('p')
    .attr('class', 'race-card-result')
    .text(entry => {
      const driver = focusDriver(entry.race)
      return `${driver.name} · ${gridToFinish(driver)}`
    })

  cards.append('p')
    .attr('class', 'race-card-summary')
    .text(entry => entry.summary)

  cards.append('button')
    .attr('type', 'button')
    .attr('class', 'race-card-open')
    .text('Watch the drive →')
    .on('click', (_event, entry) => onOpen(entry.id))
    .on('focus', (_event, entry) => onHover(entry.id))
    .on('blur', () => onHover(null))

  return {
    highlight(id) {
      cards.classed('is-active', entry => entry.id === id)
    }
  }
}
