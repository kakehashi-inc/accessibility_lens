import type { Bounds, DisplayRegion, DisplaySnapshot } from './types';
import { MIN_SIMULATION_HEIGHT, MIN_SIMULATION_WIDTH, SETTINGS_WINDOW_WIDTH } from './constants';
import { SIMULATION_CONTROL_LAYOUT } from './simulation-controls';

type Point = { x: number; y: number };

function pointInRect(point: Point, rect: Bounds): boolean {
    return point.x >= rect.x && point.x < rect.x + rect.width && point.y >= rect.y && point.y < rect.y + rect.height;
}

export function isPointInSimulationControl(point: Point, windowBounds: Bounds): boolean {
    const local = { x: point.x - windowBounds.x, y: point.y - windowBounds.y };
    const padding = SIMULATION_CONTROL_LAYOUT.hitPadding;
    const move = SIMULATION_CONTROL_LAYOUT.move;
    const settings = SIMULATION_CONTROL_LAYOUT.settings;
    const resize = SIMULATION_CONTROL_LAYOUT.resize;
    const resizePadding = SIMULATION_CONTROL_LAYOUT.resizeHitPadding;
    const controls: Bounds[] = [
        {
            x: move.left - padding,
            y: move.top - padding,
            width: move.width + padding * 2,
            height: move.height + padding * 2,
        },
        {
            x: windowBounds.width - settings.right - settings.width - padding,
            y: settings.top - padding,
            width: settings.width + padding * 2,
            height: settings.height + padding * 2,
        },
        {
            x: resize.left - resizePadding,
            y: windowBounds.height - resize.bottom - resize.height - resizePadding,
            width: resize.width + resizePadding * 2,
            height: resize.height + resizePadding * 2,
        },
        {
            x: windowBounds.width - resize.right - resize.width - resizePadding,
            y: windowBounds.height - resize.bottom - resize.height - resizePadding,
            width: resize.width + resizePadding * 2,
            height: resize.height + resizePadding * 2,
        },
    ];
    return controls.some(control => pointInRect(local, control));
}

export function resizeFromBottomCorner(
    current: Bounds,
    requested: Bounds,
    workArea: Bounds,
    reservedRightWidth = 0
): Bounds {
    const currentRight = current.x + current.width;
    const requestedRight = requested.x + requested.width;
    const resizingFromLeft = Math.abs(requestedRight - currentRight) < Math.abs(requested.x - current.x);
    const maximumHeight = Math.max(MIN_SIMULATION_HEIGHT, workArea.y + workArea.height - current.y);
    const height = Math.min(maximumHeight, Math.max(MIN_SIMULATION_HEIGHT, Math.round(requested.height)));

    if (resizingFromLeft) {
        const maximumWidth = Math.max(MIN_SIMULATION_WIDTH, currentRight - workArea.x);
        const width = Math.min(maximumWidth, Math.max(MIN_SIMULATION_WIDTH, Math.round(requested.width)));
        return { x: currentRight - width, y: current.y, width, height };
    }

    const maximumWidth = Math.max(
        MIN_SIMULATION_WIDTH,
        workArea.x + workArea.width - current.x - reservedRightWidth
    );
    const width = Math.min(maximumWidth, Math.max(MIN_SIMULATION_WIDTH, Math.round(requested.width)));
    return { x: current.x, y: current.y, width, height };
}

export function intersection(a: Bounds, b: Bounds): Bounds | null {
    const x = Math.max(a.x, b.x);
    const y = Math.max(a.y, b.y);
    const right = Math.min(a.x + a.width, b.x + b.width);
    const bottom = Math.min(a.y + a.height, b.y + b.height);
    if (right <= x || bottom <= y) return null;
    return { x, y, width: right - x, height: bottom - y };
}

export function union(a: Bounds, b: Bounds): Bounds {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    const right = Math.max(a.x + a.width, b.x + b.width);
    const bottom = Math.max(a.y + a.height, b.y + b.height);
    return { x, y, width: right - x, height: bottom - y };
}

function area(bounds: Bounds | null): number {
    return bounds ? bounds.width * bounds.height : 0;
}

export function selectDisplay(bounds: Bounds, displays: DisplaySnapshot[]): DisplaySnapshot | null {
    if (displays.length === 0) return null;
    const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
    return [...displays].sort((left, right) => {
        const areaDifference = area(intersection(bounds, right.bounds)) - area(intersection(bounds, left.bounds));
        if (areaDifference !== 0) return areaDifference;
        const leftContains =
            center.x >= left.bounds.x &&
            center.x < left.bounds.x + left.bounds.width &&
            center.y >= left.bounds.y &&
            center.y < left.bounds.y + left.bounds.height;
        const rightContains =
            center.x >= right.bounds.x &&
            center.x < right.bounds.x + right.bounds.width &&
            center.y >= right.bounds.y &&
            center.y < right.bounds.y + right.bounds.height;
        return Number(rightContains) - Number(leftContains);
    })[0];
}

export function clampToWorkArea(bounds: Bounds, workArea: Bounds): Bounds {
    const width = Math.min(Math.max(bounds.width, MIN_SIMULATION_WIDTH), workArea.width);
    const height = Math.min(Math.max(bounds.height, MIN_SIMULATION_HEIGHT), workArea.height);
    return {
        x: Math.min(Math.max(bounds.x, workArea.x), workArea.x + workArea.width - width),
        y: Math.min(Math.max(bounds.y, workArea.y), workArea.y + workArea.height - height),
        width,
        height,
    };
}

export function layoutCombinedBounds(
    requestedCombined: Bounds,
    settingsOpen: boolean,
    workArea: Bounds,
    settingsWidth = SETTINGS_WINDOW_WIDTH
): { combined: Bounds; simulation: Bounds; settings: Bounds | null } {
    const minimumCombinedWidth = settingsOpen ? MIN_SIMULATION_WIDTH + settingsWidth : MIN_SIMULATION_WIDTH;
    const desired = { ...requestedCombined, width: Math.max(requestedCombined.width, minimumCombinedWidth) };
    const combined = clampToWorkArea(desired, workArea);
    if (!settingsOpen) return { combined, simulation: combined, settings: null };

    const resolvedSettingsWidth = Math.min(settingsWidth, Math.max(0, combined.width - MIN_SIMULATION_WIDTH));
    const simulation = { ...combined, width: combined.width - resolvedSettingsWidth };
    const settings = {
        x: simulation.x + simulation.width,
        y: combined.y,
        width: resolvedSettingsWidth,
        height: combined.height,
    };
    return { combined, simulation, settings };
}

export function splitAcrossDisplays(
    bounds: Bounds,
    displays: DisplaySnapshot[],
    dipToScreenPoint?: (point: Point) => Point
): DisplayRegion[] {
    return displays.flatMap(display => {
        const logicalBounds = intersection(bounds, display.bounds);
        if (!logicalBounds) return [];
        const physicalBounds = {
            x: Math.round((logicalBounds.x - display.bounds.x) * display.scaleFactor),
            y: Math.round((logicalBounds.y - display.bounds.y) * display.scaleFactor),
            width: Math.round(logicalBounds.width * display.scaleFactor),
            height: Math.round(logicalBounds.height * display.scaleFactor),
        };
        const physicalDisplayOrigin = dipToScreenPoint
            ? dipToScreenPoint({ x: display.bounds.x, y: display.bounds.y })
            : {
                  x: Math.round(display.bounds.x * display.scaleFactor),
                  y: Math.round(display.bounds.y * display.scaleFactor),
              };
        const physicalScreenBounds = {
            x: physicalDisplayOrigin.x + physicalBounds.x,
            y: physicalDisplayOrigin.y + physicalBounds.y,
            width: physicalBounds.width,
            height: physicalBounds.height,
        };
        const outputBounds = {
            x: Math.round((logicalBounds.x - bounds.x) * display.scaleFactor),
            y: Math.round((logicalBounds.y - bounds.y) * display.scaleFactor),
            width: physicalBounds.width,
            height: physicalBounds.height,
        };
        return [
            {
                displayId: display.id,
                scaleFactor: display.scaleFactor,
                logicalBounds,
                physicalBounds,
                physicalScreenBounds,
                outputBounds,
            },
        ];
    });
}
