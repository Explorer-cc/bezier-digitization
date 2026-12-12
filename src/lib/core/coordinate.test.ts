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
	unitRealLength: 1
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

	it('translates a reversed axis without changing the calibrated scale', () => {
		const reversed = moveUnit({ ...system, unitRealLength: 3 }, { x: 40, y: 20 });
		const moved = moveOrigin(reversed, { x: 70, y: 30 });
		expect(moved.xAxisPoint).toEqual({ x: 10, y: 30 });
		expect(coordinateToCanvas({ x: 3, y: 3 }, moved)).toEqual({ x: 10, y: 90 });
		expect(reversed.originCanvas).toEqual({ x: 100, y: 100 });
	});

	it('keeps the unit handle horizontal and at least eight pixels from the origin', () => {
		expect(moveUnit(system, { x: 99, y: 0 })).toMatchObject({
			xAxisPoint: { x: 92, y: 100 },
			unitCanvasLength: 8
		});
		expect(moveUnit(system, system.originCanvas).xAxisPoint).toEqual({ x: 108, y: 100 });
	});
});
