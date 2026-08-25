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
        expect(LOW_VISION_PRESETS['reduced-acuity-mild'].blurRadius).toBe(2.4);
    });

    it('uses researched Gaussian sigma anchors for acuity loss and isolates single-symptom presets', () => {
        expect(LOW_VISION_PRESETS['reduced-acuity-mild'].blurRadius).toBe(2.4);
        expect(LOW_VISION_PRESETS['reduced-acuity-moderate'].blurRadius).toBe(7.3);
        expect(LOW_VISION_PRESETS['reduced-acuity-severe'].blurRadius).toBe(19.8);

        expect(LOW_VISION_PRESETS['reduced-acuity-moderate'].contrastReduction).toBe(0);
        expect(LOW_VISION_PRESETS['reduced-contrast']).toEqual({
            ...LOW_VISION_PRESETS.none,
            contrastReduction: 0.84,
        });
        expect(LOW_VISION_PRESETS['glare-sensitivity']).toEqual({
            ...LOW_VISION_PRESETS.none,
            glare: 0.5,
        });
    });

    it('keeps disease-oriented choices inside low vision with deterministic parameters', () => {
        expect(LOW_VISION_PRESETS['cataract-oriented']).toEqual({
            blurRadius: 2.4,
            contrastReduction: 0.5,
            brightnessReduction: 0,
            saturationReduction: 0.2,
            glare: 0.3,
            cataract: 0.5,
        });
        expect(LOW_VISION_PRESETS['glaucoma-oriented']).toEqual({
            ...LOW_VISION_PRESETS.none,
            contrastReduction: 0.38,
        });
        expect(LOW_VISION_PRESETS['age-related-macular-degeneration-oriented']).toEqual({
            ...LOW_VISION_PRESETS.none,
            blurRadius: 2.4,
            contrastReduction: 0.31,
        });
        expect(LOW_VISION_PRESETS['retinitis-pigmentosa-oriented']).toEqual({
            ...LOW_VISION_PRESETS.none,
            blurRadius: 2.4,
            contrastReduction: 0.5,
            brightnessReduction: 0.45,
            glare: 0.3,
        });
    });
});
