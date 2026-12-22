import { jsx as _jsx, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { PetDockEntry } from "./PetDockEntry.js";
import { createPetStore } from "./pet-store.js";
import { SECONDARY_PET_SCALE } from "../session-colors.js";
import { petRenderSize } from '../../desktop/pet-layout.js';
/** Embedded fallback uses the same conversation projections as desktop windows. */
export function PetGroupEntry(props) {
    const ui = useSyncExternalStore(props.store.subscribe, props.store.getSnapshot);
    // Gate the whole fallback tree. Remounting a session must not reset ownership
    // or restart an invisible second set of sprite animation timers.
    if (ui.desktopActive)
        return null;
    const snapshot = ui.snapshot;
    if (!snapshot?.display.multiPetEnabled || !snapshot.display.visible || !snapshot.companions?.length)
        return _jsx(PetDockEntry, { ...props });
    return _jsx(_Fragment, { children: snapshot.companions.map((companion, index) => _jsx(EmbeddedCompanion, { ...props, snapshot: snapshot, companion: companion, index: index }, companion.sessionId)) });
}
function EmbeddedCompanion(props) {
    const local = useMemo(() => createPetStore().create(), []);
    const ui = useSyncExternalStore(props.store.subscribe, props.store.getSnapshot);
    const position = useRef(undefined);
    const { snapshot, companion: c } = props;
    // A companion may render a different character than the globally selected
    // one (perSessionModels). PetDockEntry resolves the definition from
    // snapshot.pet.id, so the per-session pick has to be written there.
    const sessionPet = useMemo(() => {
        if (c.pet)
            return c.pet;
        if (c.petId === undefined || c.petId === snapshot.pet.id)
            return snapshot.pet;
        const definition = ui.pets.find(entry => entry.id === c.petId);
        return definition === undefined ? snapshot.pet : { ...snapshot.pet, id: definition.id, displayName: definition.displayName, description: definition.description };
    }, [snapshot.pet, c.pet, c.petId, ui.pets]);
    useEffect(() => {
        const size = c.primary ? snapshot.display.size : Math.max(20, Math.round(snapshot.display.size * SECONDARY_PET_SCALE));
        local.actions.setPets(ui.pets);
        local.actions.setFeedback(c.primary ? ui.feedback : null);
        local.actions.setSnapshot({ ...snapshot, ...c, pet: sessionPet, companions: undefined,
            // Each embedded sprite stands for its own conversation, so the keep
            // gate travels with the companion record rather than the page snapshot.
            keepable: c.keepable, generation: c.generation, waveKey: c.waveKey, workCue: c.workCue,
            toolCategory: c.toolCategory, toolKind: c.toolKind, skin: c.skin, gameplay: c.gameplay,
            awaitingView: c.awaitingView, animationStartedAt: c.animationStartedAt,
            performance: c.performance, bubble: c.bubble,
            sessions: c.bubble ? [{ ...c, bubble: c.bubble }] : [], announcement: c.primary ? snapshot.announcement : undefined,
            display: { ...snapshot.display, ...c.playback, size, ...(position.current ?? {
                    right: snapshot.display.right + (c.primary ? 0 : (props.index + 1) * (petRenderSize(sessionPet.id, size) + 20)), bottom: snapshot.display.bottom,
                }) } });
    }, [local, ui.pets, ui.feedback, snapshot, c, props.index, sessionPet]);
    const gameplay = useMemo(() => props.gameplayFor?.(sessionPet.id) ?? props.gameplay, [sessionPet.id, props.gameplayFor, props.gameplay]);
    return _jsx(PetDockEntry, { ...props, store: local, gameplay: gameplay, dragEnd: (right, bottom) => {
            position.current = { right, bottom };
            if (c.primary)
                props.dragEnd(right, bottom);
        } });
}
