import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../../shared/settings';
import { SettingsStore } from './settings-store';

const temporaryDirectories: string[] = [];

async function makeStore(): Promise<{ directory: string; store: SettingsStore }> {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'accessibility-lens-settings-'));
    temporaryDirectories.push(directory);
    return { directory, store: new SettingsStore(directory) };
}

afterEach(async () => {
    vi.restoreAllMocks();
    await Promise.all(
        temporaryDirectories.splice(0).map(directory => fs.rm(directory, { recursive: true, force: true }))
    );
});

describe('SettingsStore', () => {
    it('writes normalized settings atomically and reads them back', async () => {
        const { directory, store } = await makeStore();
        const expected = {
            ...DEFAULT_SETTINGS,
            language: 'ja' as const,
            simulation: {
                ...DEFAULT_SETTINGS.simulation,
                colorVisionPreset: 'custom' as const,
                colorVision: 'protanomaly' as const,
                severity: 0.25,
            },
        };

        await store.save(expected);

        expect(await store.load()).toEqual(expected);
        expect(await fs.readFile(path.join(directory, 'settings.json'), 'utf8')).toContain('"severity": 0.25');
        await expect(fs.access(path.join(directory, 'settings.json.tmp'))).rejects.toThrow();
    });

    it('falls back to defaults when persisted JSON is corrupt', async () => {
        const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const { directory, store } = await makeStore();
        await fs.writeFile(path.join(directory, 'settings.json'), '{invalid');

        expect(await store.load()).toEqual(DEFAULT_SETTINGS);
        expect(warning).toHaveBeenCalledOnce();
    });
});
