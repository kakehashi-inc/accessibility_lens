import type { VisualFieldPresetId, VisualParameters } from './types';

export type VisualFieldParameters = VisualParameters['visualField'];
export type NamedVisualFieldPresetId = Exclude<VisualFieldPresetId, 'custom'>;

export const VISUAL_FIELD_PRESETS: Readonly<Record<NamedVisualFieldPresetId, Readonly<VisualFieldParameters>>> = {
    none: {
        preset: 'none',
        mode: 'none',
        size: 0.48,
        opacity: 0.9,
        feather: 0.12,
        centerX: 0.5,
        centerY: 0.5,
    },
    tunnel: {
        preset: 'tunnel',
        mode: 'tunnel',
        size: 0.42,
        opacity: 0.9,
        feather: 0.1,
        centerX: 0.5,
        centerY: 0.5,
    },
    'peripheral-loss': {
        preset: 'peripheral-loss',
        mode: 'peripheral-loss',
        size: 0.48,
        opacity: 0.8,
        feather: 0.12,
        centerX: 0.5,
        centerY: 0.5,
    },
    'central-loss': {
        preset: 'central-loss',
        mode: 'central-loss',
        size: 0.22,
        opacity: 0.9,
        feather: 0.08,
        centerX: 0.5,
        centerY: 0.5,
    },
    scotoma: {
        preset: 'scotoma',
        mode: 'scotoma',
        size: 0.12,
        opacity: 0.95,
        feather: 0.05,
        centerX: 0.5,
        centerY: 0.5,
    },
};

export function visualFieldParametersForPreset(preset: NamedVisualFieldPresetId): VisualFieldParameters {
    return { ...VISUAL_FIELD_PRESETS[preset] };
}

export function matchesVisualFieldPreset(field: VisualFieldParameters, preset: NamedVisualFieldPresetId): boolean {
    const expected = VISUAL_FIELD_PRESETS[preset];
    return (
        field.mode === expected.mode &&
        field.size === expected.size &&
        field.opacity === expected.opacity &&
        field.feather === expected.feather &&
        field.centerX === expected.centerX &&
        field.centerY === expected.centerY
    );
}
