import { describe, expect, it } from 'vitest';
import { COLOR_VISION_PREVALENCE, findPrevalence } from './color-vision-prevalence';

describe('color vision prevalence', () => {
    it('contains valid maintainable records', () => {
        for (const record of COLOR_VISION_PREVALENCE) {
            expect(
                record.rangePercent !== undefined ||
                    [record.representativePercent, record.malePercent, record.femalePercent].some(
                        value => value !== null
                    )
            ).toBe(true);
            for (const value of [record.representativePercent, record.malePercent, record.femalePercent]) {
                if (value !== null) expect(value).toBeGreaterThanOrEqual(0);
                if (value !== null) expect(value).toBeLessThanOrEqual(100);
            }
            expect(record.url).toMatch(/^https:\/\//);
            expect(record.lastReviewed).toMatch(/^\d{4}-\d{2}-\d{2}$/);
            expect(record.populationScope.length).toBeGreaterThan(0);
            if (record.rangePercent) {
                expect(record.rangePercent.minimum).toBeGreaterThanOrEqual(0);
                expect(record.rangePercent.maximum).toBeGreaterThan(record.rangePercent.minimum);
            }
        }
    });

    it('keeps achromatopsia and rod monochromacy as the same population estimate', () => {
        expect(findPrevalence('achromatopsia')?.representativePercent).toBe(
            findPrevalence('rod-monochromacy')?.representativePercent
        );
    });

    it('contains every sourced condition including the family-level tritan estimate', () => {
        for (const id of [
            'protanomaly',
            'protanopia',
            'deuteranomaly',
            'deuteranopia',
            'tritanomaly',
            'tritanopia',
            'achromatopsia',
            'rod-monochromacy',
            'cone-monochromacy',
            'blue-cone-monochromacy',
        ] as const) {
            expect(findPrevalence(id)).not.toBeNull();
        }
        expect(findPrevalence('tritanomaly')?.rangePercent).toEqual(findPrevalence('tritanopia')?.rangePercent);
        expect(findPrevalence('tritanomaly')?.displayScope).toBe('tritan-family');
    });

    it('keeps user-facing estimate wording out of reference data', () => {
        expect(JSON.stringify(COLOR_VISION_PREVALENCE)).not.toContain('1 in');
    });
});
