// The bright color belongs to the hair and small accessories. Keep the
// café uniform much closer to its ink shadows and white lace, even when
// the source art has bright fabric. The last four ramps are cloth only.
const hairColors = {
    lilac: [0x0b0719, 0x291b44, 0x613d9b, 0xa67ce3, 0xc49dff, 0xdecaff, 0xebdfff, 0xf7efff, 0xffffff],
    blossom: [0x180d18, 0x4b2434, 0xa25670, 0xe995aa, 0xf6b4c0, 0xffcbd3, 0xffdfe4, 0xffeff1, 0xffffff],
    tea: [0x10090e, 0x341b20, 0x66312b, 0x96563e, 0xbe7952, 0xe5a371, 0xfcc798, 0xffe4c9, 0xfffffc],
    sky: [0x080d20, 0x1a3056, 0x365fa6, 0x70a2d6, 0x8ebae3, 0xc2e4ff, 0xd9efff, 0xecf8ff, 0xffffff],
    flax: [0x180e11, 0x493025, 0x906039, 0xe4b878, 0xfcdca0, 0xffebb7, 0xffefc6, 0xfff7e2, 0xffffff],
    raven: [0x050610, 0x101020, 0x212137, 0x373953, 0x595d81, 0x888cb3, 0xb7c1df, 0xe1eafa, 0xffffff],
    jade: [0x080e1b, 0x112d3e, 0x185669, 0x2d9e98, 0x53d0bb, 0x97e0cd, 0xc2f5e1, 0xe5fdf1, 0xffffff],
    silver: [0x090919, 0x292740, 0x666688, 0xb1bcdb, 0xd6def3, 0xeaf1ff, 0xf4f8ff, 0xfffcff, 0xffffff],
    apricot: [0x180d16, 0x4e2224, 0x985044, 0xe89476, 0xf6b28b, 0xffd6a2, 0xffdfba, 0xffefda, 0xffffff],
    plum: [0x0b0616, 0x231333, 0x3b235b, 0x623b87, 0x9364be, 0xc596e2, 0xe7bce5, 0xf9e2fa, 0xffffff],
    cacao: [0x0b060b, 0x1e1119, 0x392129, 0x60383a, 0x8c5950, 0xb9806b, 0xe3af8f, 0xffdfc3, 0xffffff],
    indigo: [0x05091c, 0x121c40, 0x243773, 0x405fa5, 0x6589cf, 0x8db3ef, 0xb8d8ff, 0xe1f1ff, 0xffffff],
};
const fabrics = {
    charcoal: [0x07060e, 0x17151e, 0x27252f, 0x3c3946, 0x5c596a, 0x898596, 0xbab6c6, 0xe2dfeb, 0xffffff],
    coffee: [0x0e080d, 0x201318, 0x382224, 0x563736, 0x77504a, 0xa27768, 0xcfa897, 0xf0dbce, 0xffffff],
    navy: [0x060719, 0x101426, 0x20243c, 0x333d5e, 0x505f84, 0x778bb1, 0xaebedc, 0xdfe8f7, 0xffffff],
    mulberry: [0x0d0714, 0x1b1223, 0x302036, 0x513452, 0x744e70, 0x936f93, 0xc6a7bd, 0xecd9e7, 0xffffff],
};
const dyes = { ...hairColors, ...fabrics };
// Persisted IDs stay stable. The former cherry-red look now uses raven hair.
const pairs = {
    lilac: ['lilac', 'mulberry'], rose: ['blossom', 'charcoal'], chestnut: ['tea', 'coffee'],
    mist: ['sky', 'charcoal'], honey: ['flax', 'charcoal'], cherry: ['raven', 'mulberry'],
    jade: ['jade', 'navy'], pearl: ['silver', 'navy'], peach: ['apricot', 'coffee'],
    violet: ['plum', 'charcoal'], cocoa: ['cacao', 'mulberry'], sapphire: ['indigo', 'navy'],
};
// Each dye is compiled lazily once and shared across all outfits that use it.
const tables = new Map();
function lookup(dye) {
    const cached = tables.get(dye);
    if (cached)
        return cached;
    const stops = dyes[dye];
    const rgb = new Uint8ClampedArray(256 * 3);
    for (let i = 0; i < 256; i++) {
        const t = i * (stops.length - 1) / 255;
        const low = Math.floor(t), f = t - low;
        const a = stops[low], b = stops[low + 1] ?? a;
        for (let channel = 0; channel < 3; channel++) {
            const shift = 16 - channel * 8;
            rgb[3 * i + channel] = ((a >> shift) & 255) * (1 - f) + ((b >> shift) & 255) * f;
        }
    }
    tables.set(dye, rgb);
    return rgb;
}
export function outfitStops(outfit) {
    const [hair, fabric] = pairs[outfit];
    return { hair: dyes[hair], fabric: dyes[fabric] };
}
const unit = (n) => Math.min(1, Math.max(0, n));
// Frames include room for movement. Follow the silhouette using three
// short alpha scans, with no extra mask allocation or full image pass.
function bodyCenter(pixels, width, height) {
    let sum = 0, count = 0;
    for (let row = 5; row <= 7; row++) {
        const start = Math.floor(row * height / 10) * width * 4 + 3;
        let left = 0, right = width - 1;
        while (left <= right && pixels[start + left * 4] < 160)
            left++;
        if (left > right)
            continue;
        while (left < right && pixels[start + right * 4] < 160)
            right--;
        sum += (left + right + 1) / 2;
        count++;
    }
    return count ? sum / count : width / 2;
}
// GLM's steel-blue irises and the streaks in her hair share a pigment.
// Track the cheeks instead of fixing the eyes to the idle pose. Only the
// jade outfit needs this scan, and only when a frame enters the cache.
function glmEyes(pixels, width, height) {
    let best = height * .06;
    let center = 0, row = 0;
    const left = Math.floor(width * .2), right = width - left;
    for (let y = Math.floor(height * .32); y < height * .68; y++) {
        let count = 0, sum = 0;
        for (let x = left, i = (y * width + left) * 4; x < right; x++, i += 4) {
            const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
            if (pixels[i + 3] > 240 && r > 200 && g > 156 && r - g >= 7 && r - b >= 5 && r - b < 76) {
                count++;
                sum += x;
            }
        }
        if (count > best) {
            best = count;
            center = sum / count;
            row = y;
        }
    }
    if (!row)
        return undefined;
    // A closed eye can have a dark lock crossing it. Require the brighter
    // slate-blue iris pixels before excluding any of the nearby shades.
    const x0 = Math.max(0, Math.ceil(center - height * .11));
    const x1 = Math.min(width - 1, Math.floor(center + height * .11));
    let top = height, bottom = 0, hits = 0;
    for (let y = Math.ceil(row - height * .10); y <= row + height * .01; y++) {
        for (let x = x0, i = (y * width + x0) * 4; x <= x1; x++, i += 4) {
            const g = pixels[i + 1], b = pixels[i + 2];
            if (g > 46 && b - g >= 12 && b - pixels[i] >= 16) {
                top = Math.min(top, y);
                bottom = y;
                hits++;
            }
        }
    }
    if (hits < height * height / 3600)
        return undefined;
    const pad = Math.ceil(height * .01);
    return { x0, x1, top: top - pad, bottom: bottom + pad };
}
/** Called only on a cache miss. Transparent pixels, whites and warm skin
 * never enter the color tables. The garment widens below the collar so
 * long hair at the sides stays with the bangs. */
export function dyeFrame(pixels, width, height, pet, outfit) {
    const [head, dress] = pairs[outfit];
    const hair = lookup(head), fabric = lookup(dress);
    const copper = pet.startsWith('claude'), maid = pet === 'whale-fish';
    const center = bodyCenter(pixels, width, height);
    const eyes = pet === 'glm' && outfit === 'jade' ? glmEyes(pixels, width, height) : undefined;
    const edge = 18 / height;
    for (let y = 0; y < height; y++) {
        const eyeRow = eyes && y >= eyes.top && y <= eyes.bottom;
        const level = y / height;
        const collar = unit((level - .54) * 24);
        const halfWidth = (.10 + .063 * unit((level - .60) * 7)) * height;
        for (let x = 0, i = y * width * 4; x < width; x++, i += 4) {
            const a = pixels[i + 3];
            if (a < 12)
                continue;
            const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
            if (eyeRow && x >= eyes.x0 && x <= eyes.x1 && b > r + 4 && b > g + 5)
                continue;
            const strength = Math.max((b - r - 6) / 26, copper ? (r - b - 95) / 21 : (g - r - 6) / 26, (145 - g) / 51);
            if (strength <= 0)
                continue;
            const amount = Math.min(1, strength) * a / 255;
            const tone = ((r * 64 + g * 154 + b * 38) >> 8) * 3;
            let mix = collar && collar * unit((halfWidth - Math.abs(x + .5 - center)) * edge + .5);
            // In the blue maid art, the locks crossing the dress are bluer than the fabric.
            if (mix && maid)
                mix *= unit((58 - (b - r)) / 34);
            const h = (1 - mix) * amount, d = mix * amount;
            pixels[i] = r * (1 - amount) + hair[tone] * h + fabric[tone] * d;
            pixels[i + 1] = g * (1 - amount) + hair[tone + 1] * h + fabric[tone + 1] * d;
            pixels[i + 2] = b * (1 - amount) + hair[tone + 2] * h + fabric[tone + 2] * d;
        }
    }
}
