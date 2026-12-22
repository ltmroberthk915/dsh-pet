import type { PetDefinition } from '../registry.ts';
import type { PetStateView } from '../service.ts';
export declare function OriginalMenu({ snapshot, pets, onSelect, busy }: {
    snapshot: PetStateView;
    pets: PetDefinition[];
    busy: boolean;
    onSelect: (index: number) => void;
}): import("react").JSX.Element;
//# sourceMappingURL=OriginalMenu.d.ts.map