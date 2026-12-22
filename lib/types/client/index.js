/**
 * dsh-pet browser half — mounts the selected pet as a global floating
 * surface and drives it from the host's same-origin '/api/pet/*' JSON
 * endpoints: fetch the registry list once, poll the host snapshot (~1 s),
 * forward interactions, persist drag positions. The pet is host-global (no
 * session dimension), so it mounts directly onto 'document.body' via a
 * single React root — the [data-dsh-plugin="pet"] container — rather than a
 * session-scoped slot: on the new-conversation screen no session exists, and
 * a dock-mounted pet would vanish there (issue #48). The sprite chrome
 * portals into that same root, so the root owns the whole surface and a
 * root-keyed suppressor can hide it as one unit. When the pet is hidden the
 * entry becomes a fixed-position summon button.
 * @module dsh-pets-multiworkers/client
 */
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { createPetStore } from "./pet-store.js";
import { createWorkTickGate } from "./work-tick-gate.js";
import { PetGroupEntry } from "./PetGroupEntry.js";
import { KeepPetMenuItem } from "./KeepPetMenuItem.js";
import { createKeepStore } from "./keep-store.js";
import { registerPetUiTeardown, takeoverPetUiTeardown } from "./ui-teardown.js";
import { PetSettingsSection, PetSettingsCardController } from "./PetSettingsCard.js";
import { NS, en, zh, t } from "./locales.js";
import { mainViewSessionId } from "./main-session.js";
import { defaultPetRendererRegistry } from "./renderers/registry.js";
import { frames2dRenderer } from "./renderers/frames2d.js";
import { desktopConnection, desktopNavigation } from "./desktop-connection.js";
/** Same-origin JSON fetch helper (GET without body, POST with JSON body). */
async function petFetch(path, body) {
    const response = await fetch(path, body === undefined
        ? {}
        : {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
        });
    if (!response.ok) {
        throw new Error('pet ' + path + ' failed: ' + response.status);
    }
    return (await response.json());
}
/** The live host API instance (always defined; failures surface per call). */
const petApi = {
    state: (currentSessionId) => petFetch('/api/pet/state'
        + '?current=' + encodeURIComponent(currentSessionId ?? '')),
    markSessionViewed: (sessionId, revision) => petFetch('/api/pet/session-viewed', { sessionId, revision }),
    keptSessions: () => petFetch('/api/pet/kept-sessions'),
    setSessionKeep: (sessionId, keep) => petFetch('/api/pet/session-keep', { sessionId, keep }),
    pets: () => petFetch('/api/pet/pets?summary=1').catch(() => petFetch('/api/pet/pets')),
    interact: (kind) => petFetch('/api/pet/interact', { kind }),
    setVisible: (visible) => petFetch('/api/pet/set-visible', { visible }),
    setConfig: (patch) => petFetch('/api/pet/set-config', patch),
    setName: (name) => petFetch('/api/pet/set-name', { name }),
    setPet: (petId) => petFetch('/api/pet/set-pet', { petId }),
    setSkin: (skin) => petFetch('/api/pet/set-skin', skin === undefined ? {} : { skin }),
    gameplayTouch: (zone) => petFetch('/api/pet/gameplay/touch', zone === undefined ? {} : { zone }),
    gameplaySetMode: (mode) => petFetch('/api/pet/gameplay/mode', { mode }),
    gameplayWorkTick: () => petFetch('/api/pet/gameplay/work-tick', {}),
    gameplayBuy: (item) => petFetch('/api/pet/gameplay/buy', { item }),
};
/** Poll interval for the host snapshot. */
const POLL_MS = 1000;
/** Settings namespace of the pet's settings page. It is the profile entry id the Host serves a form for. */
const PET_SETTINGS_NS = 'pet';
/** Resolve at click time so a reloaded shell never receives a stale action. */
function openPetSettings(ctx) {
    try {
        // DSH's sidebar.settings handle returns the shared shell instance. Pick
        // the live slot winner, as the sidebar does, without replacing its launcher.
        const slots = ctx.slots;
        const shell = (slots.entriesOfSlot?.('sidebar.settings') ?? slots.entries('sidebar.settings'))[0]?.store;
        if (shell && typeof shell !== 'function' && typeof shell.create === 'function') {
            const actions = shell.create().actions;
            if (typeof actions?.openSection === 'function') {
                actions.openSection(PET_SETTINGS_NS);
                return true;
            }
        }
    }
    catch { /* The settings shell may be absent on a custom client. */ }
    try {
        const navigation = ctx.get('pluginNavigation');
        if (typeof navigation?.openBundle === 'function') {
            navigation.openBundle('dsh-pets-multiworkers');
            return true;
        }
    }
    catch { /* No plugin manager in this client. */ }
    return false;
}
/** Required services (sessions powers bubble-to-session navigation). */
export const inject = ['slots', 'locale', 'connection', 'configForms', 'remote', 'sessions', 'uiWorkspace'];
/**
 * The configuration form the settings card stages and saves through: the
 * family binder when dsh-web-settings is mounted, otherwise the shared form of
 * this plugin's own profile entry.
 *
 * The two are not interchangeable by name. A plugin's settings ARE its own
 * config on 0.1.7, so the form belongs to the profile entry that carries the
 * plugin — and only the family binder knows which entry that is, because the
 * family bundle renames child rows ('pet' becomes 'web-ui-pet' there) while a
 * standalone install keeps the package's own id.
 * @param ctx - client root context.
 * @returns the form for the pet's settings page.
 */
const AGGREGATE_ENTRY_ID = 'web-ui-pet';
const PET_ENTRY_IDS = [AGGREGATE_ENTRY_ID, 'ui-pet', PET_SETTINGS_NS];
function servedEntryId(forms) {
    let served;
    try {
        served = forms.describe().getSnapshot().view?.namespaces.map(view => view.ns);
    }
    catch {
        served = undefined;
    }
    if (!served || served.length === 0)
        return PET_SETTINGS_NS;
    return PET_ENTRY_IDS.find(id => served.includes(id)) ?? PET_SETTINGS_NS;
}
function petSettingsForm(ctx) {
    const binder = ctx.get('webUiSettings');
    if (binder !== undefined && typeof binder.bind === 'function') {
        return binder.bind({ namespace: PET_SETTINGS_NS });
    }
    return ctx.configForms.get(servedEntryId(ctx.configForms));
}
/**
 * Client plugin body: register dictionaries, mount the global pet entry and
 * poll loop while the plugin is enabled, and seat the settings card as a
 * first-level settings section.
 * @param ctx - client root context.
 */
/** The page-wide work-tick gate; its window follows the active pet's cadence. */
const workTickGate = createWorkTickGate();
/**
 * The work cadence the active pet declares, when its registry entry is known.
 * @param store - the pet store holding the host snapshot and the registry list.
 * @returns the configured `gameplay.work.tickMs`, or undefined when unknown.
 */
function activeWorkTickMs(store) {
    const state = store.getSnapshot();
    const definition = state.pets.find((entry) => entry.id === state.snapshot?.pet.id);
    return definition?.gameplay?.work?.tickMs;
}
export function apply(ctx) {
    // Local build: no unsolicited install telemetry.
    ctx.effect(() => {
        try {
            return ctx.locale.register(NS, { zh, en });
        }
        catch {
            return () => { };
        }
    }, 'pet: dictionaries');
    // Built-in renderers dispatch through the plugin-wide registry (pet-center
    // M3). Registration is idempotent (id wins), so re-applies stay clean.
    defaultPetRendererRegistry.register(frames2dRenderer);
    // "专属宠物保持" row in a conversation's "..." menu. It lives with the plugin
    // fiber rather than the pet surface: the flag is durable host state, so the
    // row stays meaningful while the pet master switch is off. The pet surface's
    // poll mirrors the host list into this store whenever it runs.
    const keepStore = createKeepStore();
    /** The enabled pet surface's immediate refresh; absent while it is off. */
    let refreshPet;
    const ensureKeepLoaded = () => {
        keepStore.ensureLoaded(() => petApi.keptSessions().then(result => result.sessions));
    };
    const setSessionKeep = (sessionId, keep) => {
        void petApi.setSessionKeep(sessionId, keep).then((result) => {
            keepStore.setSessions(result.sessions);
            // Reflect the new companion set now instead of on the next poll tick.
            refreshPet?.();
        }, () => {
            // The menu is already dismissed; the next open re-reads host truth.
        });
    };
    ctx.slots.inject('sidebar.workspaces.session.menu.item', () => {
        try {
            return ctx.slots.register({
                name: 'sidebar.workspaces.session.menu.item',
                id: 'dsh-pets-multiworkers:session-keep',
                order: 500,
                locale: NS,
                inject: () => ({ keepStore, ensureKeepLoaded, setSessionKeep }),
            }, KeepPetMenuItem);
        }
        catch {
            // A host without the legacy Session-row slot keeps the rest of the pet.
            return () => { };
        }
    });
    const settingsForm = petSettingsForm(ctx);
    const enabled = () => {
        const snapshot = settingsForm.getSnapshot();
        return snapshot.status === 'ready'
            ? snapshot.value?.enabled ?? true
            : snapshot.status === 'unavailable';
    };
    // First-level settings section: one staged form over the 'pet' profile
    // entry's configuration, registered as a top-level settings page. The
    // controller loads the petId choices from the registry endpoint itself — the
    // registry lists the available pets (built-in assets plus user dirs), so the
    // section only ever shows installed pets. Installing new pets happens in the
    // Workshop store.
    const petSettings = new PetSettingsCardController(settingsForm, () => mainViewSessionId(ctx.sessions.list.getSnapshot().byId));
    // The section entry owns the controller: unregistering it (fiber disposal,
    // hot reload) releases the form subscription through petSettings.dispose.
    ctx.slots.inject('settings.section', () => {
        try {
            const unregister = ctx.slots.register({
                name: 'settings.section',
                id: 'pet',
                order: 130,
                label: () => ctx.locale.bind('pet')('settings.title'),
                locale: 'pet',
                inject: () => petSettings.inject(),
            }, PetSettingsSection);
            return () => {
                unregister();
                petSettings.dispose();
            };
        }
        catch {
            return () => { };
        }
    });
    // The global pet entry, its store, and the poll loop live while the plugin
    // is enabled; toggling the setting off hides the pet and stops polling.
    // 'uiDead' marks a terminal teardown (takeover by a later bundle instance
    // or fiber disposal): a taken-over or disposed instance must never remount
    // from a late settings callback (issue #785).
    let disposeUi;
    let clearUiTeardown;
    let uiDead = false;
    let nativeBridge;
    const killUi = () => {
        if (uiDead)
            return;
        uiDead = true;
        void nativeBridge?.configure({ enabled: false }).catch(() => { });
        clearUiTeardown?.();
        clearUiTeardown = undefined;
        disposeUi?.();
        disposeUi = undefined;
    };
    const syncUi = () => {
        if (!uiDead && enabled() && disposeUi === undefined) {
            // ONE store instance for the whole app, owned by this apply body. The
            // pet is host-global (state/display/interactions are /api/pet/*
            // endpoints with no session dimension), so the slot system's per-session
            // store scoping would only reset the pet on session switches and leave
            // it stateless on the new-conversation screen (no session to scope by).
            const petStore = createPetStore().create();
            const roleId = () => petStore.getSnapshot().snapshot?.pet.id;
            const setSnapshot = petStore.actions.setSnapshot;
            const setPets = petStore.actions.setPets;
            const setState = petStore.actions.setState;
            const setFeedback = petStore.actions.setFeedback;
            const setDesktopActive = petStore.actions.setDesktopActive;
            // Claim desktop presentation before any fallback child can mount.
            setDesktopActive(false);
            // Clicking a session bubble jumps the GUI to that session; the
            // catalog's main-view ownership marker tells which session the main view
            // holds (the multi-instance replacement for the removed list.current), so
            // the host can lead the bubble stack with it. A bubble can outlive its
            // disposed session by one poll tick, and navigation rejects unknown ids,
            // so consult the live list first. The pet's type program also loads the
            // host-side dsh-session package through the service types, whose Context
            // merge declares a different 'sessions' face; pin the browser runtime's
            // outward face here.
            const sessions = ctx.sessions;
            const currentSessionId = () => mainViewSessionId(sessions.list.getSnapshot().byId);
            // The registry list is fetched lazily with retries baked into the poll
            // cycle: until it lands, the dock entry renders nothing and every 2s
            // tick tries again. After it lands, one list feeds both the sprite and
            // the settings card's choices.
            let petsLoaded = false;
            let petsLoading = false;
            let polling = false;
            let pollAgain = false;
            let nativeOptionsKey;
            let nativeRequestSeq = 0;
            let uiGone = false;
            let viewedInFlight = false;
            let acknowledgedView;
            // Latest-wins guard: the 2s tick, visibility recovery, and
            // interaction-triggered refreshes can overlap; only the newest
            // response may publish, so a slow older one can never roll the
            // snapshot back.
            let stateSeq = 0;
            const openSettings = () => {
                if (!openPetSettings(ctx))
                    setFeedback({ text: t('pet.settingsUnavailable'), kind: 'none', at: Date.now() });
            };
            const navigate = desktopNavigation(openSettings, openSession);
            const pollNow = () => {
                if (uiGone)
                    return;
                if (polling) {
                    pollAgain = true;
                    return;
                }
                polling = true;
                if (!petsLoaded && !petsLoading) {
                    petsLoading = true;
                    petApi.pets().then((list) => {
                        petsLoaded = true;
                        setPets(list);
                    }, () => {
                        // Retry on the next poll tick.
                    }).finally(() => { petsLoading = false; });
                }
                const seq = stateSeq + 1;
                stateSeq = seq;
                const requestedSessionId = currentSessionId();
                const stateRequest = petApi.state(requestedSessionId);
                stateRequest.then((snapshot) => {
                    if (uiGone || seq !== stateSeq || requestedSessionId !== currentSessionId())
                        return;
                    const publishNativeState = (active) => {
                        if (uiGone)
                            return;
                        setDesktopActive(active);
                        container.style.display = active ? 'none' : '';
                    };
                    const nativeOptions = {
                        enabled: snapshot.display.desktopEnabled !== false && snapshot.display.visible,
                        currentSessionId: requestedSessionId ?? '',
                    };
                    nativeBridge = desktopConnection(snapshot.desktop);
                    if (snapshot.desktop?.supported)
                        publishNativeState(nativeOptions.enabled && snapshot.desktop.state !== 'error' &&
                            (snapshot.desktop.active || snapshot.desktop.state === 'starting' || snapshot.desktop.state === 'idle'));
                    navigate(snapshot.desktop?.pendingOpen);
                    const key = JSON.stringify(nativeOptions);
                    if (key !== nativeOptionsKey && nativeBridge) {
                        nativeOptionsKey = key;
                        // Window creation can outlive a poll or session refresh. Only a
                        // newer configure request supersedes its acknowledgement.
                        const nativeSeq = ++nativeRequestSeq;
                        if (nativeOptions.enabled && !snapshot.desktop?.supported)
                            publishNativeState(true);
                        void nativeBridge.configure(nativeOptions).then(result => {
                            if (uiGone || nativeSeq !== nativeRequestSeq)
                                return;
                            publishNativeState(result.active || !!(nativeOptions.enabled && snapshot.desktop?.supported &&
                                'state' in result && result.state === 'starting'));
                            if (nativeOptions.enabled && !result.active && !snapshot.desktop?.supported)
                                nativeOptionsKey = undefined;
                        }).catch(() => {
                            if (uiGone || nativeSeq !== nativeRequestSeq)
                                return;
                            nativeOptionsKey = undefined;
                            publishNativeState(false);
                        });
                    }
                    setSnapshot(snapshot);
                    keepStore.setSessions(snapshot.keptSessions ?? []);
                    // A selected tab in a hidden/minimized app is not a viewed result.
                    // The completion revision prevents a late POST consuming a newer turn.
                    if (requestedSessionId && snapshot.awaitingView !== undefined
                        && document.visibilityState === 'visible' && document.hasFocus()) {
                        const viewKey = JSON.stringify([requestedSessionId, snapshot.awaitingView]);
                        if (!viewedInFlight && acknowledgedView !== viewKey) {
                            viewedInFlight = true;
                            void petApi.markSessionViewed(requestedSessionId, snapshot.awaitingView).then(() => {
                                acknowledgedView = viewKey;
                            }, () => { }).finally(() => { viewedInFlight = false; });
                        }
                    }
                }, () => {
                    if (seq !== stateSeq)
                        return;
                    setState('error', 'pet.state transport error');
                }).finally(() => {
                    polling = false;
                    if (pollAgain && !uiGone) {
                        pollAgain = false;
                        pollNow();
                    }
                });
            };
            // The menu row asks the surface for an immediate refresh after a toggle.
            refreshPet = pollNow;
            const disposePoll = ctx.effect(() => {
                let since = -1;
                let motionTimer;
                let pending;
                const listen = async () => {
                    if (uiGone || document.visibilityState !== 'visible')
                        return;
                    const ui = petStore.getSnapshot();
                    const controller = new AbortController();
                    pending = controller;
                    let delay = 1000;
                    if (!ui.desktopActive && ui.snapshot?.display.visible) {
                        try {
                            const response = await fetch('/api/pet/motion-events?after=' + since, { signal: controller.signal });
                            const data = response.ok ? await response.json() : null;
                            if (Number.isSafeInteger(data?.revision)) {
                                if (!controller.signal.aborted && since !== data.revision) {
                                    since = data.revision;
                                    pollNow();
                                }
                                delay = 75;
                            }
                        }
                        catch { /* periodic polling remains available */ }
                    }
                    if (!controller.signal.aborted)
                        motionTimer = window.setTimeout(listen, delay);
                };
                // Poll only while the tab is visible: the host snapshot does not
                // change while the page is hidden, so a background interval would
                // only burn RPCs (browser throttling is an unreliable backstop).
                // Coming back to the tab refreshes the pet immediately instead of
                // waiting out the next 2 s cycle.
                let timer;
                const stop = () => {
                    window.clearTimeout(motionTimer);
                    pending?.abort();
                    if (timer !== undefined) {
                        window.clearInterval(timer);
                        timer = undefined;
                    }
                };
                const start = () => {
                    if (timer === undefined && document.visibilityState === 'visible') {
                        timer = window.setInterval(pollNow, POLL_MS);
                        motionTimer = window.setTimeout(listen, 100);
                    }
                };
                const onVisibility = () => {
                    if (document.visibilityState === 'visible') {
                        pollNow();
                        start();
                    }
                    else {
                        stop();
                    }
                };
                start();
                document.addEventListener('visibilitychange', onVisibility);
                window.addEventListener('focus', onVisibility);
                return () => {
                    stop();
                    document.removeEventListener('visibilitychange', onVisibility);
                    window.removeEventListener('focus', onVisibility);
                };
            }, 'pet: poll');
            // A current-session switch should re-order the bubble stack right away,
            // not on the next 2s tick. Poll only while the tab is visible, as the
            // poll loop itself does.
            const disposeSessionWatch = ctx.effect(() => {
                let observedSessionId = currentSessionId();
                const unsubscribe = sessions.list.subscribe(() => {
                    const nextId = currentSessionId();
                    if (nextId === observedSessionId)
                        return;
                    observedSessionId = nextId;
                    stateSeq++;
                    if (document.visibilityState === 'visible')
                        pollNow();
                });
                return unsubscribe;
            }, 'pet: current-session watch');
            function openSession(sessionId) {
                const list = sessions.list.getSnapshot();
                if (list.byId[sessionId] === undefined)
                    return;
                // Navigation belongs to the workspace UI since the multi-instance Client
                // Session model; the Session Controller no longer opens one.
                ctx.uiWorkspace.openSession(sessionId);
            }
            const nativeOpenSession = (event) => {
                const id = event.detail;
                if (typeof id === 'string')
                    openSession(id);
            };
            const disposeNavigation = ctx.effect(() => {
                window.addEventListener('dsh-pet-open-session', nativeOpenSession);
                window.addEventListener('dsh-pet-open-settings', openSettings);
                return () => {
                    window.removeEventListener('dsh-pet-open-session', nativeOpenSession);
                    window.removeEventListener('dsh-pet-open-settings', openSettings);
                };
            }, 'pet: native session navigation');
            const gameplayFor = (id) => ({
                touch: zone => petFetch('/api/pet/gameplay/touch', { zone, petId: id ?? roleId() }),
                setSkin: (skin) => petApi.setSkin(skin).then((result) => {
                    if (result.ok)
                        pollNow();
                    return result;
                }, () => ({ ok: false, error: 'transport' })),
                setMode: async (mode) => {
                    if (mode === 'work')
                        workTickGate.reset();
                    return petFetch('/api/pet/gameplay/mode', { mode, petId: id ?? roleId() });
                },
                workTick: async (tickMs) => {
                    // One adjudication per tick window, page-wide: suppress stale
                    // duplicate intervals (HMR) re-playing the result track. The window
                    // is the pet's own cadence, so a shorter tickMs is not downgraded.
                    if (!workTickGate.allow(tickMs ?? activeWorkTickMs(petStore))) {
                        return { ok: true };
                    }
                    return petFetch('/api/pet/gameplay/work-tick', { petId: id ?? roleId() });
                },
                buy: item => petFetch('/api/pet/gameplay/buy', { item, petId: id ?? roleId() }),
            });
            const injected = () => ({
                store: petStore,
                ensure: pollNow,
                openSession,
                openSettings,
                pet: () => {
                    petApi.interact('pet').then((result) => {
                        setFeedback({
                            text: result.reaction,
                            kind: result.delta > 0 ? 'pet' : 'none',
                            at: Date.now(),
                        });
                    }, () => {
                        // Ignore transport errors on interactions; the next poll resyncs.
                    });
                },
                feed: () => {
                    petApi.interact('feed').then((result) => {
                        setFeedback({
                            text: result.reaction,
                            kind: 'feed',
                            at: Date.now(),
                        });
                    }, () => {
                        // Ignore transport errors on interactions; the next poll resyncs.
                    });
                },
                hide: () => {
                    petApi.setVisible(false).then(() => {
                        pollNow();
                    }, () => {
                        // Ignore; next poll resyncs.
                    });
                },
                summon: () => {
                    petApi.setVisible(true).then(() => {
                        pollNow();
                    }, () => {
                        // Ignore; next poll resyncs.
                    });
                },
                dragEnd: (right, bottom) => {
                    petApi.setConfig({ right, bottom }).then(() => {
                        pollNow();
                    }, () => {
                        // Ignore; next poll resyncs.
                    });
                },
                // "对话专宠" from the pet's own care panel: the same durable host flag
                // the conversation row menu toggles, so both surfaces stay in sync
                // through the shared keep store and the next poll.
                setSessionKeep,
                feedbackDone: () => {
                    setFeedback(null);
                },
                gameplay: gameplayFor(), gameplayFor,
            });
            // The pet is host-global (its state/display/interactions have no session
            // dimension), and the official rc.6 shell declares no root-scoped slot
            // for a global floating surface — the dock is session-scoped, so a pet
            // mounted there would vanish on the new-conversation screen (issue #48).
            // The entry therefore mounts straight onto document.body via a single
            // React root for the page lifetime: PetSprite portals itself to body
            // when visible, and the hidden-state summon button is fixed-positioned.
            //
            // Cross-instance single-mount guard (issue #785): take over the
            // page-global slot first — the previous bundle instance's fiber may
            // still be draining during a client reload, so unmount its React root
            // and remove its container — then sweep containers left behind by
            // instances that predate the teardown registry, so this mount is the
            // page's only [data-dsh-pet-root].
            takeoverPetUiTeardown();
            for (const stale of Array.from(document.querySelectorAll('div[data-dsh-pet-root]'))) {
                stale.remove();
            }
            const container = document.createElement('div');
            container.dataset.dshPetRoot = '';
            container.dataset.dshPlugin = 'pet';
            if (petStore.getSnapshot().desktopActive)
                container.style.display = 'none';
            document.body.appendChild(container);
            const petRoot = createRoot(container);
            // The sprite chrome portals into THIS root (not document.body): the
            // root then owns the whole surface, so a root-keyed suppressor (the
            // portrait mobile layer, which hides [data-dsh-plugin="pet"]) really
            // hides the sprite instead of missing the portaled float.
            petRoot.render(createElement(PetGroupEntry, { ...injected(), t, portalTarget: container }));
            disposeUi = () => {
                if (uiGone)
                    return;
                uiGone = true;
                stateSeq += 1;
                clearUiTeardown?.();
                clearUiTeardown = undefined;
                petRoot.unmount();
                container.remove();
                disposePoll();
                disposeSessionWatch();
                disposeNavigation();
                if (refreshPet === pollNow)
                    refreshPet = undefined;
                disposeUi = undefined;
            };
            // The slot teardown is the takeover hook a later apply body runs; it
            // marks this instance terminal so a late settings callback from the
            // still-draining instance cannot remount a second pet.
            clearUiTeardown = registerPetUiTeardown(() => {
                uiDead = true;
                disposeUi?.();
            });
            // Desktop ownership suppresses PetDockEntry, so its mount effect cannot
            // be responsible for bootstrapping the first state/configuration read.
            pollNow();
        }
        else if (!uiDead && !enabled() && disposeUi !== undefined) {
            void nativeBridge?.configure({ enabled: false }).catch(() => { });
            disposeUi();
            disposeUi = undefined;
        }
    };
    // The settings subscription and the pet UI lifetime follow the fiber
    // (issue #785): disposal drops the subscription and tears the UI down
    // (terminal), so a hot-reloaded or re-injected bundle never leaves the
    // previous React root, container, or poll loop behind on document.body.
    const unsubscribeSettings = settingsForm.subscribe(syncUi);
    ctx.effect(() => () => {
        unsubscribeSettings();
        killUi();
    }, 'pet: client lifecycle');
    syncUi();
}
