import { type RefObject } from 'react';
import type { PetSpriteProps } from './PetSprite.tsx';
type PanelProps = {
    pet: PetSpriteProps;
    manual: boolean;
    busy: boolean;
    bubble: RefObject<HTMLElement | null>;
    original?: number;
    failed: boolean;
    onPlay: (index?: number) => void;
    onClose: () => void;
    onEnter: () => void;
    gameSlot: (slot: HTMLDivElement | null) => void;
};
export declare function CarePanel(props: PanelProps): import("react").JSX.Element;
export {};
//# sourceMappingURL=CarePanel.d.ts.map