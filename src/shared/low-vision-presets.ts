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
            blurRadius: 2.4,
        },
        'reduced-acuity-moderate': {
            ...EMPTY_LOW_VISION_PARAMETERS,
            blurRadius: 7.3,
        },
        'reduced-acuity-severe': {
            ...EMPTY_LOW_VISION_PARAMETERS,
            blurRadius: 19.8,
        },
        'reduced-contrast': {
            ...EMPTY_LOW_VISION_PARAMETERS,
            contrastReduction: 0.84,
        },
        'glare-sensitivity': {
            ...EMPTY_LOW_VISION_PARAMETERS,
            glare: 0.5,
        },
        'cataract-oriented': {
            ...EMPTY_LOW_VISION_PARAMETERS,
            blurRadius: 2.4,
            contrastReduction: 0.5,
            saturationReduction: 0.2,
            glare: 0.3,
            cataract: 0.5,
        },
        'glaucoma-oriented': {
            ...EMPTY_LOW_VISION_PARAMETERS,
            contrastReduction: 0.38,
        },
        'age-related-macular-degeneration-oriented': {
            ...EMPTY_LOW_VISION_PARAMETERS,
            blurRadius: 2.4,
            contrastReduction: 0.31,
        },
        'retinitis-pigmentosa-oriented': {
            ...EMPTY_LOW_VISION_PARAMETERS,
            blurRadius: 2.4,
            contrastReduction: 0.5,
            brightnessReduction: 0.45,
            glare: 0.3,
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
