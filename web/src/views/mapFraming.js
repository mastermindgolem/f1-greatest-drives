import { momentFrameBox } from "../data/momentFrame.js"
import { sameGroup } from '../data/momentGroups.js'

const ZOOM_IN_DELAY_MS = 350

export function createMapFraming(trackMap, data, navigator, cover) {
  const boxes = data.moments.map(m => momentFrameBox(trackMap, data, m))

  let framedIndex = null
  let framedView = 'free'

  const unsubscribe = navigator.subscribe(({ index, phase }) => {
    const keepFrame = phase === 'travelling'
      && framedIndex !== null
      && sameGroup(data.moments, framedIndex, index)

    const shouldZoom = index !== null && (
      keepFrame || phase === 'arrived' || phase === 'playing' || phase === 'done'
    )

    const nextIndex = shouldZoom ? index : null
    const nextView = nextIndex ?? (index === null ? 'free' : 'travel')

    if (nextView === framedView) return

    const zoomingIn = framedIndex === null && nextIndex !== null
    framedIndex = nextIndex
    framedView = nextView

    if (nextView === 'free') {
      trackMap.reset()
    } else if (nextView === 'travel') {
      trackMap.zoomTo(trackMap.fullView, 0, cover)
    } else {
      trackMap.zoomTo(boxes[nextIndex], zoomingIn ? ZOOM_IN_DELAY_MS : 0, cover)
    }
  })

  return unsubscribe
}
