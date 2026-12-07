export function focusDriver(race) {
  return race.drivers.find(driver => driver.code === race.focusDriver)
}

export function gridToFinish(driver) {
  const start = driver.grid > 0 ? `P${driver.grid}` : 'Pit lane'
  const end = driver.finish ? `P${driver.finish}` : 'DNF'
  return `${start} → ${end}`
}
