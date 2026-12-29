import { type Outfit, type SessionColor } from '../session-colors.ts';
export declare function petOutfit(id: string, color?: SessionColor, sessionId?: string): "lilac" | "rose" | "chestnut" | "mist" | "honey" | "cherry" | "jade" | "pearl" | "peach" | "violet" | "cocoa" | "sapphire" | undefined;
/** Sheets, video clips and clients without bitmap transfer use the same
 * dye stops without reading back video pixels or duplicating whole atlases. */
export declare const OutfitFilter: import("react").MemoExoticComponent<({ id, petId, outfit }: {
    id: string;
    petId: string;
    outfit: Outfit;
}) => import("react").JSX.Element>;
//# sourceMappingURL=OutfitFilter.d.ts.map