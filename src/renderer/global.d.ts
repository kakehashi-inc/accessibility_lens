import type { IpcApi } from '@shared/ipc';

declare global {
    interface Window {
        accessibility_lens: IpcApi;
    }
}
