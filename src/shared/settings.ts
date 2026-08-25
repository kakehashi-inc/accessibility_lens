import type {
    AppLanguagePreference,
    AppSettings,
    Bounds,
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
import { colorVisionParametersForPreset, isAdjustableColorVision } from './color-vision-presets';
import { matchesVisualFieldPreset, VISUAL_FIELD_PRESETS, visualFieldParametersForPreset } from './visual-field-presets';

export const SETTINGS_SCHEMA_VERSION = 5;

export const DEFAULT_VISUAL_PARAMETERS: VisualParameters = {
    ...EMPTY_LOW_VISION_PARAMETERS,
    visualField: visualFieldParametersForPreset('none'),
};

export const DEFAULT_SIMULATION_SETTINGS: SimulationSettings = {
    colorVision: 'none',
    severity: 0,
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
    'glaucoma-oriented',
    'age-related-macular-degeneration-oriented',
    'retinitis-pigmentosa-oriented',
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

function anomalousColorVisionFor(simulationId: ColorVisionSimulationId): ColorVisionSimulationId {
    switch (simulationId) {
        case 'protanopia':
            return 'protanomaly';
        case 'deuteranopia':
            return 'deuteranomaly';
        case 'tritanopia':
            return 'tritanomaly';
        default:
            return simulationId;
    }
}

function dichromaticColorVisionFor(simulationId: ColorVisionSimulationId): ColorVisionSimulationId {
    switch (simulationId) {
        case 'protanomaly':
            return 'protanopia';
        case 'deuteranomaly':
            return 'deuteranopia';
        case 'tritanomaly':
            return 'tritanopia';
        default:
            return simulationId;
    }
}

function normalizeColorVision(
    simulationValue: Record<string, unknown>,
    currentSchema: boolean
): {
    colorVision: ColorVisionSimulationId;
    severity: number;
} {
    const savedColorVision =
        typeof simulationValue.colorVision === 'string' &&
        COLOR_VISION_IDS.has(simulationValue.colorVision as ColorVisionSimulationId)
            ? (simulationValue.colorVision as ColorVisionSimulationId)
            : DEFAULT_SIMULATION_SETTINGS.colorVision;
    const legacyPreset =
        typeof simulationValue.colorVisionPreset === 'string' &&
        COLOR_VISION_IDS.has(simulationValue.colorVisionPreset as ColorVisionSimulationId)
            ? (simulationValue.colorVisionPreset as ColorVisionSimulationId)
            : null;

    if (legacyPreset !== null) return colorVisionParametersForPreset(legacyPreset);
    if (savedColorVision === 'none') return colorVisionParametersForPreset('none');

    const defaultSeverity = colorVisionParametersForPreset(savedColorVision).severity;
    const severity = finite(simulationValue.severity, defaultSeverity, 0, 1);
    if (currentSchema) {
        return isAdjustableColorVision(savedColorVision)
            ? { colorVision: savedColorVision, severity: Math.min(0.99, Math.max(0.01, severity)) }
            : colorVisionParametersForPreset(savedColorVision);
    }

    const adjustableModel = anomalousColorVisionFor(savedColorVision);
    if (isAdjustableColorVision(adjustableModel)) {
        if (severity <= 0) return colorVisionParametersForPreset('none');
        if (severity >= 1) return colorVisionParametersForPreset(dichromaticColorVisionFor(adjustableModel));
        return { colorVision: adjustableModel, severity };
    }

    return colorVisionParametersForPreset(savedColorVision);
}

export function normalizeAppSettings(value: unknown): AppSettings {
    const record = isRecord(value) ? value : {};
    const windowValue = isRecord(record.window) ? record.window : {};
    const simulationValue = isRecord(record.simulation) ? record.simulation : {};
    const normalizedColorVision = normalizeColorVision(
        simulationValue,
        typeof record.schemaVersion === 'number' && record.schemaVersion >= SETTINGS_SCHEMA_VERSION
    );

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
