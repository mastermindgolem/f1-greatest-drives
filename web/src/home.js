import { loadRaceIndex } from './data/loadRace.js'
import { createRaceMap } from './views/raceMap.js'
import { createRaceList } from './views/raceList.js'

export async function showHome(app) {
  document.title = 'Greatest Drives'

  const home = app.append('main').attr('class', 'home')
  const header = home.append('header').attr('class', 'home-header')

  header.append('h1').text('Greatest Drives')
  header.append('p')
    .attr('class', 'home-intro')
    .text('Replays of some of the greatest drives in modern Formula 1. Follow every car lap by lap and jump to the best moments of the race. Pick a race to watch.')
  header.append('p')
    .attr('class', 'home-credit')
    .text('Timing data from FastF1 and clips from YouTube broadcasts')

  const body = home.append('div').attr('class', 'home-body')
  const races = await loadRaceIndex()

  const open = id => {
    location.search = `?race=${encodeURIComponent(id)}`
  }
  const hover = id => {
    map.highlight(id)
    list.highlight(id)
  }

  const map = createRaceMap(body.append('section').attr('class', 'home-map').node(), races, { onOpen: open, onHover: hover })
  const list = createRaceList(body.append('aside').attr('class', 'home-races').node(), races, { onOpen: open, onHover: hover })
}
