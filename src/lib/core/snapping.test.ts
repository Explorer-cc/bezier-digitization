import { describe, expect, it } from 'vitest';
import { closeSnap, controlSnap, getSnapRadius, gridSnap } from './snapping';
import type { CurvePath } from './types';

describe('point snapping', () => {
	it('keeps the closure threshold inclusive and constant in screen space', () => {
		const target = { x: 3, y: 4 };
		const point = { x: 0, y: 0 };
		expect(closeSnap(point, target, getSnapRadius(7.5, 2))).toBe(true);
		expect(closeSnap(point, target, getSnapRadius(7.5, 2.01))).toBe(false);
	});

	it('rounds in calibrated units but applies the radial cutoff on the canvas', () => {
		const system = {
			originCanvas: { x: 100, y: 100 },
			xAxisPoint: { x: 180, y: 100 },
			unitCanvasLength: 80,
			axisUnits: { x: 2, y: 4 }
		};
		const point = { x: 63, y: 24 };
		expect(gridSnap(point, system, 5)).toEqual({
			gridCoordinate: { x: -1, y: 4 },
			targetPoint: { x: 60, y: 20 }
		});
		expect(gridSnap(point, system, 4)).toBeNull();
	});
});

const origin = { x: 0, y: 0 };
const joint = { x: 20, y: 20 };
const curve: CurvePath = {
	id: 'loop',
	name: 'Loop',
	stroke: 'black',
	strokeWidth: 1,
	closed: false,
	segments: [
		{ start: origin, control1: { x: -5, y: 5 }, control2: { x: 10, y: 19 }, end: joint },
		{ start: joint, control1: { x: 25, y: 25 }, control2: { x: 3, y: 4 }, end: origin }
	]
};
const first = { kind: 'control1', index: 0 } as const;
const last = { kind: 'control2', index: 1 } as const;
const bounds = { left: -30, right: 50, top: -20, bottom: 40 };
const options = {
	snapOrthogonalControlPoints: true,
	snapCollinearControlPoints: true,
	snapAngleTolerance: 8
};

describe('control snapping', () => {
	it('prefers an axis to an exact tangent and preserves the dragged radius', () => {
		const handle = { kind: 'control1', index: 1 } as const;
		const point = { x: 30, y: 21 };
		expect(controlSnap(curve, handle, point, options, bounds)).toEqual({
			orientation: 'horizontal',
			snappedPoint: { x: 20 + Math.hypot(10, 1), y: 20 },
			guideStart: { x: 50, y: 20 },
			guideEnd: { x: -30, y: 20 }
		});
		expect(
			controlSnap(curve, handle, point, { ...options, snapOrthogonalControlPoints: false }, bounds)
				?.orientation
		).toBe('collinear');
	});

	it('wraps both sides of the negative x axis and keeps the vertical drag direction', () => {
		for (const y of [-1, 1]) {
			const snap = controlSnap(curve, first, { x: -10, y }, options, bounds);
			expect(snap?.snappedPoint).toEqual({ x: -Math.hypot(10, 1), y: 0 });
		}
		expect(controlSnap(curve, first, { x: 1, y: -10 }, options, bounds)).toEqual({
			orientation: 'vertical',
			snappedPoint: { x: 0, y: -Math.hypot(1, 10) },
			guideStart: { x: 0, y: -20 },
			guideEnd: { x: 0, y: 40 }
		});
	});

	it('uses the next control at an interior joint of an open curve', () => {
		const handle = { kind: 'control2', index: 0 } as const;
		const snap = controlSnap(curve, handle, { x: 12, y: 13 }, options, bounds);
		expect(snap?.orientation).toBe('collinear');
		expect(snap?.snappedPoint.x).toBeCloseTo(20 - Math.sqrt(113 / 2));
		expect(snap?.snappedPoint.y).toBeCloseTo(20 - Math.sqrt(113 / 2));
	});

	it('only wraps the first and last controls across a closed seam', () => {
		const closed = { ...curve, closed: true };
		for (const [handle, point] of [
			[first, { x: 6, y: 8 }],
			[last, { x: 7, y: -7 }]
		] as const) {
			expect(controlSnap(curve, handle, point, options, bounds)).toBeNull();
			expect(controlSnap(closed, handle, point, options, bounds)?.orientation).toBe('collinear');
		}
	});

	it('clips the diagonal guide to the viewport for either tangent direction', () => {
		const closed = { ...curve, closed: true };
		for (const sign of [-1, 1]) {
			const point = { x: sign * 6, y: sign * 8 };
			expect(controlSnap(closed, first, point, options, bounds)).toEqual({
				orientation: 'collinear',
				snappedPoint: point,
				guideStart: { x: 30, y: 40 },
				guideEnd: { x: -15, y: -20 }
			});
		}
	});

	it('rejects a collapsed handle and a direction outside both tolerances', () => {
		const closed = { ...curve, closed: true };
		expect(controlSnap(closed, first, origin, options, bounds)).toBeNull();
		expect(controlSnap(closed, first, { x: 5, y: 3 }, options, bounds)).toBeNull();
	});
});
