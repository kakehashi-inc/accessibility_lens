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
            '0.227027',
            '0.158108',
            '0.035635',
            '0.21404114',
            '0.42',
            '0.96',
            '0.86',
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
            'glareSample',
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
});
