import { app } from 'electron';
import { registerIpcHandlers } from './ipc';
import { NativeEngineController } from './services/native-engine';
import { SettingsStore } from './services/settings-store';
import { initializeUpdater, isInstallingUpdate, setBeforeUpdateInstall } from './services/updater';
import { WindowManager } from './windows/window-manager';
import { setupConsoleBridge } from './utils/console-bridge';

let windowManager: WindowManager | null = null;

app.setName('Accessibility Lens');

app.whenReady().then(async () => {
    setupConsoleBridge();
    initializeUpdater();
    const store = new SettingsStore();
    const settings = await store.load();
    windowManager = new WindowManager(settings, store, new NativeEngineController());
    setBeforeUpdateInstall(() => windowManager?.prepareForUpdateInstall() ?? Promise.resolve());
    registerIpcHandlers(windowManager);
    await windowManager.create();
});

app.on('before-quit', event => {
    if (isInstallingUpdate() || windowManager?.isQuitting()) return;
    event.preventDefault();
    void windowManager?.quitApp();
});

app.on('window-all-closed', () => {
    if (isInstallingUpdate() || windowManager?.isQuitting()) return;
    void windowManager?.quitApp();
});

app.on('activate', () => {
    void windowManager?.restoreApp();
});
