import { PET_PALETTES, sessionOutfit, type SessionColor } from '../session-colors.ts'

/** Start a custom outfit from the same blue master for every whale pose. */
export function paletteAtlas(atlas: string, petId: string, color?: SessionColor, compact = false): string {
  if (!['whale-girl-refined', 'blue-whale-business'].includes(petId) || !color || !PET_PALETTES.includes(color.palette)) return atlas
  const palette = petId === 'whale-girl-refined' && sessionOutfit(color) ? 'ds' : color.palette
  return atlas.slice(0, atlas.lastIndexOf('/') + 1) + (compact && petId === 'whale-girl-refined' ? 'compact/' : 'palettes/') + palette + '.png'
}
