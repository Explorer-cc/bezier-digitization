import { describe, expect, it } from 'vitest';
import {
	canvasToCoordinate,
	coordinateToCanvas,
	defaultCoordinateSystem,
	initialCoordinates,
	moveOrigin,
	moveUnit
} from './coordinate';
import type { CoordinateSystem } from './types';

const system: CoordinateSystem = {
	originCanvas: { x: 100, y: 100 },
	xAxisPoint: { x: 200, y: 100 },
	unitCanvasLength: 100,
	axisUnits: { x: 1, y: 1 }
};

describe('coordinate conversion', () => {
	it('converts canvas points into calibrated coordinates', () => {
		expect(canvasToCoordinate({ x: 200, y: 100 }, system)).toEqual({ x: 1, y: -0 });
		expect(canvasToCoordinate({ x: 100, y: 0 }, system)).toEqual({ x: 0, y: 1 });
	});

	it('round-trips calibrated coordinates', () => {
		const canvas = coordinateToCanvas({ x: 2, y: -1 }, system);
		expect(canvas.x).toBeCloseTo(300);
		expect(canvas.y).toBeCloseTo(200);
	});

	it('converts independent axis units in both directions around a nonzero origin', () => {
		const calibrated = { ...system, axisUnits: { x: 2, y: 0.5 } };
		const point = { x: 150, y: -100 };
		expect(canvasToCoordinate(point, calibrated)).toEqual({ x: 1, y: 1 });
		expect(coordinateToCanvas({ x: -2, y: -0.5 }, calibrated)).toEqual({ x: 0, y: 200 });
	});
});

describe('calibration handles', () => {
	it('centers the default horizontal axis without rounding the canvas center', () => {
		const initial = initialCoordinates({ width: 301, height: 205 });
		expect(initial.originCanvas).toEqual({ x: 150.5, y: 102.5 });
		expect(initial.xAxisPoint).toEqual({
			x: 150.5 + defaultCoordinateSystem.unitCanvasLength,
			y: 102.5
		});
	});

	it('translates both handles without changing the calibrated scales', () => {
		const scaled = moveUnit({ ...system, axisUnits: { x: 3, y: 2 } }, { x: 160, y: 20 });
		const moved = moveOrigin(scaled, { x: 70, y: 30 });
		expect(moved.xAxisPoint).toEqual({ x: 130, y: 30 });
		expect(coordinateToCanvas({ x: 3, y: 2 }, moved)).toEqual({ x: 130, y: -30 });
		expect(scaled.originCanvas).toEqual({ x: 100, y: 100 });
	});

	it.each([30, 100, 103])('clamps a drag to x=%i to the right of the origin', (x) => {
		const clamped = moveUnit(system, { x, y: 0 });
		expect(clamped.xAxisPoint).toEqual({ x: 108, y: 100 });
		expect(clamped.unitCanvasLength).toBe(8);
		expect(canvasToCoordinate({ x: 108, y: 92 }, clamped)).toEqual({ x: 1, y: 1 });
	});
});
