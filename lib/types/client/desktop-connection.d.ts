import type { DesktopStatus } from '../desktop-status.ts';
export declare function desktopRequest<T = DesktopStatus>(action: string, body?: unknown): Promise<T>;
/** Deliver each native click once. Retry a lost acknowledgement on the next
 * state poll without navigating again or disturbing a newer click. */
export declare function desktopNavigation(openSettings: () => void, openSession: (id: string) => void): (pending: DesktopStatus["pendingOpen"]) => void;
export declare function desktopConnection(status?: DesktopStatus): Pick<NonNullable<Window['dshPetDesktop']>, 'configure' | 'resetPosition'> | undefined;
//# sourceMappingURL=desktop-connection.d.ts.map