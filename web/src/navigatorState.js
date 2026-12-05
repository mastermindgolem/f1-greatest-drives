export const PHASES = new Set([
  'free',
  'travelling',
  'arrived',
  'playing',
  'done'
])

export function createFreeState() {
  return {
    phase: 'free',
    index: null,
    resume: null
  }
}

export function step(state, event, { momentCount }) {
  if (!PHASES.has(state.phase)) return state

  if (event.type === 'goTo') {
    if (!validIndex(event.index, momentCount)) return state
    if (state.phase === 'free') return travelling(event.index, event.resume)
    return travelling(event.index, state.resume)
  }

  if (event.type === 'next' || event.type === 'prev') {
    const direction = event.type === 'next' ? 1 : -1

    if (state.phase === 'free') {
      const index = direction === 1 ? 0 : momentCount - 1
      return validIndex(index, momentCount)
        ? travelling(index, event.resume)
        : state
    }

    const index = state.index + direction
    if (state.phase === 'done' && index >= momentCount) return createFreeState()
    if (!validIndex(index, momentCount)) return state

    return travelling(index, state.resume)
  }

  if (event.type === 'play') {
    if (state.phase === 'arrived' || state.phase === 'done') {
      return {
        phase: 'playing',
        index: state.index,
        resume: state.resume
      }
    }
    return state
  }

  if (event.type === 'rewind' && state.phase !== 'free' && state.phase !== 'arrived') {
    return {
      phase: 'arrived',
      index: state.index,
      resume: state.resume
    }
  }

  if (event.type === 'finish' && state.phase !== 'free' && state.phase !== 'done') {
    return {
      phase: 'done',
      index: state.index,
      resume: state.resume
    }
  }

  if (event.type === 'reached' && state.phase === 'travelling') {
    return {
      phase: 'arrived',
      index: state.index,
      resume: state.resume
    }
  }

  if (event.type === 'reached' && state.phase === 'playing') {
    return {
      phase: 'done',
      index: state.index,
      resume: state.resume
    }
  }

  if (event.type === 'clipEnded' && state.phase === 'playing') {
    return {
      phase: 'done',
      index: state.index,
      resume: state.resume
    }
  }

  if (event.type === 'exit' || event.type === 'userInput') {
    if (state.phase === 'free') return state
    return createFreeState()
  }

  return state
}

function validIndex(index, momentCount) {
  return Number.isInteger(index) && index >= 0 && index < momentCount
}

function travelling(index, resume) {
  return {
    phase: 'travelling',
    index,
    resume: resume ? { ...resume } : null
  }
}
