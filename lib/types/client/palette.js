import { PET_PALETTES } from "../session-colors.js";
/** Only packaged siblings of the refined atlas can be chosen by state data. */
export function paletteAtlas(atlas, petId, color) {
    if (!['whale-girl-refined', 'blue-whale-business'].includes(petId) || !color || !PET_PALETTES.includes(color.palette))
        return atlas;
    return atlas.slice(0, atlas.lastIndexOf('/') + 1) + 'palettes/' + color.palette + '.png';
}
export function paletteFilter(color) {
    return color?.palette === 'ds' && Number.isInteger(color.hue) && color.hue >= 0 && color.hue < 360
        ? `hue-rotate(${color.hue}deg)` : undefined;
}
