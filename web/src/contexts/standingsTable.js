function cellParts(cell) {
  return typeof cell === 'object' && cell !== null ? cell : { text: cell }
}

function fillCell(td, cell, deltaWidth) {
  const { text, delta, color, deltaColor, muted, emphasis } = cellParts(cell)
  td.attr('class', 'num')
    .classed('is-muted', Boolean(muted))
    .classed('is-colored', Boolean(color))
    .style('color', color ?? null)

  td.append('span')
    .attr('class', emphasis === undefined ? null : 'context-gap-value')
    .classed('is-emphasis', Boolean(emphasis))
    .text(text ?? '')

  if (deltaWidth) {
    td.append('span')
      .attr('class', 'context-delta')
      .style('min-width', `${deltaWidth}ch`)
      .style('color', deltaColor ?? null)
      .text(delta ?? '')
  }
}

export function renderStandingsTable(container, { columns, rows, gap }) {
  const table = container.append('table').attr('class', 'context-table')
  const deltaWidths = columns.map((_, i) =>
    Math.max(0, ...rows.map(row => (cellParts(row.cells[i]).delta ?? '').length))
  )

  const headRow = table.append('thead').append('tr')
  headRow.append('th').attr('scope', 'col').text('Driver')
  columns.forEach(label => headRow.append('th').attr('scope', 'col').attr('class', 'num').text(label))

  const body = table.append('tbody')
  rows.forEach(({ driver, cells }) => {
    const tr = body.append('tr').attr('class', 'context-driver')
    const th = tr.append('th').attr('scope', 'row')
    th.append('span').attr('class', 'context-swatch').style('background', driver.color)
    th.append('b').text(driver.code)
    th.append('span').attr('class', 'context-name').text(` ${driver.name}`)
    cells.forEach((cell, i) => fillCell(tr.append('td'), cell, deltaWidths[i]))
  })

  if (!gap) return
  const gapRow = body.append('tr').attr('class', 'context-gap')
  gapRow.append('th').attr('scope', 'row').text('Gap')
  gap.forEach((cell, i) => fillCell(gapRow.append('td'), { emphasis: false, ...cellParts(cell) }, deltaWidths[i]))
}
