import { EventEmitter } from 'events';
import { spawn, type ChildProcessWithoutNullStreams } from 'child_process';
import { existsSync } from 'fs';
import path from 'path';
import { app } from 'electron';
import { NATIVE_PROTOCOL_VERSION } from '../../shared/constants';
import {
    isNativeEvent,
    isNativeResponse,
    type NativeCommand,
    type NativeDisplayParams,
    type NativeInitializeParams,
    type NativeMethod,
    type NativeRegionParams,
    type NativeResponse,
} from '../../shared/native-protocol';
import type { AppSettings, NativeErrorCode, NativeStatus } from '../../shared/types';

type PendingRequest = {
    resolve: (value: unknown) => void;
    reject: (reason: Error) => void;
    timeout: NodeJS.Timeout;
};

export class NativeEngineController extends EventEmitter {
    private child: ChildProcessWithoutNullStreams | null = null;
    private nextRequestId = 1;
    private readonly pending = new Map<number, PendingRequest>();
    private outputBuffer = '';
    private shuttingDown = false;
    private status: NativeStatus = { state: 'unavailable', errorCode: 'NATIVE_NOT_FOUND' };

    getStatus(): NativeStatus {
        return { ...this.status };
    }

    private binaryPath(): string {
        const filename = process.platform === 'win32' ? 'accessibility_lens_native.exe' : 'accessibility_lens_native';
        if (app.isPackaged) {
            const platformDirectory =
                process.platform === 'darwin' ? 'darwin-universal' : `${process.platform}-${process.arch}`;
            return path.join(process.resourcesPath, 'native', platformDirectory, filename);
        }
        return path.resolve(__dirname, '../../../native/bin', `${process.platform}-${process.arch}`, filename);
    }

    private setStatus(next: NativeStatus): void {
        this.status = { ...this.status, ...next };
        this.emit('status', this.getStatus());
    }

    async initialize(params: NativeInitializeParams): Promise<void> {
        if (this.child) return;
        const executable = this.binaryPath();
        if (!existsSync(executable)) {
            this.setStatus({ state: 'unavailable', errorCode: 'NATIVE_NOT_FOUND' });
            return;
        }

        this.setStatus({ state: 'starting', errorCode: undefined });
        this.shuttingDown = false;
        const child = spawn(executable, [], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
        this.child = child;

        child.stdout.setEncoding('utf8');
        child.stdout.on('data', chunk => this.consumeOutput(String(chunk)));
        child.stderr.setEncoding('utf8');
        child.stderr.on('data', chunk => console.warn('[native]', String(chunk).trimEnd()));
        child.on('error', error => {
            console.error('[native] process error:', error);
            this.failAll(error);
            this.child = null;
            this.setStatus({ state: 'error', errorCode: 'INTERNAL_ERROR' });
        });
        child.on('exit', (code, signal) => {
            this.failAll(new Error(`Native engine exited (code=${String(code)}, signal=${String(signal)})`));
            this.child = null;
            if (!this.shuttingDown) {
                this.setStatus({ state: 'error', errorCode: 'CAPTURE_STOPPED' });
            }
        });

        try {
            const result = (await this.request('initialize', params, 5000)) as Record<string, unknown> | undefined;
            this.setStatus({
                state: 'ready',
                version: typeof result?.version === 'string' ? result.version : undefined,
                captureApi: typeof result?.captureApi === 'string' ? result.captureApi : undefined,
                gpuApi: typeof result?.gpuApi === 'string' ? result.gpuApi : undefined,
                permissionGranted:
                    typeof result?.permissionGranted === 'boolean' ? result.permissionGranted : undefined,
            });
        } catch (error) {
            console.error('[native] initialization failed:', error);
            this.setStatus({ state: 'error', errorCode: this.errorCode(error) });
        }
    }

    async applySettings(settings: AppSettings): Promise<void> {
        if (!this.child) return;
        await this.request('setSimulation', {
            id: settings.simulation.colorVision,
        });
        await this.request('setSimulationStrength', { strength: settings.simulation.severity });
        const visual = settings.simulation.visual;
        await this.request('setVisualParameters', {
            blurRadius: visual.blurRadius,
            contrastReduction: visual.contrastReduction,
            brightnessReduction: visual.brightnessReduction,
            saturationReduction: visual.saturationReduction,
            glare: visual.glare,
            cataract: visual.cataract,
            visualField: {
                mode: visual.visualField.mode,
                size: visual.visualField.size,
                opacity: visual.visualField.opacity,
                feather: visual.visualField.feather,
                centerX: visual.visualField.centerX,
                centerY: visual.visualField.centerY,
            },
        });
    }

    async setGeometry(display: NativeDisplayParams, region: NativeRegionParams): Promise<void> {
        if (!this.child) return;
        await this.request('setDisplay', display);
        await this.request('setRegion', region);
    }

    async start(): Promise<void> {
        if (!this.child) return;
        try {
            await this.request('start');
            this.setStatus({ state: 'running', errorCode: undefined });
        } catch (error) {
            this.setStatus({ state: 'error', errorCode: this.errorCode(error) });
            throw error;
        }
    }

    async stop(): Promise<void> {
        if (!this.child) return;
        await this.request('stop');
        this.setStatus({ state: 'stopped', errorCode: undefined });
    }

    async suspend(): Promise<void> {
        if (!this.child) return;
        await this.request('suspend');
        this.setStatus({ state: 'suspended' });
    }

    async resume(): Promise<void> {
        if (!this.child) return;
        try {
            await this.request('resume');
            this.setStatus({ state: 'running', errorCode: undefined });
        } catch (error) {
            this.setStatus({ state: 'error', errorCode: this.errorCode(error) });
            throw error;
        }
    }

    async shutdown(): Promise<void> {
        this.shuttingDown = true;
        const child = this.child;
        if (!child) return;
        try {
            await this.request('shutdown', undefined, 2000);
        } catch (error) {
            console.warn('[native] graceful shutdown failed:', error);
        }
        if (this.child) {
            this.child.kill();
            this.child = null;
        }
        this.setStatus({ state: 'stopped' });
    }

    private request(method: NativeMethod, params?: unknown, timeoutMs = 2500): Promise<unknown> {
        const child = this.child;
        if (!child || !child.stdin.writable) return Promise.reject(new Error('Native engine is not running'));
        const requestId = this.nextRequestId++;
        const command: NativeCommand = { protocolVersion: NATIVE_PROTOCOL_VERSION, requestId, method, params };
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                this.pending.delete(requestId);
                reject(new Error(`Native request timed out: ${method}`));
            }, timeoutMs);
            this.pending.set(requestId, { resolve, reject, timeout });
            child.stdin.write(`${JSON.stringify(command)}\n`);
        });
    }

    private consumeOutput(chunk: string): void {
        this.outputBuffer += chunk;
        const lines = this.outputBuffer.split('\n');
        this.outputBuffer = lines.pop() ?? '';
        for (const line of lines) {
            if (!line.trim()) continue;
            try {
                this.handleMessage(JSON.parse(line));
            } catch (error) {
                console.warn('[native] invalid output:', error);
            }
        }
    }

    private handleMessage(message: unknown): void {
        if (isNativeResponse(message)) {
            this.handleResponse(message);
            return;
        }
        if (isNativeEvent(message)) {
            if (message.protocolVersion !== NATIVE_PROTOCOL_VERSION) {
                this.setStatus({ state: 'error', errorCode: 'PROTOCOL_MISMATCH' });
                return;
            }
            if (message.event === 'status' || message.event === 'metrics') {
                this.setStatus(message.payload as NativeStatus);
            } else {
                const code = (message.payload as { code?: NativeErrorCode }).code ?? 'INTERNAL_ERROR';
                this.setStatus({ state: 'error', errorCode: code });
            }
        }
    }

    private handleResponse(response: NativeResponse): void {
        const pending = this.pending.get(response.requestId);
        if (!pending) return;
        clearTimeout(pending.timeout);
        this.pending.delete(response.requestId);
        if (response.protocolVersion !== NATIVE_PROTOCOL_VERSION) {
            pending.reject(new Error('PROTOCOL_MISMATCH'));
        } else if (!response.ok) {
            pending.reject(new Error(response.error?.code ?? 'INTERNAL_ERROR'));
        } else {
            pending.resolve(response.result);
        }
    }

    private failAll(error: Error): void {
        for (const request of this.pending.values()) {
            clearTimeout(request.timeout);
            request.reject(error);
        }
        this.pending.clear();
    }

    private errorCode(error: unknown): NativeErrorCode {
        const message = error instanceof Error ? error.message : String(error);
        const codes: NativeErrorCode[] = [
            'PROTOCOL_MISMATCH',
            'UNSUPPORTED_ARCHITECTURE',
            'PERMISSION_DENIED',
            'CAPTURE_INITIALIZATION_FAILED',
            'GPU_INITIALIZATION_FAILED',
            'DEVICE_LOST',
            'DISPLAY_DISCONNECTED',
            'CAPTURE_STOPPED',
            'INVALID_ARGUMENT',
            'INVALID_STATE',
        ];
        return codes.find(code => message.includes(code)) ?? 'INTERNAL_ERROR';
    }
}
