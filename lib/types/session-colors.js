/** Stable session identities; palettes never depend on a later model switch. */
export const PET_PALETTES = ['ds', 'gpt', 'claude', 'kimi', 'glm'];
export const OUTFITS = [
    'lilac', 'rose', 'chestnut', 'mist', 'honey', 'cherry',
    'jade', 'pearl', 'peach', 'violet', 'cocoa', 'sapphire',
];
export { SECONDARY_SCALE as SECONDARY_PET_SCALE } from '../desktop/pet-layout.js';
/** The model wins over a proxy/provider name, which may serve many families. */
export function modelPalette(model, provider) {
    const match = (value) => {
        if (typeof value !== 'string')
            return undefined;
        const name = value.toLowerCase();
        if (/claude|anthropic/.test(name))
            return 'claude';
        if (/kimi|moonshot/.test(name))
            return 'kimi';
        if (/glm|zhipu|z\.ai/.test(name))
            return 'glm';
        if (/deepseek|(^|[\s/_-])ds([\s/_-]|$)/.test(name))
            return 'ds';
        if (/gpt|openai|codex|^o[134]([-.]|$)/.test(name))
            return 'gpt';
        return undefined;
    };
    return match(model) ?? match(provider);
}
/** Old hosts can still send an angle. Snap it to a vetted look, including
 * the old brown-haired 169° variant, without applying the angle to the art. */
export function sessionOutfit(color) {
    if (!color)
        return undefined;
    if (color.outfit !== undefined)
        return OUTFITS.includes(color.outfit) ? color.outfit : undefined;
    const { hue } = color;
    if (color.palette !== 'ds' || hue === undefined || !Number.isInteger(hue) || hue <= 0 || hue >= 360)
        return undefined;
    if (hue < 75)
        return 'lilac';
    if (hue < 140)
        return 'rose';
    return hue < 235 ? 'chestnut' : 'mist';
}
/** Keep the first model look. Repeated models get a stable, coordinated
 * outfit, using the whole set before repeating one. */
export function chooseSessionColor(preferred, occupied, random = Math.random) {
    const leastUsed = (options, used) => {
        const counts = new Map(options.map(p => [p, 0]));
        for (const key of used)
            if (key)
                counts.set(key, (counts.get(key) ?? 0) + 1);
        const least = Math.min(...counts.values());
        return options.filter(p => counts.get(p) === least);
    };
    const pick = (list) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];
    const choices = leastUsed(PET_PALETTES, occupied.map(c => c.palette));
    const palette = choices.includes(preferred) ? preferred : pick(choices);
    if (!occupied.some(c => c.palette === preferred))
        return { palette };
    return { palette, outfit: pick(leastUsed(OUTFITS, occupied.map(sessionOutfit))) };
}
/** Keep only the base palette and a named outfit, even after an upgrade. */
export function loadSessionColors(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        return {};
    return Object.fromEntries(Object.entries(value).slice(-512).flatMap(([id, raw]) => {
        if (!id || id.length > 200 || !raw || typeof raw !== 'object')
            return [];
        const c = raw;
        if (!PET_PALETTES.includes(c.palette))
            return [];
        if (c.hue !== undefined && (!Number.isInteger(c.hue) || c.hue < 0 || c.hue >= 360))
            return [];
        const outfit = sessionOutfit(c);
        return [[id, outfit ? { palette: c.palette, outfit } : { palette: c.palette }]];
    }));
}
