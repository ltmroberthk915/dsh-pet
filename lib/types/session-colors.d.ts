/** Stable session identities; palettes never depend on a later model switch. */
export declare const PET_PALETTES: readonly ["ds", "gpt", "claude", "kimi", "glm"];
export type PetPalette = typeof PET_PALETTES[number];
export declare const OUTFITS: readonly ["lilac", "rose", "chestnut", "mist", "honey", "cherry", "jade", "pearl", "peach", "violet", "cocoa", "sapphire"];
export type Outfit = typeof OUTFITS[number];
export interface SessionColor {
    palette: PetPalette;
    outfit?: Outfit;
    /** Read-only compatibility with older hosts. Never used as a filter angle. */
    hue?: number;
}
export { SECONDARY_SCALE as SECONDARY_PET_SCALE } from '../desktop/pet-layout.js';
/** The model wins over a proxy/provider name, which may serve many families. */
export declare function modelPalette(model: unknown, provider?: unknown): PetPalette | undefined;
/** Old hosts can still send an angle. Snap it to a vetted look, including
 * the old brown-haired 169° variant, without applying the angle to the art. */
export declare function sessionOutfit(color?: SessionColor): Outfit | undefined;
/** Keep the first model look. Repeated models get a stable, coordinated
 * outfit, using the whole set before repeating one. */
export declare function chooseSessionColor(preferred: PetPalette, occupied: readonly SessionColor[], random?: () => number): SessionColor;
/** Keep only the base palette and a named outfit, even after an upgrade. */
export declare function loadSessionColors(value: unknown): Record<string, SessionColor>;
//# sourceMappingURL=session-colors.d.ts.map