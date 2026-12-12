import { describe, expect, it } from 'vitest';
import { buildSegmentsFromPoints, moveCurveAnchor, moveCurveControlHandle } from './curve';
import type { CurvePath } from './types';

const start = { x: 0, y: 0 };
const joint = { x: 6, y: 3 };
const end = { x: 3, y: 9 };
const curve: CurvePath = {
	id: 'c',
	name: 'Curve',
	stroke: '#000',
	strokeWidth: 1,
	closed: false,
	segments: buildSegmentsFromPoints([start, joint, end])
};

describe('curve geometry', () => {
	it('places controls at thirds of each straight segment', () => {
		expect(curve.segments).toEqual([
			{ start, control1: { x: 2, y: 1 }, control2: { x: 4, y: 2 }, end: joint },
			{ start: joint, control1: { x: 5, y: 5 }, control2: { x: 4, y: 7 }, end }
		]);
		expect(buildSegmentsFromPoints([start])).toEqual([]);
	});

	it('moves both sides of a joint with their tangent handles without changing the input', () => {
		const point = { x: 8, y: 2 };
		const moved = moveCurveAnchor(curve, 1, point);
		expect(moved.segments).toEqual([
			{ start, control1: { x: 2, y: 1 }, control2: { x: 6, y: 1 }, end: point },
			{ start: point, control1: { x: 7, y: 4 }, control2: { x: 4, y: 7 }, end }
		]);
		expect(curve.segments[0].end).toEqual({ x: 6, y: 3 });
		expect(curve.segments[1].control1).toEqual({ x: 5, y: 5 });
	});

	it('keeps open endpoints independent', () => {
		const first = moveCurveAnchor(curve, 0, { x: -1, y: 1 });
		const last = moveCurveAnchor(first, 2, { x: 5, y: 8 });
		expect(last.segments).toEqual([
			{ start: { x: -1, y: 1 }, control1: { x: 1, y: 2 }, control2: { x: 4, y: 2 }, end: joint },
			{ start: joint, control1: { x: 5, y: 5 }, control2: { x: 6, y: 6 }, end: { x: 5, y: 8 } }
		]);
	});

	it.each([0, 3])('wraps closed anchor %i across the seam', (index) => {
		const closed = {
			...curve,
			closed: true,
			segments: buildSegmentsFromPoints([start, joint, end, start])
		};
		const point = { x: 1, y: -2 };
		const moved = moveCurveAnchor(closed, index, point);
		expect(moved.segments[0]).toMatchObject({ start: point, control1: { x: 3, y: -1 } });
		expect(moved.segments[2]).toMatchObject({ end: point, control2: { x: 2, y: 1 } });
		expect(moved.segments[1]).toEqual(closed.segments[1]);
	});

	it('moves both handles of a single-segment loop', () => {
		const loop = { ...curve, closed: true, segments: [{ ...curve.segments[0], end: start }] };
		const point = { x: 1, y: 1 };
		expect(moveCurveAnchor(loop, 0, point).segments).toEqual([
			{ start: point, control1: { x: 3, y: 2 }, control2: { x: 5, y: 3 }, end: point }
		]);
	});

	it.each(['control1', 'control2'] as const)('changes only the requested %s handle', (kind) => {
		const point = { x: 4, y: -3 };
		const moved = moveCurveControlHandle(curve, kind, 1, point);
		expect(moved.segments).toEqual([curve.segments[0], { ...curve.segments[1], [kind]: point }]);
		expect(curve.segments[1][kind]).not.toEqual(point);
	});
});
