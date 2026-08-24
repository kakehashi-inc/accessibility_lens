import { describe, expect, it } from 'vitest';
import { matchesVisualFieldPreset, VISUAL_FIELD_PRESETS, visualFieldParametersForPreset } from './visual-field-presets';

describe('visual-field presets', () => {
    it('uses deterministic values for every named condition', () => {
        for (const [id, preset] of Object.entries(VISUAL_FIELD_PRESETS)) {
            expect(preset.preset).toBe(id);
            expect(preset.mode).toBe(id);
            expect(preset.size).toBeGreaterThan(0);
            expect(preset.opacity).toBeGreaterThan(0);
        }
    });

    it('returns copies and detects changed custom values', () => {
        const tunnel = visualFieldParametersForPreset('tunnel');
        expect(matchesVisualFieldPreset(tunnel, 'tunnel')).toBe(true);
        tunnel.size = 0.3;
        expect(matchesVisualFieldPreset(tunnel, 'tunnel')).toBe(false);
        expect(VISUAL_FIELD_PRESETS.tunnel.size).toBe(0.42);
    });
});
