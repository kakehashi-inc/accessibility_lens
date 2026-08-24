import type {
    AppInfo,
    AppInitialState,
    AppLanguage,
    AppSettings,
    AppTheme,
    Bounds,
    NativeStatus,
    UpdateState,
} from './types';

// IPC APIの型定義
export type IpcApi = {
    // アプリ情報・設定
    getAppInfo(): Promise<AppInfo>;
    getInitialState(): Promise<AppInitialState>;
    setTheme(theme: AppTheme): Promise<{ theme: AppTheme }>;
    setLanguage(language: AppLanguage): Promise<{ language: AppLanguage }>;
    openScreenRecordingSettings(): Promise<void>;
    setSettings(settings: AppSettings): Promise<AppSettings>;
    onSettingsChanged(listener: (settings: AppSettings) => void): () => void;
    // ウィンドウ制御
    openSettings(): Promise<void>;
    closeSettings(): Promise<void>;
    minimize(): Promise<void>;
    maximizeOrRestore(): Promise<boolean>;
    isMaximized(): Promise<boolean>;
    close(): Promise<void>;
    resizeSimulation(bounds: Bounds): Promise<Bounds>;
    onNativeStatusChanged(listener: (status: NativeStatus) => void): () => void;
    // 自動アップデート (electron-updater)
    updater: {
        // 起動時の状態を取得 (UI 初期化に利用)
        getState(): Promise<UpdateState>;
        // GitHub Releases に新しいバージョンがあるかチェック (ダウンロードはしない)
        check(): Promise<UpdateState>;
        // 利用可能なアップデートのダウンロードを開始
        download(): Promise<UpdateState>;
        // ダウンロード済みのアップデートを適用してアプリを再起動
        quitAndInstall(): Promise<void>;
        // アップデート状態の変化を購読 (戻り値は購読解除関数)
        onStateChanged(listener: (state: UpdateState) => void): () => void;
    };
};

declare global {
    interface Window {
        accessibility_lens: IpcApi;
    }
}
