import { ipcMain, nativeTheme, shell } from 'electron';
import { IPC_CHANNELS } from '../../shared/constants';
import type { AppLanguage, AppSettings, AppTheme, Bounds } from '../../shared/types';
import type { WindowManager } from '../windows/window-manager';
import { registerUpdaterIpcHandlers } from './updater';

/**
 * IPCハンドラを登録
 * アプリケーション固有のIPC通信はここに追加
 */
export function registerIpcHandlers(windowManager: WindowManager) {
    // 自動アップデート関連の IPC ハンドラ
    registerUpdaterIpcHandlers();

    ipcMain.handle(IPC_CHANNELS.APP_GET_INFO, () => windowManager.getAppInfo());
    ipcMain.handle(IPC_CHANNELS.APP_GET_INITIAL_STATE, () => windowManager.getInitialState());
    ipcMain.handle(IPC_CHANNELS.APP_SET_THEME, (_event, theme: AppTheme) => {
        if (theme !== 'light' && theme !== 'dark' && theme !== 'system') throw new Error('INVALID_ARGUMENT');
        nativeTheme.themeSource = theme;
        return { theme };
    });
    ipcMain.handle(IPC_CHANNELS.APP_SET_LANGUAGE, (_event, language: AppLanguage) => {
        if (language !== 'ja' && language !== 'en') throw new Error('INVALID_ARGUMENT');
        return windowManager.setLanguage(language);
    });
    ipcMain.handle(IPC_CHANNELS.APP_OPEN_SCREEN_RECORDING_SETTINGS, async () => {
        if (process.platform !== 'darwin') return;
        await shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture');
    });
    ipcMain.handle(IPC_CHANNELS.SETTINGS_SET, (_event, settings: AppSettings) => windowManager.setSettings(settings));
    ipcMain.handle(IPC_CHANNELS.WINDOW_OPEN_SETTINGS, () => windowManager.openSettings());
    ipcMain.handle(IPC_CHANNELS.WINDOW_CLOSE_SETTINGS, () => windowManager.closeSettings());
    ipcMain.handle(IPC_CHANNELS.WINDOW_MINIMIZE, () => windowManager.minimizeApp());
    ipcMain.handle(IPC_CHANNELS.WINDOW_MAXIMIZE_OR_RESTORE, () => windowManager.toggleMaximize());
    ipcMain.handle(IPC_CHANNELS.WINDOW_IS_MAXIMIZED, () => windowManager.getInitialState().settings.window.maximized);
    ipcMain.handle(IPC_CHANNELS.WINDOW_CLOSE, () => windowManager.quitApp());
    ipcMain.handle(IPC_CHANNELS.WINDOW_RESIZE, (_event, bounds: Bounds) => windowManager.resizeSimulation(bounds));
}
