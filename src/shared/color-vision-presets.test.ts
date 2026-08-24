import { describe, expect, it } from 'vitest';
import { colorVisionParametersForPreset, editableColorVisionModel } from './color-vision-presets';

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

    it('converts fixed dichromacy presets to editable models in the same family', () => {
        expect(editableColorVisionModel('protanopia')).toBe('protanomaly');
        expect(editableColorVisionModel('deuteranopia')).toBe('deuteranomaly');
        expect(editableColorVisionModel('tritanopia')).toBe('tritanomaly');
        expect(editableColorVisionModel('achromatopsia')).toBe('achromatopsia');
    });
});
