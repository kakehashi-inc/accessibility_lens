import type { ColorVisionPresetId, ColorVisionSimulationId } from './types';

const COLOR_VISION_PRESET_STRENGTH: Readonly<Record<ColorVisionSimulationId, number>> = {
    none: 0.6,
    protanomaly: 0.6,
    protanopia: 1,
    deuteranomaly: 0.6,
    deuteranopia: 1,
    tritanomaly: 0.6,
    tritanopia: 1,
    achromatopsia: 1,
    'rod-monochromacy': 1,
    'cone-monochromacy': 1,
    'blue-cone-monochromacy': 1,
};

export function colorVisionParametersForPreset(preset: Exclude<ColorVisionPresetId, 'custom'>): {
    colorVision: ColorVisionSimulationId;
    severity: number;
} {
    return {
        colorVision: preset,
        severity: COLOR_VISION_PRESET_STRENGTH[preset],
    };
}

export function editableColorVisionModel(simulationId: ColorVisionSimulationId): ColorVisionSimulationId {
    switch (simulationId) {
        case 'none':
            return 'protanomaly';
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
