import type { LowVisionPresetId, VisualParameters } from './types';

export type LowVisionParameters = Omit<VisualParameters, 'visualField'>;

export const EMPTY_LOW_VISION_PARAMETERS: LowVisionParameters = {
    blurRadius: 0,
    contrastReduction: 0,
    brightnessReduction: 0,
    saturationReduction: 0,
    glare: 0,
    cataract: 0,
};

export const LOW_VISION_PRESETS: Readonly<Record<Exclude<LowVisionPresetId, 'custom'>, Readonly<LowVisionParameters>>> =
    {
        none: EMPTY_LOW_VISION_PARAMETERS,
        'reduced-acuity-mild': {
            ...EMPTY_LOW_VISION_PARAMETERS,
            blurRadius: 2,
        },
        'reduced-acuity-moderate': {
            ...EMPTY_LOW_VISION_PARAMETERS,
            blurRadius: 5,
            contrastReduction: 0.12,
        },
        'reduced-acuity-severe': {
            ...EMPTY_LOW_VISION_PARAMETERS,
            blurRadius: 9,
            contrastReduction: 0.25,
            brightnessReduction: 0.08,
        },
        'reduced-contrast': {
            ...EMPTY_LOW_VISION_PARAMETERS,
            contrastReduction: 0.42,
            brightnessReduction: 0.1,
            saturationReduction: 0.12,
        },
        'glare-sensitivity': {
            ...EMPTY_LOW_VISION_PARAMETERS,
            contrastReduction: 0.18,
            glare: 0.5,
        },
        'cataract-oriented': {
            ...EMPTY_LOW_VISION_PARAMETERS,
            blurRadius: 2.5,
            contrastReduction: 0.25,
            saturationReduction: 0.32,
            glare: 0.25,
            cataract: 0.65,
        },
    };

export function lowVisionParametersForPreset(preset: Exclude<LowVisionPresetId, 'custom'>): LowVisionParameters {
    return { ...LOW_VISION_PRESETS[preset] };
}

export function hasLowVisionEffect(parameters: LowVisionParameters): boolean {
    return (
        parameters.blurRadius > 0 ||
        parameters.contrastReduction > 0 ||
        parameters.brightnessReduction > 0 ||
        parameters.saturationReduction > 0 ||
        parameters.glare > 0 ||
        parameters.cataract > 0
    );
}
