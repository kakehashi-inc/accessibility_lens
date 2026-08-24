import { describe, expect, it } from 'vitest';
import { isNativeEvent, isNativeResponse } from './native-protocol';

describe('native protocol validation', () => {
    it('accepts valid response envelopes only', () => {
        expect(isNativeResponse({ protocolVersion: 1, requestId: 3, ok: true, result: {} })).toBe(true);
        expect(isNativeResponse({ protocolVersion: 1, requestId: '3', ok: true })).toBe(false);
    });

    it('accepts supported native event names', () => {
        expect(isNativeEvent({ protocolVersion: 1, event: 'metrics', payload: { captureFps: 60 } })).toBe(true);
        expect(isNativeEvent({ protocolVersion: 1, event: 'frame', payload: {} })).toBe(false);
    });
});
