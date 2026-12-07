import { renderStandingsTable } from './standingsTable.js'

const VER = { code: 'VER', name: 'Verstappen', color: '#3671C6' }
const NOR = { code: 'NOR', name: 'Norris', color: '#FF8000' }
// Red Bull blue is too dark for text on the panel
const VER_TEXT = '#5b9bff'
const NOR_TEXT = '#ff8000'

export default {
  before: {
    label: 'Round 21 of 24',
    title: "Norris's chance to close in",
    action: 'Start the race',
    render(body) {
      body.append('p')
        .attr('class', 'context-popup-body')
        .text('Verstappen leads the championship by 44 points.\nNorris starts from pole. Verstappen starts 17th after a five-place engine penalty.')

      renderStandingsTable(body, {
        columns: ['Points now', 'Grid', 'If the grid holds'],
        rows: [
          { driver: VER, cells: ['367', 'P17', { text: '367', delta: '+0' }] },
          { driver: NOR, cells: ['323', 'P1', { text: '348', delta: '+25', deltaColor: NOR_TEXT }] }
        ],
        gap: ['44', '', { text: '19', color: NOR_TEXT, emphasis: true }]
      })

      body.append('p')
        .attr('class', 'context-popup-note')
        .text('With 86 points left in the season, a 19-point gap would make it a real title fight.')
    }
  },

  after: {
    label: 'After the flag',
    title: 'From 19 points to 62',
    render(body) {
      body.append('p')
        .attr('class', 'context-popup-body')
        .text('Verstappen wins from 17th and Norris finishes 6th.\nInstead of shrinking to 19, the gap grows to 62.')

      renderStandingsTable(body, {
        columns: ['Before', 'If the grid held', 'Actual'],
        rows: [
          { driver: VER, cells: ['367', { text: '367', muted: true }, { text: '393', delta: 'P1 +26', color: VER_TEXT }] },
          { driver: NOR, cells: ['323', { text: '348', muted: true }, { text: '331', delta: 'P6 +8', color: NOR_TEXT }] }
        ],
        gap: ['44', { text: '19', muted: true }, { text: '62', color: VER_TEXT, emphasis: true }]
      })

      body.append('p')
        .attr('class', 'context-popup-note')
        .text('Verstappen easily clinched the title at the next round in Las Vegas.')
    }
  }
}
