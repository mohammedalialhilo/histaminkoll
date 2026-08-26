import { useRef } from 'react'
import type { PointerEvent } from 'react'
import type { NormalizedCropRectangle } from '../../features/ocr'

interface ImageCropSelectorProps {
  imageUrl: string
  crop: NormalizedCropRectangle
  adjustable: boolean
  onChange: (crop: NormalizedCropRectangle) => void
}

const MIN_WIDTH = 0.12
const MIN_HEIGHT = 0.08

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value))
}

export function ImageCropSelector({
  imageUrl,
  crop,
  adjustable,
  onChange,
}: ImageCropSelectorProps) {
  const frameRef = useRef<HTMLDivElement>(null)

  function update(partial: Partial<NormalizedCropRectangle>) {
    const next = { ...crop, ...partial }
    next.width = clamp(next.width, MIN_WIDTH, 1)
    next.height = clamp(next.height, MIN_HEIGHT, 1)
    next.x = clamp(next.x, 0, 1 - next.width)
    next.y = clamp(next.y, 0, 1 - next.height)
    onChange(next)
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!adjustable || !frameRef.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const bounds = frameRef.current.getBoundingClientRect()
    const startX = event.clientX
    const startY = event.clientY
    const startingCrop = crop

    function move(pointerEvent: globalThis.PointerEvent) {
      update({
        x: startingCrop.x + (pointerEvent.clientX - startX) / Math.max(1, bounds.width),
        y: startingCrop.y + (pointerEvent.clientY - startY) / Math.max(1, bounds.height),
      })
    }

    function stop() {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }

  const selectionStyle = {
    left: `${crop.x * 100}%`,
    top: `${crop.y * 100}%`,
    width: `${crop.width * 100}%`,
    height: `${crop.height * 100}%`,
  }

  return (
    <div className="crop-selector">
      <div className="crop-selector__frame" ref={frameRef}>
        <img src={imageUrl} alt="Bild med markerat område för ingredienslistan" />
        <div
          className={`crop-selector__selection${adjustable ? ' crop-selector__selection--adjustable' : ''}`}
          style={selectionStyle}
          onPointerDown={handlePointerDown}
          aria-hidden="true"
        />
      </div>

      {adjustable && (
        <fieldset className="crop-controls">
          <legend>Finjustera markeringen</legend>
          <label>
            Vänsterkant
            <input
              type="range"
              min="0"
              max={Math.round((1 - crop.width) * 100)}
              value={Math.round(crop.x * 100)}
              onChange={(event) => update({ x: Number(event.target.value) / 100 })}
            />
          </label>
          <label>
            Överkant
            <input
              type="range"
              min="0"
              max={Math.round((1 - crop.height) * 100)}
              value={Math.round(crop.y * 100)}
              onChange={(event) => update({ y: Number(event.target.value) / 100 })}
            />
          </label>
          <label>
            Bredd
            <input
              type="range"
              min={Math.round(MIN_WIDTH * 100)}
              max={Math.round((1 - crop.x) * 100)}
              value={Math.round(crop.width * 100)}
              onChange={(event) => update({ width: Number(event.target.value) / 100 })}
            />
          </label>
          <label>
            Höjd
            <input
              type="range"
              min={Math.round(MIN_HEIGHT * 100)}
              max={Math.round((1 - crop.y) * 100)}
              value={Math.round(crop.height * 100)}
              onChange={(event) => update({ height: Number(event.target.value) / 100 })}
            />
          </label>
        </fieldset>
      )}
    </div>
  )
}
