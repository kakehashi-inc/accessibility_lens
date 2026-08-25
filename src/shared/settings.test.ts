import { describe, expect, it } from 'vitest';
import { LOW_VISION_PRESETS } from './low-vision-presets';
import { DEFAULT_SETTINGS, hasActiveSimulation, normalizeAppSettings, resolveLanguage } from './settings';
import { VISUAL_FIELD_PRESETS } from './visual-field-presets';

describe('settings normalization', () => {
    it('returns defaults for invalid persisted data', () => {
        expect(normalizeAppSettings(null)).toEqual(DEFAULT_SETTINGS);
    });

    it('clamps unsafe numeric values and rejects unknown IDs', () => {
        const normalized = normalizeAppSettings({
            language: 'unknown',
            window: { simulationBounds: { x: 0, y: 0, width: 10, height: 20 } },
            simulation: {
                colorVision: 'invented-condition',
                severity: 12,
                visual: { blurRadius: -4, glare: 3 },
            },
        });
        expect(normalized.window.simulationBounds.width).toBe(320);
        expect(normalized.window.simulationBounds.height).toBe(240);
        expect(normalized.simulation.colorVision).toBe(DEFAULT_SETTINGS.simulation.colorVision);
        expect(normalized.simulation.severity).toBe(DEFAULT_SETTINGS.simulation.severity);
        expect(normalized.simulation.visual.blurRadius).toBe(0);
        expect(normalized.simulation.visual.glare).toBe(1);
        expect(normalized.simulation.lowVisionPreset).toBe('custom');
    });

    it('migrates a partial legacy dichromacy setting to anomalous trichromacy without changing its strength', () => {
        const normalized = normalizeAppSettings({
            simulation: {
                colorVisionPreset: 'custom',
                colorVision: 'deuteranopia',
                severity: 0.42,
            },
        });
        expect(normalized.simulation.colorVision).toBe('deuteranomaly');
        expect(normalized.simulation.severity).toBe(0.42);
    });

    it('enforces the strength of a legacy named color-vision selection', () => {
        const normalized = normalizeAppSettings({
            simulation: {
                colorVisionPreset: 'protanopia',
                colorVision: 'protanomaly',
                severity: 0.2,
            },
        });
        expect(normalized.simulation.colorVision).toBe('protanopia');
        expect(normalized.simulation.severity).toBe(1);
    });

    it('maps legacy adjustable color endpoints to none and dichromacy', () => {
        expect(
            normalizeAppSettings({
                simulation: { colorVisionPreset: 'custom', colorVision: 'protanomaly', severity: 0 },
            }).simulation.colorVision
        ).toBe('none');
        expect(
            normalizeAppSettings({
                simulation: { colorVisionPreset: 'custom', colorVision: 'tritanomaly', severity: 1 },
            }).simulation.colorVision
        ).toBe('tritanopia');
    });

    it('preserves adjustable severity in the current schema without a custom color selection', () => {
        const normalized = normalizeAppSettings({
            schemaVersion: 5,
            simulation: { colorVision: 'protanomaly', severity: 0.37 },
        });
        expect(normalized.simulation.colorVision).toBe('protanomaly');
        expect(normalized.simulation.severity).toBe(0.37);
    });

    it('migrates legacy visual parameters to none or custom', () => {
        expect(normalizeAppSettings({ simulation: { visual: { blurRadius: 0 } } }).simulation.lowVisionPreset).toBe(
            'none'
        );
        expect(normalizeAppSettings({ simulation: { visual: { blurRadius: 3 } } }).simulation.lowVisionPreset).toBe(
            'custom'
        );
    });

    it('normalizes named low-vision presets to shareable parameter values', () => {
        const normalized = normalizeAppSettings({
            simulation: {
                lowVisionPreset: 'reduced-acuity-moderate',
                visual: { blurRadius: 24, contrastReduction: 1 },
            },
        });
        expect(normalized.simulation.visual.blurRadius).toBe(LOW_VISION_PRESETS['reduced-acuity-moderate'].blurRadius);
        expect(normalized.simulation.visual.contrastReduction).toBe(
            LOW_VISION_PRESETS['reduced-acuity-moderate'].contrastReduction
        );
    });

    it('normalizes named visual-field presets and preserves edited values as custom', () => {
        const named = normalizeAppSettings({
            simulation: {
                visual: {
                    visualField: {
                        preset: 'central-loss',
                        mode: 'central-loss',
                        size: 1,
                        opacity: 0,
                    },
                },
            },
        });
        expect(named.simulation.visual.visualField).toEqual(VISUAL_FIELD_PRESETS['central-loss']);

        const custom = normalizeAppSettings({
            simulation: {
                visual: {
                    visualField: {
                        preset: 'custom',
                        mode: 'scotoma',
                        size: 0.31,
                        opacity: 0.72,
                    },
                },
            },
        });
        expect(custom.simulation.visual.visualField.preset).toBe('custom');
        expect(custom.simulation.visual.visualField.mode).toBe('scotoma');
        expect(custom.simulation.visual.visualField.size).toBe(0.31);
        expect(custom.simulation.visual.visualField.opacity).toBe(0.72);
    });

    it('starts native presentation only when at least one simulation changes the image', () => {
        expect(hasActiveSimulation(DEFAULT_SETTINGS.simulation)).toBe(false);
        expect(
            hasActiveSimulation({
                ...DEFAULT_SETTINGS.simulation,
                colorVision: 'deuteranopia',
            })
        ).toBe(true);
        expect(
            hasActiveSimulation({
                ...DEFAULT_SETTINGS.simulation,
                lowVisionPreset: 'custom',
                visual: { ...DEFAULT_SETTINGS.simulation.visual, blurRadius: 2 },
            })
        ).toBe(true);
    });

    it('resolves system language to one of the two shipped locales', () => {
        expect(resolveLanguage('system', 'ja-JP')).toBe('ja');
        expect(resolveLanguage('system', 'fr-FR')).toBe('en');
        expect(resolveLanguage('en', 'ja-JP')).toBe('en');
    });
});
