import type { PetAnimation } from '../state.ts';
export declare function whaleFramePose(animation: PetAnimation, column: number, columns?: number): {
    planted: boolean;
    scale: number;
    pivotY: number;
    offsetX: number;
    offsetY: number;
    brightness: number;
    angle: number;
};
/** Transform complete drawings around the centre of their own cell. */
export declare function companionFramePose(petId: string, animation: PetAnimation, column: number): {
    planted: boolean;
    scale: number;
    pivotY: number;
    offsetX: number;
    offsetY: number;
    brightness: number;
    angle: number;
};
//# sourceMappingURL=whale-stability.d.ts.map