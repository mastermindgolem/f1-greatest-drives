import * as d3 from 'd3'

export function createLapSkipBanner(container, trackMap, navigator) {
  const root = d3.select(container)
    .append('div')
    .attr('class', 'lap-skip')
    .attr('role', 'status')

  const title = root.append('span').attr('class', 'lap-skip-title')
  const subtitle = root.append('span').attr('class', 'lap-skip-subtitle')

  return navigator.subscribe(({ banner }) => {
    root.classed('is-visible', banner !== null)
    d3.select(trackMap.svg).classed('is-skipping', banner !== null)
    if (!banner) return

    title.text(banner.title)
    subtitle.text(banner.subtitle)
  })
}
