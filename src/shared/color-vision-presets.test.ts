import { describe, expect, it } from 'vitest';
import { colorVisionParametersForPreset, isAdjustableColorVision } from './color-vision-presets';

describe('color vision presets', () => {
    it('uses full strength for dichromacy and monochromacy presets', () => {
        for (const preset of [
            'protanopia',
            'deuteranopia',
            'tritanopia',
            'achromatopsia',
            'rod-monochromacy',
            'cone-monochromacy',
            'blue-cone-monochromacy',
        ] as const) {
            expect(colorVisionParametersForPreset(preset).severity).toBe(1);
        }
    });

    it('uses zero strength for none and a deterministic starting strength for anomalous trichromacy', () => {
        expect(colorVisionParametersForPreset('none').severity).toBe(0);
        expect(colorVisionParametersForPreset('protanomaly').severity).toBe(0.5);
        expect(colorVisionParametersForPreset('deuteranomaly').severity).toBe(0.5);
        expect(colorVisionParametersForPreset('tritanomaly').severity).toBe(0.5);
    });

    it('only exposes severity for anomalous trichromacy', () => {
        expect(isAdjustableColorVision('protanomaly')).toBe(true);
        expect(isAdjustableColorVision('deuteranomaly')).toBe(true);
        expect(isAdjustableColorVision('tritanomaly')).toBe(true);
        expect(isAdjustableColorVision('protanopia')).toBe(false);
        expect(isAdjustableColorVision('achromatopsia')).toBe(false);
    });
});
