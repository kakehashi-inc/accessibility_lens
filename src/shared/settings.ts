import type {
    AppLanguagePreference,
    AppSettings,
    Bounds,
    ColorVisionPresetId,
    ColorVisionSimulationId,
    LowVisionPresetId,
    SimulationSettings,
    VisualFieldMode,
    VisualFieldPresetId,
    VisualParameters,
} from './types';
import {
    EMPTY_LOW_VISION_PARAMETERS,
    hasLowVisionEffect,
    LOW_VISION_PRESETS,
    lowVisionParametersForPreset,
} from './low-vision-presets';
import { colorVisionParametersForPreset } from './color-vision-presets';
import { matchesVisualFieldPreset, VISUAL_FIELD_PRESETS, visualFieldParametersForPreset } from './visual-field-presets';

export const SETTINGS_SCHEMA_VERSION = 4;

export const DEFAULT_VISUAL_PARAMETERS: VisualParameters = {
    ...EMPTY_LOW_VISION_PARAMETERS,
    visualField: visualFieldParametersForPreset('none'),
};

export const DEFAULT_SIMULATION_SETTINGS: SimulationSettings = {
    colorVisionPreset: 'none',
    colorVision: 'none',
    severity: 0.6,
    lowVisionPreset: 'none',
    visual: DEFAULT_VISUAL_PARAMETERS,
};

export const DEFAULT_SETTINGS: AppSettings = {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    language: 'system',
    window: {
        simulationBounds: { x: 120, y: 100, width: 920, height: 620 },
        settingsOpen: false,
        maximized: false,
        restoreBounds: null,
        displayId: null,
    },
    simulation: DEFAULT_SIMULATION_SETTINGS,
};

const COLOR_VISION_IDS = new Set<ColorVisionSimulationId>([
    'none',
    'protanomaly',
    'protanopia',
    'deuteranomaly',
    'deuteranopia',
    'tritanomaly',
    'tritanopia',
    'achromatopsia',
    'rod-monochromacy',
    'cone-monochromacy',
    'blue-cone-monochromacy',
]);
const COLOR_VISION_PRESET_IDS = new Set<ColorVisionPresetId>([...COLOR_VISION_IDS, 'custom']);

const VISUAL_FIELD_MODES = new Set<VisualFieldMode>(['none', 'tunnel', 'peripheral-loss', 'central-loss', 'scotoma']);
const VISUAL_FIELD_PRESET_IDS = new Set<VisualFieldPresetId>([
    'none',
    'tunnel',
    'peripheral-loss',
    'central-loss',
    'scotoma',
    'custom',
]);
const LOW_VISION_PRESET_IDS = new Set<LowVisionPresetId>([
    'none',
    'reduced-acuity-mild',
    'reduced-acuity-moderate',
    'reduced-acuity-severe',
    'reduced-contrast',
    'glare-sensitivity',
    'cataract-oriented',
    'custom',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finite(value: unknown, fallback: number, min: number, max: number): number {
    return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function normalizeBounds(value: unknown, fallback: Bounds): Bounds {
    if (!isRecord(value)) return { ...fallback };
    return {
        x: finite(value.x, fallback.x, -100_000, 100_000),
        y: finite(value.y, fallback.y, -100_000, 100_000),
        width: finite(value.width, fallback.width, 320, 16_384),
        height: finite(value.height, fallback.height, 240, 16_384),
    };
}

function normalizeLanguage(value: unknown): AppLanguagePreference {
    return value === 'ja' || value === 'en' || value === 'system' ? value : DEFAULT_SETTINGS.language;
}

function normalizeVisual(value: unknown): VisualParameters {
    const record = isRecord(value) ? value : {};
    const field = isRecord(record.visualField) ? record.visualField : {};
    const normalizedField: VisualParameters['visualField'] = {
        preset: 'custom',
        mode:
            typeof field.mode === 'string' && VISUAL_FIELD_MODES.has(field.mode as VisualFieldMode)
                ? (field.mode as VisualFieldMode)
                : 'none',
        size: finite(field.size, DEFAULT_VISUAL_PARAMETERS.visualField.size, 0.05, 1),
        opacity: finite(field.opacity, DEFAULT_VISUAL_PARAMETERS.visualField.opacity, 0, 1),
        feather: finite(field.feather, DEFAULT_VISUAL_PARAMETERS.visualField.feather, 0.01, 0.5),
        centerX: finite(field.centerX, 0.5, 0, 1),
        centerY: finite(field.centerY, 0.5, 0, 1),
    };
    const visualFieldPreset = normalizeVisualFieldPreset(field.preset, normalizedField);
    return {
        blurRadius: finite(record.blurRadius, 0, 0, 24),
        contrastReduction: finite(record.contrastReduction, 0, 0, 1),
        brightnessReduction: finite(record.brightnessReduction, 0, 0, 1),
        saturationReduction: finite(record.saturationReduction, 0, 0, 1),
        glare: finite(record.glare, 0, 0, 1),
        cataract: finite(record.cataract, 0, 0, 1),
        visualField:
            visualFieldPreset === 'custom'
                ? { ...normalizedField, preset: 'custom' }
                : visualFieldParametersForPreset(visualFieldPreset),
    };
}

function normalizeVisualFieldPreset(value: unknown, field: VisualParameters['visualField']): VisualFieldPresetId {
    if (typeof value === 'string' && VISUAL_FIELD_PRESET_IDS.has(value as VisualFieldPresetId)) {
        return value as VisualFieldPresetId;
    }
    for (const preset of Object.keys(VISUAL_FIELD_PRESETS) as Array<Exclude<VisualFieldPresetId, 'custom'>>) {
        if (matchesVisualFieldPreset(field, preset)) return preset;
    }
    return field.mode === 'none' ? 'none' : 'custom';
}

function matchesLowVisionPreset(visual: VisualParameters, preset: Exclude<LowVisionPresetId, 'custom'>): boolean {
    const expected = LOW_VISION_PRESETS[preset];
    return (Object.keys(expected) as Array<keyof typeof expected>).every(key => visual[key] === expected[key]);
}

function normalizeLowVisionPreset(value: unknown, visual: VisualParameters): LowVisionPresetId {
    if (typeof value === 'string' && LOW_VISION_PRESET_IDS.has(value as LowVisionPresetId)) {
        return value as LowVisionPresetId;
    }
    for (const preset of LOW_VISION_PRESET_IDS) {
        if (preset !== 'custom' && matchesLowVisionPreset(visual, preset)) return preset;
    }
    return hasLowVisionEffect(visual) ? 'custom' : 'none';
}

export function normalizeAppSettings(value: unknown): AppSettings {
    const record = isRecord(value) ? value : {};
    const windowValue = isRecord(record.window) ? record.window : {};
    const simulationValue = isRecord(record.simulation) ? record.simulation : {};
    const colorVision =
        typeof simulationValue.colorVision === 'string' &&
        COLOR_VISION_IDS.has(simulationValue.colorVision as ColorVisionSimulationId)
            ? (simulationValue.colorVision as ColorVisionSimulationId)
            : DEFAULT_SIMULATION_SETTINGS.colorVision;
    const savedColorVisionPreset =
        typeof simulationValue.colorVisionPreset === 'string' &&
        COLOR_VISION_PRESET_IDS.has(simulationValue.colorVisionPreset as ColorVisionPresetId)
            ? (simulationValue.colorVisionPreset as ColorVisionPresetId)
            : colorVision === 'none'
              ? 'none'
              : 'custom';
    const colorVisionPreset =
        savedColorVisionPreset === 'none' && colorVision !== 'none' ? 'custom' : savedColorVisionPreset;
    const normalizedColorVision =
        colorVisionPreset === 'custom'
            ? { colorVision, severity: finite(simulationValue.severity, DEFAULT_SIMULATION_SETTINGS.severity, 0, 1) }
            : colorVisionParametersForPreset(colorVisionPreset);

    const visual = normalizeVisual(simulationValue.visual);
    const lowVisionPreset = normalizeLowVisionPreset(simulationValue.lowVisionPreset, visual);
    const normalizedVisual =
        lowVisionPreset === 'custom'
            ? visual
            : {
                  ...visual,
                  ...lowVisionParametersForPreset(lowVisionPreset),
              };

    return {
        schemaVersion: SETTINGS_SCHEMA_VERSION,
        language: normalizeLanguage(record.language),
        window: {
            simulationBounds: normalizeBounds(windowValue.simulationBounds, DEFAULT_SETTINGS.window.simulationBounds),
            settingsOpen: typeof windowValue.settingsOpen === 'boolean' ? windowValue.settingsOpen : false,
            maximized: typeof windowValue.maximized === 'boolean' ? windowValue.maximized : false,
            restoreBounds: windowValue.restoreBounds
                ? normalizeBounds(windowValue.restoreBounds, DEFAULT_SETTINGS.window.simulationBounds)
                : null,
            displayId: typeof windowValue.displayId === 'string' ? windowValue.displayId : null,
        },
        simulation: {
            colorVisionPreset,
            colorVision: normalizedColorVision.colorVision,
            severity: normalizedColorVision.severity,
            lowVisionPreset,
            visual: normalizedVisual,
        },
    };
}

export function hasActiveSimulation(settings: SimulationSettings): boolean {
    return (
        settings.colorVision !== 'none' ||
        hasLowVisionEffect(settings.visual) ||
        settings.visual.visualField.mode !== 'none'
    );
}

export function resolveLanguage(preference: AppLanguagePreference, systemLocale: string): 'ja' | 'en' {
    if (preference === 'ja' || preference === 'en') return preference;
    return systemLocale.toLowerCase().startsWith('ja') ? 'ja' : 'en';
}
