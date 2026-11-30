export function createSelection(focusCode) {
  let state = {
    selected: new Set([focusCode]),
    hovered: null,
  }

  const listeners = new Set()

  function notify() {
    const snapshot = {
      selected: new Set(state.selected),
      hovered: state.hovered,
    }

    for (const listener of listeners) {
      listener(snapshot)
    }
  }
  
  function toggle(code) {
    if (code === focusCode) return
    
    if (state.selected.has(code)) {
      state.selected.delete(code)
    } else {
      state.selected.add(code)
    }
    notify()
  }

  function setHovered(code) {
    state.hovered = code
    notify()
  }
  
  function subscribe(listener) {
    listeners.add(listener)

    listener({
      selected: new Set(state.selected),
      hovered: state.hovered,
    })

    return () => listeners.delete(listener)
  }
  
  return {
    toggle,
    setHovered,
    subscribe,

    getState: () => ({
      selected: new Set(state.selected),
      hovered: state.hovered,
    }),
  }
}
