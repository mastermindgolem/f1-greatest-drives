export function createDriverChips(container, data, selection) {
  const focus = data.race.focusDriver
  const drivers = data.race.drivers
    .filter(driver => driver.laps > 0)

  const buttons = drivers.map(driver => {
    const button = document.createElement('button')

    button.type = 'button'
    button.textContent = driver.code
    button.style.borderColor = driver.teamColor
    button.style.setProperty('--chip-color', driver.teamColor)
    button.setAttribute('aria-label', `Toggle ${driver.code}`)

    if (driver.code === focus) {
      button.setAttribute('aria-disabled', 'true')
      button.classList.add('driver-chip-disabled')
    }

    button.addEventListener('click', () => {
      selection.toggle(driver.code)
    })

    button.addEventListener('mouseenter', () => {
      selection.setHovered(driver.code)
    })

    button.addEventListener('mouseleave', () => {
      selection.setHovered(null)
    })

    button.addEventListener('focus', () => {
      selection.setHovered(driver.code)
    })

    button.addEventListener('blur', () => {
      selection.setHovered(null)
    })

    container.append(button)

    return { driver, button }
  })

  return selection.subscribe(({ selected, hovered }) => {
    for (const { driver, button } of buttons) {
      button.setAttribute('aria-pressed', String(selected.has(driver.code)))
      button.classList.toggle('driver-chip-hovered', hovered === driver.code)
      button.classList.toggle('driver-chip-dimmed', hovered !== null && driver.code !== hovered)
    }
  })
}
