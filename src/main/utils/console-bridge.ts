import { BrowserWindow } from 'electron';

/* eslint-disable no-console -- This module intentionally proxies the process console to renderer DevTools. */

type ConsoleLevel = 'log' | 'error' | 'warn' | 'info' | 'debug';

type SerializedConsoleArgument =
    | { type: 'error'; message: string; stack?: string; name: string }
    | { type: 'object'; value: string }
    | { type: 'primitive'; value: string };

let mainWindow: BrowserWindow | null = null;

export function setMainWindow(window: BrowserWindow | null) {
    mainWindow = window;
}

function serializeArgument(argument: unknown): SerializedConsoleArgument {
    if (argument instanceof Error) {
        return {
            type: 'error',
            message: argument.message,
            stack: argument.stack,
            name: argument.name,
        };
    }
    if (typeof argument === 'object' && argument !== null) {
        try {
            return { type: 'object', value: JSON.stringify(argument, null, 2) };
        } catch {
            return { type: 'object', value: String(argument) };
        }
    }
    return { type: 'primitive', value: String(argument) };
}

function sendToRenderer(level: ConsoleLevel, ...args: unknown[]) {
    // Send to renderer process for DevTools output
    if (mainWindow && !mainWindow.isDestroyed()) {
        try {
            const serializedArgs = args.map(serializeArgument);
            mainWindow.webContents.send('main:console', { level, args: serializedArgs });
        } catch {
            // Ignore errors when sending to renderer
        }
    }
}

const originalConsole = {
    log: console.log,
    error: console.error,
    warn: console.warn,
    info: console.info,
    debug: console.debug,
};

export function setupConsoleBridge() {
    // Override console methods to also send to renderer
    console.log = (...args: unknown[]) => {
        originalConsole.log(...args);
        sendToRenderer('log', ...args);
    };

    console.error = (...args: unknown[]) => {
        originalConsole.error(...args);
        sendToRenderer('error', ...args);
    };

    console.warn = (...args: unknown[]) => {
        originalConsole.warn(...args);
        sendToRenderer('warn', ...args);
    };

    console.info = (...args: unknown[]) => {
        originalConsole.info(...args);
        sendToRenderer('info', ...args);
    };

    console.debug = (...args: unknown[]) => {
        originalConsole.debug(...args);
        sendToRenderer('debug', ...args);
    };
}
