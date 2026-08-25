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
        expect(VISUAL_FIELD_PRESETS.tunnel.size).toBe(0.36);
    });

    it('uses distinct mid-level screen-review geometry for every named field condition', () => {
        expect(VISUAL_FIELD_PRESETS.tunnel).toMatchObject({ size: 0.36, opacity: 0.85, feather: 0.08 });
        expect(VISUAL_FIELD_PRESETS['peripheral-loss']).toMatchObject({ size: 0.48, opacity: 0.65, feather: 0.1 });
        expect(VISUAL_FIELD_PRESETS['central-loss']).toMatchObject({ size: 0.18, opacity: 0.75, feather: 0.06 });
        expect(VISUAL_FIELD_PRESETS.scotoma).toMatchObject({
            size: 0.12,
            opacity: 0.75,
            feather: 0.04,
            centerX: 0.62,
            centerY: 0.45,
        });
    });
});
