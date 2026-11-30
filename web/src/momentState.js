export function createMomentState(moments) {
  let state = {
    index: null
  }
  
  const listeners = new Set()

  function notify() {
    const snapshot = { ...state }

    for (const listener of listeners) {
      listener(snapshot)
    }
  }

  function select(index) {
    if (index !== null) {
      if (!Number.isInteger(index) || index < 0 || index >= moments.length) {
        throw new RangeError(`Invalid moment index: ${index}`)
      }
    }

    state = { index }
    notify()
  }

  function subscribe(listener) {
    listeners.add(listener)
    listener({ ...state })

    return () => listeners.delete(listener)
  }

  return {
    select,
    subscribe,
    getState: () => ({ ...state })
  }
}
