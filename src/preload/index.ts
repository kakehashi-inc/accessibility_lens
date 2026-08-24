import { contextBridge, ipcRenderer } from 'electron';
import type { IpcApi } from '../shared/ipc';
import type { AppSettings, NativeStatus, UpdateState } from '../shared/types';

/* eslint-disable no-console -- Main-process log forwarding is an existing development feature of this preload. */

type SerializedConsoleArgument = {
    type: 'error' | 'object' | 'primitive';
    value?: string;
    message?: string;
    stack?: string;
    name?: string;
};

const IPC_CHANNELS = {
    APP_GET_INFO: 'app:getInfo',
    APP_GET_INITIAL_STATE: 'app:getInitialState',
    APP_SET_THEME: 'app:setTheme',
    APP_SET_LANGUAGE: 'app:setLanguage',
    APP_OPEN_SCREEN_RECORDING_SETTINGS: 'app:openScreenRecordingSettings',
    SETTINGS_SET: 'settings:set',
    SETTINGS_CHANGED: 'settings:changed',
    WINDOW_OPEN_SETTINGS: 'window:openSettings',
    WINDOW_CLOSE_SETTINGS: 'window:closeSettings',
    WINDOW_MINIMIZE: 'window:minimize',
    WINDOW_MAXIMIZE_OR_RESTORE: 'window:maximizeOrRestore',
    WINDOW_CLOSE: 'window:close',
    WINDOW_IS_MAXIMIZED: 'window:isMaximized',
    WINDOW_RESIZE: 'window:resizeSimulation',
    NATIVE_STATUS_CHANGED: 'native:statusChanged',
    MAIN_CONSOLE: 'main:console',
    UPDATER_CHECK: 'updater:check',
    UPDATER_DOWNLOAD: 'updater:download',
    UPDATER_QUIT_AND_INSTALL: 'updater:quitAndInstall',
    UPDATER_GET_STATE: 'updater:getState',
    UPDATER_STATE_CHANGED: 'updater:stateChanged',
} as const;

const api: IpcApi = {
    getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_INFO),
    getInitialState: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_INITIAL_STATE),
    setTheme: theme => ipcRenderer.invoke(IPC_CHANNELS.APP_SET_THEME, theme),
    setLanguage: language => ipcRenderer.invoke(IPC_CHANNELS.APP_SET_LANGUAGE, language),
    openScreenRecordingSettings: () => ipcRenderer.invoke(IPC_CHANNELS.APP_OPEN_SCREEN_RECORDING_SETTINGS),
    setSettings: settings => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET, settings),
    onSettingsChanged(listener: (settings: AppSettings) => void) {
        const handler = (_event: Electron.IpcRendererEvent, settings: AppSettings) => listener(settings);
        ipcRenderer.on(IPC_CHANNELS.SETTINGS_CHANGED, handler);
        return () => ipcRenderer.removeListener(IPC_CHANNELS.SETTINGS_CHANGED, handler);
    },
    openSettings: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_OPEN_SETTINGS),
    closeSettings: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CLOSE_SETTINGS),
    minimize: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MINIMIZE),
    maximizeOrRestore: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MAXIMIZE_OR_RESTORE),
    isMaximized: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_IS_MAXIMIZED),
    close: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CLOSE),
    resizeSimulation: bounds => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_RESIZE, bounds),
    onNativeStatusChanged(listener: (status: NativeStatus) => void) {
        const handler = (_event: Electron.IpcRendererEvent, status: NativeStatus) => listener(status);
        ipcRenderer.on(IPC_CHANNELS.NATIVE_STATUS_CHANGED, handler);
        return () => ipcRenderer.removeListener(IPC_CHANNELS.NATIVE_STATUS_CHANGED, handler);
    },
    updater: {
        getState: () => ipcRenderer.invoke(IPC_CHANNELS.UPDATER_GET_STATE),
        check: () => ipcRenderer.invoke(IPC_CHANNELS.UPDATER_CHECK),
        download: () => ipcRenderer.invoke(IPC_CHANNELS.UPDATER_DOWNLOAD),
        quitAndInstall: () => ipcRenderer.invoke(IPC_CHANNELS.UPDATER_QUIT_AND_INSTALL),
        onStateChanged(listener: (state: UpdateState) => void) {
            const handler = (_event: Electron.IpcRendererEvent, state: UpdateState) => listener(state);
            ipcRenderer.on(IPC_CHANNELS.UPDATER_STATE_CHANGED, handler);
            return () => ipcRenderer.removeListener(IPC_CHANNELS.UPDATER_STATE_CHANGED, handler);
        },
    },
};

contextBridge.exposeInMainWorld('accessibility_lens', api);

ipcRenderer.on(IPC_CHANNELS.MAIN_CONSOLE, (_event, data: { level: string; args: SerializedConsoleArgument[] }) => {
    const deserializedArgs = data.args.map(argument => {
        if (argument.type === 'error') {
            const error = new Error(argument.message ?? 'Unknown error');
            if (argument.stack) error.stack = argument.stack;
            if (argument.name) error.name = argument.name;
            return error;
        }
        if (argument.type === 'object') {
            try {
                return JSON.parse(argument.value ?? '{}');
            } catch {
                return argument.value;
            }
        }
        return argument.value;
    });

    const method =
        data.level === 'error'
            ? console.error
            : data.level === 'warn'
              ? console.warn
              : data.level === 'info'
                ? console.info
                : data.level === 'debug'
                  ? console.debug
                  : console.log;
    method('[Main]', ...deserializedArgs);
});
