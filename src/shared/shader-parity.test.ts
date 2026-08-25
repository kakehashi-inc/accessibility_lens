import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const hlsl = readFileSync(path.resolve(process.cwd(), 'native/shaders/accessibility_lens.hlsl'), 'utf8');
const metal = readFileSync(path.resolve(process.cwd(), 'native/shaders/accessibility_lens.metal'), 'utf8');

function fragmentBody(source: string, marker: string): string {
    const start = source.indexOf(marker);
    expect(start).toBeGreaterThanOrEqual(0);
    return source.slice(start);
}

describe('native shader parity', () => {
    it('keeps shared color and effect constants aligned', () => {
        const constants = [
            '0.04045',
            '0.0031308',
            '0.2126',
            '0.7152',
            '0.0722',
            '2.3344142',
            '0.7419638',
            '0.04587585',
            '0.45412415',
            '0.01775239',
            '0.10944209',
            '0.87256922',
            '0.21404114',
            '0.025',
            '0.10',
            '0.18',
            '0.70710678',
            '0.09',
            '0.035',
            '0.50',
        ];
        for (const constant of constants) {
            expect(hlsl).toContain(constant);
            expect(metal).toContain(constant);
        }
    });

    it('keeps the effect pass order aligned', () => {
        const passes = [
            'blurredSample',
            'applyColorModel',
            'saturationReduction',
            'contrastReduction',
            'brightnessReduction',
            'cataract * 0.22',
            'glareVeil',
            'applyVisualField',
        ];
        for (const body of [
            fragmentBody(hlsl, 'float4 fragmentMain'),
            fragmentBody(metal, 'fragment float4 fragmentMain'),
        ]) {
            let previous = -1;
            for (const pass of passes) {
                const index = body.indexOf(pass);
                expect(index, `missing or reordered pass: ${pass}`).toBeGreaterThan(previous);
                previous = index;
            }
        }
    });

    it('uses broad veiling luminance instead of thresholding most glare samples away', () => {
        for (const shader of [hlsl, metal]) {
            expect(shader).toContain('outerRadius');
            expect(shader).toContain('innerRadius');
            expect(shader).toContain('glareVeil');
            expect(shader).not.toContain('neighborhood / 8.0 - 0.42');
        }
    });
});
