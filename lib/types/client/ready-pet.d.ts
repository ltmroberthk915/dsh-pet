import type { PetDefinition } from '../registry.ts';
import type { PetStateView } from '../service.ts';
/** Commit an identity only after its actual entry pose has decoded. A newer
 * selection invalidates pending work, including a slow A → B → A response. */
export declare function useReadyPet(list: PetDefinition[], incoming: PetStateView | null): {
    definition: PetDefinition | undefined;
    snapshot: PetStateView | null;
    preparedUrl: string | undefined;
    failed: boolean;
};
//# sourceMappingURL=ready-pet.d.ts.map