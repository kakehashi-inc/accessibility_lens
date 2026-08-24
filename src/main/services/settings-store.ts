import { promises as fs } from 'fs';
import path from 'path';
import { getAppRootDir } from '../../shared/constants';
import { DEFAULT_SETTINGS, normalizeAppSettings } from '../../shared/settings';
import type { AppSettings } from '../../shared/types';

export class SettingsStore {
    private readonly settingsPath: string;
    private writeQueue: Promise<void> = Promise.resolve();

    constructor(private readonly directory = getAppRootDir()) {
        this.settingsPath = path.join(directory, 'settings.json');
    }

    async load(): Promise<AppSettings> {
        try {
            const serialized = await fs.readFile(this.settingsPath, 'utf8');
            return normalizeAppSettings(JSON.parse(serialized));
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
                console.warn('[settings] Falling back to defaults:', error);
            }
            return normalizeAppSettings(DEFAULT_SETTINGS);
        }
    }

    save(settings: AppSettings): Promise<void> {
        const snapshot = normalizeAppSettings(settings);
        this.writeQueue = this.writeQueue
            .catch(() => undefined)
            .then(async () => {
                await fs.mkdir(this.directory, { recursive: true });
                const temporaryPath = `${this.settingsPath}.tmp`;
                await fs.writeFile(temporaryPath, `${JSON.stringify(snapshot, null, 2)}\n`, { mode: 0o600 });
                await fs.rename(temporaryPath, this.settingsPath);
            });
        return this.writeQueue;
    }
}
