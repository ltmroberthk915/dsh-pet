import { expect, it } from 'vitest'
import { paletteAtlas } from './palette.ts'

it('selects packaged business palettes and keeps unrelated atlases intact', () => {
  expect(paletteAtlas('/pet/blue-whale-business/spritesheet.webp','blue-whale-business',{ palette:'claude' })).toBe('/pet/blue-whale-business/palettes/claude.png')
  expect(paletteAtlas('/pet/custom/spritesheet.webp','custom',{ palette:'claude' })).toBe('/pet/custom/spritesheet.webp')
})

// The frames2d palette rewriting existed only for MIKU's prebuilt hue-shifted
// siblings, and those left the package when the archive had to shrink to fit
// npm's upload limit. A frames2d pet now renders its own frames unchanged; the
// atlas helper above still covers the two sprite2d companions that do ship
// palette PNGs.
it('leaves frames2d pets on their own frames regardless of session colour', () => {
  for (const pet of ['gemini', 'claude', 'whale-fish', 'chatgpt']) {
    expect(paletteAtlas('/pet/' + pet + '/frames/idle/1.webp', pet, { palette: 'gpt' }))
      .toBe('/pet/' + pet + '/frames/idle/1.webp')
  }
})

it('uses the packed sheet only for a registered refined whale with the correct layout', () => {
  const base='/pet/whale-girl-refined/spritesheet.webp'
  expect(paletteAtlas(base,'whale-girl-refined',{ palette: 'kimi' },true)).toBe('/pet/whale-girl-refined/compact/kimi.png')
  expect(paletteAtlas(base,'whale-girl-refined',{ palette: 'kimi' })).toBe('/pet/whale-girl-refined/palettes/kimi.png')
  expect(paletteAtlas(base,'whale-girl-refined',undefined,true)).toBe(base)
})
