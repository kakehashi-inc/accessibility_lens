import type { ColorVisionSimulationId } from './types';

const COLOR_VISION_PRESET_STRENGTH: Readonly<Record<ColorVisionSimulationId, number>> = {
    none: 0,
    protanomaly: 0.5,
    protanopia: 1,
    deuteranomaly: 0.5,
    deuteranopia: 1,
    tritanomaly: 0.5,
    tritanopia: 1,
    achromatopsia: 1,
    'rod-monochromacy': 1,
    'cone-monochromacy': 1,
    'blue-cone-monochromacy': 1,
};

export function colorVisionParametersForPreset(preset: ColorVisionSimulationId): {
    colorVision: ColorVisionSimulationId;
    severity: number;
} {
    return {
        colorVision: preset,
        severity: COLOR_VISION_PRESET_STRENGTH[preset],
    };
}

export function isAdjustableColorVision(simulationId: ColorVisionSimulationId): boolean {
    return simulationId === 'protanomaly' || simulationId === 'deuteranomaly' || simulationId === 'tritanomaly';
}
