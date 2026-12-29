import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { memo } from 'react';
import { sisters } from "../original-actions.js";
import { OUTFITS, sessionOutfit } from "../session-colors.js";
import { outfitStops } from "./outfit-colors.js";
const frameLooks = [undefined, ...OUTFITS];
export function petOutfit(id, color, sessionId) {
    if (id === 'whale-girl-refined')
        return sessionOutfit(color);
    if (id !== 'whale-fish' && !sisters.has(id))
        return undefined;
    if (!sessionId || !color || color.outfit !== undefined || color.hue !== undefined)
        return sessionOutfit(color);
    // Frame characters have no base palette sheets. Older records may have
    // only a base color, so pick once from the conversation ID on both surfaces.
    let seed = 0;
    for (let i = 0; i < sessionId.length; i++)
        seed = (Math.imul(31, seed) + sessionId.charCodeAt(i)) >>> 0;
    return frameLooks[seed % frameLooks.length];
}
// Three soft selections in unpremultiplied sRGB: blue over red, green
// over red, and dark cloth. Warm, light skin, blush and whites score zero.
// Copper hair has a much wider red/blue gap than blush. Keep pale
// gold and pink highlights that overlap the skin tones in other drawings.
function selection(id) {
    const accent = id.startsWith('claude') ? '12 0 -12 0 -4.45' : '-10 10 0 0 -0.25';
    return `-10 0 10 0 -0.25
          ${accent}
          0 -5 0 0 2.85
          0 0 0 0 1`;
}
function DyeRamp({ stops, result }) {
    const table = (shift) => stops.map(rgb => ((rgb >> shift) & 255) / 255).join(' ');
    return _jsxs("feComponentTransfer", { in: "tone", result: result, children: [_jsx("feFuncR", { type: "table", tableValues: table(16) }), _jsx("feFuncG", { type: "table", tableValues: table(8) }), _jsx("feFuncB", { type: "table", tableValues: table(0) })] });
}
/** Sheets, video clips and clients without bitmap transfer use the same
 * dye stops without reading back video pixels or duplicating whole atlases. */
export const OutfitFilter = memo(function OutfitFilter({ id, petId, outfit }) {
    const { hair, fabric } = outfitStops(outfit);
    const keepEyes = petId === 'glm' && outfit === 'jade';
    return _jsx("svg", { "aria-hidden": "true", width: "0", height: "0", style: { position: 'absolute', pointerEvents: 'none' }, children: _jsx("defs", { children: _jsxs("filter", { id: id, x: "0", y: "0", width: "100%", height: "100%", primitiveUnits: "objectBoundingBox", colorInterpolationFilters: "sRGB", children: [_jsx("feColorMatrix", { in: "SourceGraphic", values: selection(petId) }), _jsx("feColorMatrix", { values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 1 1 0 0", result: "mask" }), keepEyes && _jsxs(_Fragment, { children: [_jsx("feColorMatrix", { in: "SourceGraphic", values: "-16 0 0 0 12.5  -32 32 0 0 1  0 0 -16 0 8  0 0 0 0 1" }), _jsx("feColorMatrix", { values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1 -1 -1 0 1" }), _jsx("feMorphology", { operator: "dilate", radius: ".01 .025" }), _jsx("feOffset", { dy: "-.043", result: "aboveCheeks" }), _jsx("feColorMatrix", { in: "SourceGraphic", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -64 0 64 0 -1" }), _jsx("feComposite", { in2: "aboveCheeks", operator: "in", result: "irises" }), _jsx("feComposite", { in: "mask", in2: "irises", operator: "out", result: "withoutEyes" })] }), _jsx("feColorMatrix", { in: "SourceGraphic", values: ".25 .60 .15 0 0  .25 .60 .15 0 0  .25 .60 .15 0 0  0 0 0 1 0", result: "tone" }), _jsx(DyeRamp, { stops: hair, result: "hair" }), _jsx(DyeRamp, { stops: fabric, result: "fabric" }), _jsx("feFlood", { x: ".33", y: ".55", width: ".34", height: ".45", floodColor: "white" }), _jsx("feGaussianBlur", { stdDeviation: ".025 .018", result: "collar" }), _jsx("feComposite", { in: "fabric", in2: "collar", operator: "in" }), _jsx("feComposite", { in2: "hair", operator: "over" }), _jsx("feComposite", { in2: keepEyes ? 'withoutEyes' : 'mask', operator: "in" }), _jsx("feComposite", { in2: "SourceGraphic", operator: "atop" })] }) }) });
});
