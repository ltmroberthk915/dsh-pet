import { memo } from 'react'
import { sisters } from '../original-actions.ts'
import { OUTFITS, sessionOutfit, type Outfit, type SessionColor } from '../session-colors.ts'

import { outfitStops } from './outfit-colors.ts'

const frameLooks = [undefined, ...OUTFITS]

export function petOutfit(id: string, color?: SessionColor, sessionId?: string) {
  if (id === 'whale-girl-refined') return sessionOutfit(color)
  if (id !== 'whale-fish' && !sisters.has(id)) return undefined
  if (!sessionId || !color || color.outfit !== undefined || color.hue !== undefined) return sessionOutfit(color)

  // Frame characters have no base palette sheets. Older records may have
  // only a base color, so pick once from the conversation ID on both surfaces.
  let seed = 0
  for (let i = 0; i < sessionId.length; i++) seed = (Math.imul(31, seed) + sessionId.charCodeAt(i)) >>> 0
  return frameLooks[seed % frameLooks.length]
}

// Three soft selections in unpremultiplied sRGB: blue over red, green
// over red, and dark cloth. Warm, light skin, blush and whites score zero.
// Copper hair has a much wider red/blue gap than blush. Keep pale
// gold and pink highlights that overlap the skin tones in other drawings.
function selection(id: string) {
  const accent = id.startsWith('claude') ? '12 0 -12 0 -4.45' : '-10 10 0 0 -0.25'
  return `-10 0 10 0 -0.25
          ${accent}
          0 -5 0 0 2.85
          0 0 0 0 1`
}

function DyeRamp({ stops, result }: { stops: readonly number[]; result: string }) {
  const table = (shift: number) => stops.map(rgb => ((rgb >> shift) & 255) / 255).join(' ')
  return <feComponentTransfer in="tone" result={result}>
    <feFuncR type="table" tableValues={table(16)} />
    <feFuncG type="table" tableValues={table(8)} />
    <feFuncB type="table" tableValues={table(0)} />
  </feComponentTransfer>
}

/** Sheets, video clips and clients without bitmap transfer use the same
 * dye stops without reading back video pixels or duplicating whole atlases. */
export const OutfitFilter = memo(function OutfitFilter({ id, petId, outfit }: {
  id: string; petId: string; outfit: Outfit
}) {
  const { hair, fabric } = outfitStops(outfit)
  const keepEyes = petId === 'glm' && outfit === 'jade'
  return <svg aria-hidden="true" width="0" height="0" style={{ position: 'absolute', pointerEvents: 'none' }}>
    <defs>
      <filter id={id} x="0" y="0" width="100%" height="100%" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
        <feColorMatrix in="SourceGraphic" values={selection(petId)} />
        <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 1 1 0 0" result="mask" />
        {keepEyes && <>
          {/* Clips have no decoded-frame cache. Look for blue pigment just
              above warm cheeks without reading the video back into JS. */}
          <feColorMatrix in="SourceGraphic" values="-16 0 0 0 12.5  -32 32 0 0 1  0 0 -16 0 8  0 0 0 0 1" />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1 -1 -1 0 1" />
          <feMorphology operator="dilate" radius=".01 .025" />
          <feOffset dy="-.043" result="aboveCheeks" />
          <feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -64 0 64 0 -1" />
          <feComposite in2="aboveCheeks" operator="in" result="irises" />
          <feComposite in="mask" in2="irises" operator="out" result="withoutEyes" />
        </>}
        <feColorMatrix in="SourceGraphic" values=".25 .60 .15 0 0  .25 .60 .15 0 0  .25 .60 .15 0 0  0 0 0 1 0" result="tone" />
        <DyeRamp stops={hair} result="hair" />
        <DyeRamp stops={fabric} result="fabric" />
        <feFlood x=".33" y=".55" width=".34" height=".45" floodColor="white" />
        <feGaussianBlur stdDeviation=".025 .018" result="collar" />
        <feComposite in="fabric" in2="collar" operator="in" />
        <feComposite in2="hair" operator="over" />
        <feComposite in2={keepEyes ? 'withoutEyes' : 'mask'} operator="in" />
        <feComposite in2="SourceGraphic" operator="atop" />
      </filter>
    </defs>
  </svg>
})
