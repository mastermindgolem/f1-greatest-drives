import { momentFrameBox } from "../data/momentFrame.js"

export function createMapFraming(trackMap, data, navigator) {
  const boxes = data.moments.map(m => momentFrameBox(trackMap, data, m))

  let framedIndex = null

  const unsubscribe = navigator.subscribe(({ index, phase }) => {
    const shouldZoom = index !== null && (
      phase === 'arrived' || phase === 'playing' || phase === 'done'
    )

    const nextIndex = shouldZoom ? index : null

    if (nextIndex === framedIndex) return

    framedIndex = nextIndex

    if (nextIndex === null) {
      trackMap.reset()
    } else {
      trackMap.zoomTo(boxes[nextIndex])
    }
  })

  return unsubscribe
}
