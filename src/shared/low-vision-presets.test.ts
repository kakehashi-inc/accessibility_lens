import { describe, expect, it } from 'vitest';
import { LOW_VISION_PRESETS, lowVisionParametersForPreset } from './low-vision-presets';

describe('low-vision presets', () => {
    it('keeps none at zero and every named condition visibly distinct', () => {
        expect(Object.values(LOW_VISION_PRESETS.none).every(value => value === 0)).toBe(true);
        for (const [id, parameters] of Object.entries(LOW_VISION_PRESETS)) {
            if (id === 'none') continue;
            expect(Object.values(parameters).some(value => value > 0)).toBe(true);
        }
    });

    it('returns a copy so custom edits cannot mutate the shared preset', () => {
        const parameters = lowVisionParametersForPreset('reduced-acuity-mild');
        parameters.blurRadius = 24;
        expect(LOW_VISION_PRESETS['reduced-acuity-mild'].blurRadius).toBe(2);
    });
});
