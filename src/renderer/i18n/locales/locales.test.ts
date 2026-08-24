import { describe, expect, it } from 'vitest';
import en from './en';
import ja from './ja';

function leafKeys(value: unknown, prefix = ''): string[] {
    if (typeof value !== 'object' || value === null) return [prefix];
    return Object.entries(value).flatMap(([key, child]) => leafKeys(child, prefix ? `${prefix}.${key}` : key));
}

describe('locale resources', () => {
    it('keeps Japanese and English key sets identical', () => {
        expect(leafKeys(ja).sort()).toEqual(leafKeys(en).sort());
    });
});
