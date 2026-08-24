import os from 'os';
import path from 'path';

// アプリケーションのディレクトリ名
export const APP_DIR_NAME = '.accessibility_lens';

// ホームディレクトリを取得
export function getHomeDir(): string {
    return os.homedir();
}

// アプリルートディレクトリを取得
export function getAppRootDir(): string {
    return path.join(getHomeDir(), APP_DIR_NAME);
}

// IPCチャンネル定義
export const IPC_CHANNELS = {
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

export const NATIVE_PROTOCOL_VERSION = 1;
export const SETTINGS_WINDOW_WIDTH = 384;
export const MIN_SIMULATION_WIDTH = 320;
export const MIN_SIMULATION_HEIGHT = 240;
