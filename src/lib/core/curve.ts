import type { CubicBezierSegment, CurvePath, Point } from './types';

export function buildSegmentsFromPoints(points: Point[]): CubicBezierSegment[] {
	const segments: CubicBezierSegment[] = [];
	for (let index = 1; index < points.length; index += 1) {
		const start = points[index - 1];
		const end = points[index];
		const dx = end.x - start.x;
		const dy = end.y - start.y;
		segments.push({
			start,
			control1: { x: start.x + dx / 3, y: start.y + dy / 3 },
			control2: { x: start.x + (dx * 2) / 3, y: start.y + (dy * 2) / 3 },
			end
		});
	}
	return segments;
}

export function moveCurveAnchor(curve: CurvePath, index: number, point: Point): CurvePath {
	const count = curve.segments.length;
	if (!count) return curve;

	const next = curve.closed ? index % count : index;
	const previous = curve.closed && next === 0 ? count - 1 : next - 1;
	const anchor = curve.segments[next]?.start ?? curve.segments[previous].end;
	const dx = point.x - anchor.x;
	const dy = point.y - anchor.y;
	if (dx === 0 && dy === 0) {
		const end = curve.segments[previous]?.end;
		if (!end || (end.x === point.x && end.y === point.y)) return curve;
	}

	const segments = curve.segments.slice();
	if (next < count) {
		const segment = segments[next];
		segments[next] = {
			...segment,
			start: point,
			control1: { x: segment.control1.x + dx, y: segment.control1.y + dy }
		};
	}
	if (previous >= 0) {
		const segment = segments[previous];
		segments[previous] = {
			...segment,
			end: point,
			control2: { x: segment.control2.x + dx, y: segment.control2.y + dy }
		};
	}
	return { ...curve, segments };
}

export function moveCurveControlHandle(
	curve: CurvePath,
	kind: 'control1' | 'control2',
	index: number,
	point: Point
): CurvePath {
	const current = curve.segments[index][kind];
	if (current.x === point.x && current.y === point.y) return curve;
	const segments = curve.segments.slice();
	segments[index] = { ...segments[index], [kind]: point };
	return { ...curve, segments };
}
