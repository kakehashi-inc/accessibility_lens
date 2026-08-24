// プラットフォーム識別子
export type PlatformId = 'win32' | 'darwin' | 'linux';

// アプリのテーマ設定
export type AppTheme = 'light' | 'dark' | 'system';

// アプリの言語設定
export type AppLanguage = 'ja' | 'en';

export type AppLanguagePreference = 'system' | AppLanguage;

export type Bounds = {
    x: number;
    y: number;
    width: number;
    height: number;
};

export type DisplaySnapshot = {
    id: string;
    bounds: Bounds;
    workArea: Bounds;
    scaleFactor: number;
    rotation: number;
    internal: boolean;
};

export type DisplayRegion = {
    displayId: string;
    scaleFactor: number;
    logicalBounds: Bounds;
    physicalBounds: Bounds;
    physicalScreenBounds: Bounds;
    outputBounds: Bounds;
};

export type ColorVisionSimulationId =
    | 'none'
    | 'protanomaly'
    | 'protanopia'
    | 'deuteranomaly'
    | 'deuteranopia'
    | 'tritanomaly'
    | 'tritanopia'
    | 'achromatopsia'
    | 'rod-monochromacy'
    | 'cone-monochromacy'
    | 'blue-cone-monochromacy';

export type ColorVisionPresetId = ColorVisionSimulationId | 'custom';

export type VisualFieldMode = 'none' | 'tunnel' | 'peripheral-loss' | 'central-loss' | 'scotoma';

export type VisualFieldPresetId = VisualFieldMode | 'custom';

export type LowVisionPresetId =
    | 'none'
    | 'reduced-acuity-mild'
    | 'reduced-acuity-moderate'
    | 'reduced-acuity-severe'
    | 'reduced-contrast'
    | 'glare-sensitivity'
    | 'cataract-oriented'
    | 'custom';

export type VisualParameters = {
    blurRadius: number;
    contrastReduction: number;
    brightnessReduction: number;
    saturationReduction: number;
    glare: number;
    cataract: number;
    visualField: {
        preset: VisualFieldPresetId;
        mode: VisualFieldMode;
        size: number;
        opacity: number;
        feather: number;
        centerX: number;
        centerY: number;
    };
};

export type SimulationSettings = {
    colorVisionPreset: ColorVisionPresetId;
    colorVision: ColorVisionSimulationId;
    severity: number;
    lowVisionPreset: LowVisionPresetId;
    visual: VisualParameters;
};

export type WindowSettings = {
    simulationBounds: Bounds;
    settingsOpen: boolean;
    maximized: boolean;
    restoreBounds: Bounds | null;
    displayId: string | null;
};

export type AppSettings = {
    schemaVersion: number;
    language: AppLanguagePreference;
    window: WindowSettings;
    simulation: SimulationSettings;
};

export type NativeEngineState = 'unavailable' | 'starting' | 'ready' | 'running' | 'suspended' | 'stopped' | 'error';

export type NativeErrorCode =
    | 'NATIVE_NOT_FOUND'
    | 'PROTOCOL_MISMATCH'
    | 'UNSUPPORTED_ARCHITECTURE'
    | 'PERMISSION_DENIED'
    | 'CAPTURE_INITIALIZATION_FAILED'
    | 'GPU_INITIALIZATION_FAILED'
    | 'DEVICE_LOST'
    | 'DISPLAY_DISCONNECTED'
    | 'CAPTURE_STOPPED'
    | 'INVALID_ARGUMENT'
    | 'INVALID_STATE'
    | 'INTERNAL_ERROR';

export type NativeStatus = {
    state: NativeEngineState;
    version?: string;
    captureApi?: string;
    gpuApi?: string;
    permissionGranted?: boolean;
    errorCode?: NativeErrorCode;
    captureFps?: number;
    presentationFps?: number;
    latencyMs?: number;
    droppedFrames?: number;
};

// アプリ情報
export type AppInfo = {
    name: string;
    version: string;
    language: AppLanguage;
    theme: AppTheme;
    os: PlatformId;
};

export type AppInitialState = {
    settings: AppSettings;
    displays: DisplaySnapshot[];
    nativeStatus: NativeStatus;
    systemLanguage: AppLanguage;
};

// 自動アップデートの状態
export type UpdateStatus = 'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error';

// 自動アップデートの状態ペイロード
export type UpdateState = {
    status: UpdateStatus;
    // リモート上で公開されている最新バージョン (取得済みの場合)
    version?: string;
    // ダウンロード進捗 (0-100)
    progress?: number;
    // 直近のエラーメッセージ (status='error' 時のみ)
    error?: string;
};
