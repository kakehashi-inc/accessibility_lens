import { describe, expect, it } from 'vitest';
import {
    intersection,
    isPointInSimulationControl,
    layoutCombinedBounds,
    resizeFromBottomCorner,
    selectDisplay,
    splitAcrossDisplays,
    union,
} from './geometry';
import type { DisplaySnapshot } from './types';

const displays: DisplaySnapshot[] = [
    {
        id: 'left',
        bounds: { x: 0, y: 0, width: 1920, height: 1080 },
        workArea: { x: 0, y: 0, width: 1920, height: 1040 },
        scaleFactor: 1,
        rotation: 0,
        internal: false,
    },
    {
        id: 'right',
        bounds: { x: 1920, y: 0, width: 1440, height: 900 },
        workArea: { x: 1920, y: 0, width: 1440, height: 860 },
        scaleFactor: 2,
        rotation: 0,
        internal: true,
    },
];

describe('geometry', () => {
    it('calculates intersections and unions', () => {
        expect(intersection({ x: 10, y: 10, width: 50, height: 50 }, { x: 30, y: 0, width: 50, height: 30 })).toEqual({
            x: 30,
            y: 10,
            width: 30,
            height: 20,
        });
        expect(union({ x: 10, y: 10, width: 20, height: 20 }, { x: 25, y: 0, width: 10, height: 15 })).toEqual({
            x: 10,
            y: 0,
            width: 25,
            height: 30,
        });
    });

    it('keeps Settings to the right without overlap', () => {
        const layout = layoutCombinedBounds({ x: 100, y: 100, width: 900, height: 600 }, true, displays[0].workArea);
        expect(layout.simulation.width).toBe(516);
        expect(layout.settings).toEqual({ x: 616, y: 100, width: 384, height: 600 });
        expect(intersection(layout.simulation, layout.settings!)).toBeNull();
    });

    it('selects the display with the largest overlap', () => {
        expect(selectDisplay({ x: 1800, y: 100, width: 800, height: 500 }, displays)?.id).toBe('right');
    });

    it('splits logical bounds into per-display physical regions', () => {
        const regions = splitAcrossDisplays({ x: 1800, y: 100, width: 400, height: 300 }, displays, point =>
            point.x >= 1920 ? { x: 1920 + (point.x - 1920) * 2, y: point.y * 2 } : point
        );
        expect(regions).toHaveLength(2);
        expect(regions[0].physicalBounds).toEqual({ x: 1800, y: 100, width: 120, height: 300 });
        expect(regions[1].physicalBounds).toEqual({ x: 0, y: 200, width: 560, height: 600 });
        expect(regions[0].physicalScreenBounds).toEqual({ x: 1800, y: 100, width: 120, height: 300 });
        expect(regions[1].physicalScreenBounds).toEqual({ x: 1920, y: 200, width: 560, height: 600 });
    });

    it('accepts input only around the four simulation controls', () => {
        const bounds = { x: 100, y: 80, width: 900, height: 600 };
        expect(isPointInSimulationControl({ x: 120, y: 100 }, bounds)).toBe(true);
        expect(isPointInSimulationControl({ x: 970, y: 100 }, bounds)).toBe(true);
        expect(isPointInSimulationControl({ x: 110, y: 670 }, bounds)).toBe(true);
        expect(isPointInSimulationControl({ x: 990, y: 670 }, bounds)).toBe(true);
        expect(isPointInSimulationControl({ x: 121, y: 670 }, bounds)).toBe(false);
        expect(isPointInSimulationControl({ x: 979, y: 670 }, bounds)).toBe(false);
        expect(isPointInSimulationControl({ x: 500, y: 300 }, bounds)).toBe(false);
    });

    it('resizes from either bottom corner while preserving the opposite horizontal edge', () => {
        const current = { x: 200, y: 100, width: 600, height: 400 };
        const workArea = { x: 0, y: 0, width: 1200, height: 800 };

        expect(resizeFromBottomCorner(current, { x: 100, y: 100, width: 700, height: 500 }, workArea)).toEqual({
            x: 100,
            y: 100,
            width: 700,
            height: 500,
        });
        expect(resizeFromBottomCorner(current, { x: 200, y: 100, width: 700, height: 500 }, workArea)).toEqual({
            x: 200,
            y: 100,
            width: 700,
            height: 500,
        });
    });
});
