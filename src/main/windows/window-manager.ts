import path from 'path';
import { app, BrowserWindow, nativeTheme, screen } from 'electron';
import {
    IPC_CHANNELS,
    MIN_SIMULATION_HEIGHT,
    MIN_SIMULATION_WIDTH,
    SETTINGS_WINDOW_WIDTH,
} from '../../shared/constants';
import {
    isPointInSimulationControl,
    layoutCombinedBounds,
    selectDisplay,
    splitAcrossDisplays,
    union,
} from '../../shared/geometry';
import type {
    AppInfo,
    AppInitialState,
    AppLanguage,
    AppSettings,
    Bounds,
    DisplaySnapshot,
    NativeStatus,
} from '../../shared/types';
import { hasActiveSimulation, normalizeAppSettings, resolveLanguage } from '../../shared/settings';
import { scheduleStartupCheck } from '../services/updater';
import { NativeEngineController } from '../services/native-engine';
import { SettingsStore } from '../services/settings-store';
import { setMainWindow } from '../utils/console-bridge';

const isDev = process.env.NODE_ENV === 'development' || process.argv.includes('--dev');

function isUsableWindow(window: BrowserWindow | null): window is BrowserWindow {
    return window !== null && !window.isDestroyed();
}

function toDisplaySnapshot(display: Electron.Display): DisplaySnapshot {
    return {
        id: String(display.id),
        bounds: display.bounds,
        workArea: display.workArea,
        scaleFactor: display.scaleFactor,
        rotation: display.rotation,
        internal: display.internal,
    };
}

export class WindowManager {
    private simulationWindow: BrowserWindow | null = null;
    private settingsWindow: BrowserWindow | null = null;
    private settings: AppSettings;
    private applyingLayout = false;
    private geometryTimer: NodeJS.Timeout | null = null;
    private persistTimer: NodeJS.Timeout | null = null;
    private inputRoutingTimer: NodeJS.Timeout | null = null;
    private mouseEventsIgnored: boolean | null = null;
    private screenRecordingDenied = false;
    private quitting = false;

    constructor(
        initialSettings: AppSettings,
        private readonly store: SettingsStore,
        private readonly nativeEngine: NativeEngineController
    ) {
        this.settings = normalizeAppSettings(initialSettings);
        this.nativeEngine.on('status', (status: NativeStatus) => {
            if (status.errorCode === 'PERMISSION_DENIED') this.screenRecordingDenied = true;
            this.broadcast(IPC_CHANNELS.NATIVE_STATUS_CHANGED, status);
        });
    }

    async create(): Promise<void> {
        const display =
            selectDisplay(this.settings.window.simulationBounds, this.getDisplays()) ??
            toDisplaySnapshot(screen.getPrimaryDisplay());
        const requestedCombined = this.settings.window.settingsOpen
            ? {
                  ...this.settings.window.simulationBounds,
                  width: this.settings.window.simulationBounds.width + SETTINGS_WINDOW_WIDTH,
              }
            : this.settings.window.simulationBounds;
        const initialLayout = layoutCombinedBounds(
            this.settings.window.maximized ? display.workArea : requestedCombined,
            this.settings.window.settingsOpen,
            display.workArea
        );

        this.simulationWindow = this.createSimulationWindow(initialLayout.simulation);
        setMainWindow(this.simulationWindow);
        this.settingsWindow = this.createSettingsWindow(
            initialLayout.settings ?? {
                x: initialLayout.simulation.x + initialLayout.simulation.width,
                y: initialLayout.simulation.y,
                width: SETTINGS_WINDOW_WIDTH,
                height: initialLayout.simulation.height,
            }
        );
        this.settings.window.simulationBounds = initialLayout.simulation;
        this.settings.window.displayId = display.id;

        this.registerWindowEvents();
        this.startSimulationInputRouting();
        this.loadRenderer(this.simulationWindow, 'simulation');
        this.loadRenderer(this.settingsWindow, 'settings');
        scheduleStartupCheck(this.simulationWindow);

        let readyCount = 0;
        const showWhenReady = () => {
            readyCount += 1;
            if (readyCount !== 2 || !this.simulationWindow || !this.settingsWindow) return;
            this.simulationWindow.showInactive();
            if (this.settings.window.settingsOpen) this.settingsWindow.show();
        };
        this.simulationWindow.once('ready-to-show', showWhenReady);
        this.settingsWindow.once('ready-to-show', showWhenReady);

        await this.nativeEngine.initialize({
            electronVersion: process.versions.electron,
            appVersion: app.getVersion(),
            platform: process.platform,
            architecture: process.arch,
            electronPid: process.pid,
            simulationWindowHandle: this.simulationWindow.getNativeWindowHandle().toString('hex'),
            settings: this.settings,
        });
        await this.syncNativeGeometry();
        await this.syncNativeSettings();
    }

    getAppInfo(): AppInfo {
        return {
            name: app.getName(),
            version: app.getVersion(),
            language: resolveLanguage(this.settings.language, app.getLocale()),
            theme: nativeTheme.shouldUseDarkColors ? 'dark' : 'light',
            os: process.platform as 'win32' | 'darwin' | 'linux',
        };
    }

    getInitialState(): AppInitialState {
        return {
            settings: structuredClone(this.settings),
            displays: this.getDisplays(),
            nativeStatus: this.nativeEngine.getStatus(),
            systemLanguage: resolveLanguage('system', app.getLocale()),
        };
    }

    async setLanguage(language: AppLanguage): Promise<{ language: AppLanguage }> {
        this.settings.language = language;
        await this.store.save(this.settings);
        this.broadcast(IPC_CHANNELS.SETTINGS_CHANGED, this.settings);
        return { language };
    }

    async setSettings(next: AppSettings): Promise<AppSettings> {
        const normalized = normalizeAppSettings(next);
        this.settings = {
            ...this.settings,
            language: normalized.language,
            simulation: normalized.simulation,
        };
        await this.store.save(this.settings);
        this.broadcast(IPC_CHANNELS.SETTINGS_CHANGED, this.settings);
        await this.syncNativeSettings();
        return structuredClone(this.settings);
    }

    async openSettings(): Promise<void> {
        if (
            !isUsableWindow(this.simulationWindow) ||
            !isUsableWindow(this.settingsWindow) ||
            this.settings.window.settingsOpen
        )
            return;
        const simulationBounds = this.simulationWindow.getBounds();
        const display =
            selectDisplay(simulationBounds, this.getDisplays()) ?? toDisplaySnapshot(screen.getPrimaryDisplay());
        const layout = layoutCombinedBounds(simulationBounds, true, display.workArea);
        this.settings.window.settingsOpen = true;
        this.applyLayout(layout.simulation, layout.settings);
        this.settingsWindow.show();
        this.settingsWindow.focus();
        await this.persistAndBroadcast();
    }

    async closeSettings(): Promise<void> {
        if (
            !isUsableWindow(this.simulationWindow) ||
            !isUsableWindow(this.settingsWindow) ||
            !this.settings.window.settingsOpen
        )
            return;
        const combined = union(this.simulationWindow.getBounds(), this.settingsWindow.getBounds());
        const display = selectDisplay(combined, this.getDisplays()) ?? toDisplaySnapshot(screen.getPrimaryDisplay());
        const layout = layoutCombinedBounds(combined, false, display.workArea);
        this.settings.window.settingsOpen = false;
        this.settingsWindow.hide();
        this.applyLayout(layout.simulation, null);
        await this.persistAndBroadcast();
    }

    async toggleMaximize(): Promise<boolean> {
        if (!isUsableWindow(this.simulationWindow)) return false;
        const currentCombined = this.currentCombinedBounds();
        const display =
            selectDisplay(currentCombined, this.getDisplays()) ?? toDisplaySnapshot(screen.getPrimaryDisplay());
        if (this.settings.window.maximized) {
            const restore = this.settings.window.restoreBounds ?? this.settings.window.simulationBounds;
            const restoreDisplay = selectDisplay(restore, this.getDisplays()) ?? display;
            const layout = layoutCombinedBounds(restore, this.settings.window.settingsOpen, restoreDisplay.workArea);
            this.settings.window.maximized = false;
            this.settings.window.restoreBounds = null;
            this.applyLayout(layout.simulation, layout.settings);
        } else {
            this.settings.window.restoreBounds = currentCombined;
            this.settings.window.maximized = true;
            const layout = layoutCombinedBounds(display.workArea, this.settings.window.settingsOpen, display.workArea);
            this.applyLayout(layout.simulation, layout.settings);
        }
        await this.persistAndBroadcast();
        return this.settings.window.maximized;
    }

    async minimizeApp(): Promise<void> {
        if (!isUsableWindow(this.simulationWindow)) return;
        await this.nativeEngine.suspend().catch(error => console.warn('[native] suspend failed:', error));
        this.settingsWindow?.hide();
        this.simulationWindow.minimize();
    }

    async restoreApp(): Promise<void> {
        if (!isUsableWindow(this.simulationWindow)) return;
        if (this.simulationWindow.isMinimized()) this.simulationWindow.restore();
        this.simulationWindow.showInactive();
        if (this.settings.window.settingsOpen) this.settingsWindow?.show();
        if (hasActiveSimulation(this.settings.simulation)) {
            if (this.screenRecordingDenied) return;
            await this.nativeEngine.resume().catch(error => this.warnNativeUnlessPermissionDenied('resume', error));
        }
    }

    resizeSimulation(requested: Bounds): Bounds {
        if (!isUsableWindow(this.simulationWindow) || this.settings.window.maximized) {
            return isUsableWindow(this.simulationWindow) ? this.simulationWindow.getBounds() : requested;
        }
        const current = this.simulationWindow.getBounds();
        const display = selectDisplay(current, this.getDisplays()) ?? toDisplaySnapshot(screen.getPrimaryDisplay());
        const reservedSettingsWidth = this.settings.window.settingsOpen ? SETTINGS_WINDOW_WIDTH : 0;
        const maximumWidth = Math.max(
            MIN_SIMULATION_WIDTH,
            display.workArea.x + display.workArea.width - current.x - reservedSettingsWidth
        );
        const maximumHeight = Math.max(MIN_SIMULATION_HEIGHT, display.workArea.y + display.workArea.height - current.y);
        const next = {
            x: current.x,
            y: current.y,
            width: Math.min(maximumWidth, Math.max(MIN_SIMULATION_WIDTH, Math.round(requested.width))),
            height: Math.min(maximumHeight, Math.max(MIN_SIMULATION_HEIGHT, Math.round(requested.height))),
        };
        this.applyingLayout = true;
        this.simulationWindow.setBounds(next);
        if (this.settings.window.settingsOpen && this.settingsWindow) {
            const settingsBounds = this.settingsWindow.getBounds();
            this.settingsWindow.setBounds({
                x: next.x + next.width,
                y: next.y,
                width: settingsBounds.width,
                height: next.height,
            });
        }
        this.applyingLayout = false;
        this.captureWindowState();
        return next;
    }

    async quitApp(): Promise<void> {
        if (this.quitting) return;
        this.quitting = true;
        this.stopSimulationInputRouting();
        this.clearScheduledWindowWork();
        this.captureWindowState();
        await this.store.save(this.settings).catch(error => console.warn('[settings] final save failed:', error));
        await this.nativeEngine.shutdown();
        setMainWindow(null);
        if (isUsableWindow(this.settingsWindow)) this.settingsWindow.destroy();
        if (isUsableWindow(this.simulationWindow)) this.simulationWindow.destroy();
        app.quit();
    }

    async prepareForUpdateInstall(): Promise<void> {
        this.stopSimulationInputRouting();
        this.captureWindowState();
        this.clearScheduledWindowWork();
        await this.store.save(this.settings).catch(error => console.warn('[settings] final save failed:', error));
        await this.nativeEngine.shutdown();
    }

    isQuitting(): boolean {
        return this.quitting;
    }

    private createSimulationWindow(bounds: Bounds): BrowserWindow {
        const window = new BrowserWindow({
            ...bounds,
            minWidth: MIN_SIMULATION_WIDTH,
            minHeight: MIN_SIMULATION_HEIGHT,
            frame: false,
            transparent: true,
            backgroundColor: '#00000000',
            hasShadow: false,
            resizable: false,
            show: false,
            alwaysOnTop: true,
            title: 'Accessibility Lens',
            webPreferences: {
                preload: path.join(__dirname, '../../preload/index.js'),
                contextIsolation: true,
                nodeIntegration: false,
                sandbox: true,
                backgroundThrottling: false,
            },
        });
        window.setAlwaysOnTop(true, 'floating');
        window.setContentProtection(true);
        return window;
    }

    private createSettingsWindow(bounds: Bounds): BrowserWindow {
        const window = new BrowserWindow({
            ...bounds,
            minWidth: SETTINGS_WINDOW_WIDTH,
            minHeight: MIN_SIMULATION_HEIGHT,
            frame: false,
            show: false,
            resizable: false,
            maximizable: false,
            minimizable: false,
            alwaysOnTop: true,
            title: 'Accessibility Lens Settings',
            webPreferences: {
                preload: path.join(__dirname, '../../preload/index.js'),
                contextIsolation: true,
                nodeIntegration: false,
                sandbox: true,
            },
        });
        window.setAlwaysOnTop(true, 'floating');
        window.setContentProtection(true);
        return window;
    }

    private loadRenderer(window: BrowserWindow, kind: 'simulation' | 'settings'): void {
        if (isDev) {
            void window.loadURL(`http://localhost:3001/?window=${kind}`);
            if (kind === 'simulation') {
                try {
                    window.webContents.openDevTools({ mode: 'detach' });
                } catch {
                    // DevTools availability depends on the Electron runtime environment.
                }
            }
            window.webContents.on('before-input-event', (event, input) => {
                const isPlatformShortcut =
                    input.key?.toLowerCase() === 'i' &&
                    (process.platform === 'darwin' ? input.meta && input.alt : input.control && input.shift);
                const isToggleCombo = isPlatformShortcut || input.key === 'F12';
                if (!isToggleCombo) return;
                event.preventDefault();
                window.webContents.toggleDevTools();
            });
        } else {
            void window.loadFile(path.join(__dirname, '../../renderer/index.html'), { query: { window: kind } });
        }
    }

    private registerWindowEvents(): void {
        if (!this.simulationWindow || !this.settingsWindow) return;
        this.simulationWindow.on('move', () => this.handleSimulationGeometry());
        this.simulationWindow.on('resize', () => this.handleSimulationGeometry());
        this.simulationWindow.on('restore', () => void this.restoreApp());
        this.simulationWindow.on('close', event => {
            if (this.quitting) return;
            event.preventDefault();
            void this.quitApp();
        });
        this.settingsWindow.on('close', event => {
            if (this.quitting) return;
            event.preventDefault();
            void this.closeSettings();
        });

        const handleDisplayChange = () => this.reconcileDisplays();
        screen.on('display-added', handleDisplayChange);
        screen.on('display-removed', handleDisplayChange);
        screen.on('display-metrics-changed', handleDisplayChange);
    }

    private startSimulationInputRouting(): void {
        if (this.inputRoutingTimer) return;
        const update = () => {
            const window = this.simulationWindow;
            if (!window || window.isDestroyed()) return;
            const acceptsInput =
                window.isVisible() &&
                !window.isMinimized() &&
                isPointInSimulationControl(screen.getCursorScreenPoint(), window.getBounds());
            const ignore = !acceptsInput;
            if (this.mouseEventsIgnored === ignore) return;
            this.mouseEventsIgnored = ignore;
            window.setIgnoreMouseEvents(ignore);
        };
        update();
        this.inputRoutingTimer = setInterval(update, 16);
    }

    private stopSimulationInputRouting(): void {
        if (this.inputRoutingTimer) clearInterval(this.inputRoutingTimer);
        this.inputRoutingTimer = null;
        this.mouseEventsIgnored = null;
    }

    private handleSimulationGeometry(): void {
        if (this.quitting || this.applyingLayout || !isUsableWindow(this.simulationWindow)) return;
        if (this.settings.window.settingsOpen && this.settingsWindow) {
            const simulation = this.simulationWindow.getBounds();
            const settings = this.settingsWindow.getBounds();
            this.applyingLayout = true;
            this.settingsWindow.setBounds({
                x: simulation.x + simulation.width,
                y: simulation.y,
                width: settings.width,
                height: simulation.height,
            });
            this.applyingLayout = false;
        }
        this.captureWindowState();
    }

    private captureWindowState(): void {
        if (!isUsableWindow(this.simulationWindow)) return;
        const bounds = this.simulationWindow.getBounds();
        this.settings.window.simulationBounds = bounds;
        this.settings.window.displayId = selectDisplay(bounds, this.getDisplays())?.id ?? null;
        if (this.quitting) return;
        this.scheduleGeometrySync();
        if (this.persistTimer) clearTimeout(this.persistTimer);
        this.persistTimer = setTimeout(() => {
            this.persistTimer = null;
            void this.persistAndBroadcast().catch(error => console.warn('[settings] save failed:', error));
        }, 150);
    }

    private currentCombinedBounds(): Bounds {
        if (!isUsableWindow(this.simulationWindow)) return this.settings.window.simulationBounds;
        if (this.settings.window.settingsOpen && isUsableWindow(this.settingsWindow)) {
            return union(this.simulationWindow.getBounds(), this.settingsWindow.getBounds());
        }
        return this.simulationWindow.getBounds();
    }

    private applyLayout(simulation: Bounds, settings: Bounds | null): void {
        if (!isUsableWindow(this.simulationWindow)) return;
        this.applyingLayout = true;
        this.simulationWindow.setBounds(simulation);
        if (settings && isUsableWindow(this.settingsWindow)) this.settingsWindow.setBounds(settings);
        this.applyingLayout = false;
        this.captureWindowState();
    }

    private reconcileDisplays(): void {
        if (this.quitting || !isUsableWindow(this.simulationWindow)) return;
        const combined = this.currentCombinedBounds();
        const display = selectDisplay(combined, this.getDisplays()) ?? toDisplaySnapshot(screen.getPrimaryDisplay());
        const layout = layoutCombinedBounds(
            this.settings.window.maximized ? display.workArea : combined,
            this.settings.window.settingsOpen,
            display.workArea
        );
        this.applyLayout(layout.simulation, layout.settings);
        void this.persistAndBroadcast();
    }

    private getDisplays(): DisplaySnapshot[] {
        return screen.getAllDisplays().map(toDisplaySnapshot);
    }

    private scheduleGeometrySync(): void {
        if (this.quitting || this.geometryTimer) return;
        this.geometryTimer = setTimeout(() => {
            this.geometryTimer = null;
            void this.syncNativeGeometry();
        }, 16);
    }

    private async syncNativeGeometry(): Promise<void> {
        const window = this.simulationWindow;
        if (this.quitting || !isUsableWindow(window)) return;
        const bounds = window.getBounds();
        const displays = this.getDisplays();
        const display = selectDisplay(bounds, displays);
        if (!display) return;
        try {
            await this.nativeEngine.setGeometry(display, {
                logicalBounds: bounds,
                regions: splitAcrossDisplays(
                    bounds,
                    displays,
                    process.platform === 'win32' ? point => screen.dipToScreenPoint(point) : undefined
                ),
            });
        } catch (error) {
            console.warn('[native] geometry update failed:', error);
        }
    }

    private async syncNativeSettings(): Promise<void> {
        try {
            await this.nativeEngine.applySettings(this.settings);
            if (hasActiveSimulation(this.settings.simulation)) {
                if (this.screenRecordingDenied) return;
                await this.nativeEngine.start();
            } else {
                await this.nativeEngine.stop();
            }
        } catch (error) {
            this.warnNativeUnlessPermissionDenied('settings update', error);
        }
    }

    private warnNativeUnlessPermissionDenied(operation: string, error: unknown): void {
        if (this.nativeEngine.getStatus().errorCode !== 'PERMISSION_DENIED') {
            console.warn(`[native] ${operation} failed:`, error);
        }
    }

    private async persistAndBroadcast(): Promise<void> {
        await this.store.save(this.settings);
        this.broadcast(IPC_CHANNELS.SETTINGS_CHANGED, this.settings);
    }

    private clearScheduledWindowWork(): void {
        if (this.geometryTimer) clearTimeout(this.geometryTimer);
        if (this.persistTimer) clearTimeout(this.persistTimer);
        this.geometryTimer = null;
        this.persistTimer = null;
    }

    private broadcast(channel: string, payload: unknown): void {
        for (const window of [this.simulationWindow, this.settingsWindow]) {
            if (window && !window.isDestroyed()) window.webContents.send(channel, payload);
        }
    }
}
