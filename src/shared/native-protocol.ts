import type { AppSettings, DisplayRegion, DisplaySnapshot, NativeErrorCode, NativeStatus } from './types';
import { NATIVE_PROTOCOL_VERSION } from './constants';

export type NativeMethod =
    | 'initialize'
    | 'shutdown'
    | 'start'
    | 'stop'
    | 'suspend'
    | 'resume'
    | 'setDisplay'
    | 'setRegion'
    | 'setSimulation'
    | 'setSimulationStrength'
    | 'setVisualParameters'
    | 'getVersion'
    | 'getCapabilities'
    | 'getStatus';

export type NativeCommand = {
    protocolVersion: typeof NATIVE_PROTOCOL_VERSION;
    requestId: number;
    method: NativeMethod;
    params?: unknown;
};

export type NativeInitializeParams = {
    electronVersion: string;
    appVersion: string;
    platform: string;
    architecture: string;
    electronPid: number;
    simulationWindowHandle: string;
    settings: AppSettings;
};

export type NativeRegionParams = {
    logicalBounds: { x: number; y: number; width: number; height: number };
    regions: DisplayRegion[];
};

export type NativeDisplayParams = DisplaySnapshot;

export type NativeFailure = {
    code: NativeErrorCode;
    operation: string;
    retryable: boolean;
    detail?: string;
};

export type NativeResponse = {
    protocolVersion: number;
    requestId: number;
    ok: boolean;
    result?: unknown;
    error?: NativeFailure;
};

export type NativeEvent = {
    protocolVersion: number;
    event: 'status' | 'metrics' | 'error';
    payload: NativeStatus | NativeFailure;
};

export function isNativeResponse(value: unknown): value is NativeResponse {
    if (typeof value !== 'object' || value === null) return false;
    const record = value as Record<string, unknown>;
    return (
        typeof record.protocolVersion === 'number' &&
        typeof record.requestId === 'number' &&
        typeof record.ok === 'boolean'
    );
}

export function isNativeEvent(value: unknown): value is NativeEvent {
    if (typeof value !== 'object' || value === null) return false;
    const record = value as Record<string, unknown>;
    return (
        typeof record.protocolVersion === 'number' &&
        (record.event === 'status' || record.event === 'metrics' || record.event === 'error') &&
        typeof record.payload === 'object' &&
        record.payload !== null
    );
}
