import { describe, expect, it } from 'vitest';
import type { LowVisionPresetId, VisualFieldPresetId } from '../types';
import { findVisualConditionOccurrence, VISUAL_CONDITION_OCCURRENCE } from './visual-condition-occurrence';

describe('visual condition occurrence reference data', () => {
    it('covers every non-none low-vision and visual-field choice', () => {
        const lowVision: LowVisionPresetId[] = [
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
        ];
        const visualField: VisualFieldPresetId[] = ['tunnel', 'peripheral-loss', 'central-loss', 'scotoma', 'custom'];

        for (const preset of lowVision) {
            expect(findVisualConditionOccurrence('low-vision', preset)).not.toBeNull();
        }
        for (const preset of visualField) {
            expect(findVisualConditionOccurrence('visual-field', preset)).not.toBeNull();
        }
        expect(findVisualConditionOccurrence('low-vision', 'none')).toBeNull();
        expect(findVisualConditionOccurrence('visual-field', 'none')).toBeNull();
    });

    it('keeps quantitative values bounded and source-backed', () => {
        for (const record of VISUAL_CONDITION_OCCURRENCE) {
            if (record.occurrence.kind === 'percent') {
                expect(record.occurrence.percent).toBeGreaterThanOrEqual(0);
                expect(record.occurrence.percent).toBeLessThanOrEqual(100);
                expect(record.source).not.toBeNull();
            }
            if (record.occurrence.kind === 'percent-range') {
                expect(record.occurrence.minimum).toBeGreaterThanOrEqual(0);
                expect(record.occurrence.maximum).toBeGreaterThan(record.occurrence.minimum);
                expect(record.source).not.toBeNull();
            }
            if (record.source) expect(record.source.url).toMatch(/^https:\/\//);
            expect(record.lastReviewed).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        }
    });

    it('does not present related-disease rates as direct field-loss prevalence', () => {
        for (const preset of ['tunnel', 'peripheral-loss', 'central-loss', 'scotoma'] as const) {
            const record = findVisualConditionOccurrence('visual-field', preset);
            expect(record?.populationScope).toContain('rather than the prevalence');
        }
    });
});
