import { create } from 'zustand';
import type { AppInfo, AppLanguage, AppSettings, NativeStatus } from '@shared/types';

type AppStore = {
    appInfo: AppInfo | null;
    systemLanguage: AppLanguage;
    settings: AppSettings | null;
    nativeStatus: NativeStatus;
    initialized: boolean;
    initialize(): Promise<AppInfo>;
    saveSettings(settings: AppSettings): Promise<void>;
};

let subscriptionsRegistered = false;
let lastAcceptedSettings: AppSettings | null = null;
let pendingSave: { settings: AppSettings; completions: Array<() => void> } | null = null;
let saveLoopRunning = false;

async function drainSettingsSaves(set: (state: Partial<AppStore>) => void): Promise<void> {
    if (saveLoopRunning) return;
    saveLoopRunning = true;
    try {
        while (pendingSave) {
            const batch = pendingSave;
            pendingSave = null;
            try {
                const accepted = await window.accessibility_lens.setSettings(batch.settings);
                lastAcceptedSettings = accepted;
                if (!pendingSave) set({ settings: accepted });
            } catch (error) {
                console.error('[settings] update failed:', error);
                if (!pendingSave && lastAcceptedSettings) set({ settings: lastAcceptedSettings });
            } finally {
                for (const complete of batch.completions) complete();
            }
        }
    } finally {
        saveLoopRunning = false;
        if (pendingSave) void drainSettingsSaves(set);
    }
}

export const useAppStore = create<AppStore>(set => ({
    appInfo: null,
    systemLanguage: 'en',
    settings: null,
    nativeStatus: { state: 'unavailable' },
    initialized: false,
    async initialize() {
        const [appInfo, initialState] = await Promise.all([
            window.accessibility_lens.getAppInfo(),
            window.accessibility_lens.getInitialState(),
        ]);
        set({
            appInfo,
            systemLanguage: initialState.systemLanguage,
            settings: initialState.settings,
            nativeStatus: initialState.nativeStatus,
            initialized: true,
        });
        lastAcceptedSettings = initialState.settings;
        if (!subscriptionsRegistered) {
            subscriptionsRegistered = true;
            window.accessibility_lens.onSettingsChanged(settings => {
                lastAcceptedSettings = settings;
                if (!saveLoopRunning) set({ settings });
            });
            window.accessibility_lens.onNativeStatusChanged(nativeStatus => set({ nativeStatus }));
        }
        return appInfo;
    },
    async saveSettings(settings) {
        set({ settings });
        await new Promise<void>(resolve => {
            if (pendingSave) {
                pendingSave.settings = settings;
                pendingSave.completions.push(resolve);
            } else {
                pendingSave = { settings, completions: [resolve] };
            }
            void drainSettingsSaves(set);
        });
    },
}));
