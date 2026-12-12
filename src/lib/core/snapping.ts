import { canvasToCoordinate, coordinateToCanvas, distance } from './coordinate';
import type { CoordinateSystem, CurvePath, Point } from './types';

export const screenPixelsPerPoint = 96 / 72;
const epsilon = 1e-6;

type Bounds = { left: number; top: number; right: number; bottom: number };
type ControlHandle = { kind: 'control1' | 'control2'; index: number };
type ControlOptions = {
	snapOrthogonalControlPoints: boolean;
	snapCollinearControlPoints: boolean;
	snapAngleTolerance: number;
};
type ControlSnap = {
	snappedPoint: Point;
	guideStart: Point;
	guideEnd: Point;
	orientation: 'horizontal' | 'vertical' | 'collinear';
};

export function getSnapRadius(distancePt: number, zoom: number) {
	return (distancePt * screenPixelsPerPoint) / zoom;
}

export function closeSnap(point: Point, target: Point, radius: number) {
	return distance(point, target) <= radius;
}

export function gridSnap(point: Point, system: CoordinateSystem, radius: number) {
	const coordinate = canvasToCoordinate(point, system);
	const gridCoordinate = { x: Math.round(coordinate.x), y: Math.round(coordinate.y) };
	const targetPoint = coordinateToCanvas(gridCoordinate, system);
	return closeSnap(point, targetPoint, radius) ? { targetPoint, gridCoordinate } : null;
}

function rayEnd(origin: Point, dx: number, dy: number, bounds: Bounds): Point {
	let nearest = Infinity;
	function consider(t: number) {
		if (t <= 0 || t >= nearest) return;
		const x = origin.x + dx * t;
		const y = origin.y + dy * t;
		if (
			x >= bounds.left - epsilon &&
			x <= bounds.right + epsilon &&
			y >= bounds.top - epsilon &&
			y <= bounds.bottom + epsilon
		)
			nearest = t;
	}
	if (Math.abs(dx) > epsilon) {
		consider((bounds.left - origin.x) / dx);
		consider((bounds.right - origin.x) / dx);
	}
	if (Math.abs(dy) > epsilon) {
		consider((bounds.top - origin.y) / dy);
		consider((bounds.bottom - origin.y) / dy);
	}
	return nearest === Infinity ? origin : { x: origin.x + dx * nearest, y: origin.y + dy * nearest };
}

function snapAlong(
	anchor: Point,
	dx: number,
	dy: number,
	length: number,
	orientation: ControlSnap['orientation'],
	bounds: Bounds
): ControlSnap {
	return {
		snappedPoint: { x: anchor.x + dx * length, y: anchor.y + dy * length },
		guideStart: rayEnd(anchor, dx, dy, bounds),
		guideEnd: rayEnd(anchor, -dx, -dy, bounds),
		orientation
	};
}

const axisAngles = [0, 90, 180, -90];

function nearestAxis(dx: number, dy: number, tolerance: number) {
	const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
	let best = 0;
	let difference = Infinity;
	for (const axis of axisAngles) {
		const delta = Math.abs(((angle - axis + 540) % 360) - 180);
		if (delta < difference) {
			best = axis;
			difference = delta;
		}
	}
	if (difference > tolerance) return null;
	return best === 0 || best === 180 ? 'horizontal' : 'vertical';
}

function oppositeControl(curve: CurvePath, { kind, index }: ControlHandle) {
	const { segments, closed } = curve;
	if (kind === 'control1') {
		if (index === 0 && !closed) return null;
		return segments[index === 0 ? segments.length - 1 : index - 1].control2;
	}
	if (index === segments.length - 1 && !closed) return null;
	return segments[index === segments.length - 1 ? 0 : index + 1].control1;
}

export function controlSnap(
	curve: CurvePath,
	handle: ControlHandle,
	point: Point,
	options: ControlOptions,
	bounds: Bounds
): ControlSnap | null {
	if (!options.snapOrthogonalControlPoints && !options.snapCollinearControlPoints) return null;
	const segment = curve.segments[handle.index];
	if (!segment) return null;
	const anchor = handle.kind === 'control1' ? segment.start : segment.end;
	const dx = point.x - anchor.x;
	const dy = point.y - anchor.y;
	const length = Math.hypot(dx, dy);
	if (length < epsilon) return null;

	const tolerance = options.snapAngleTolerance;
	if (options.snapOrthogonalControlPoints) {
		const axis = nearestAxis(dx, dy, tolerance);
		if (axis === 'horizontal') return snapAlong(anchor, Math.sign(dx), 0, length, axis, bounds);
		if (axis === 'vertical') return snapAlong(anchor, 0, Math.sign(dy), length, axis, bounds);
	}

	if (!options.snapCollinearControlPoints) return null;
	const opposite = oppositeControl(curve, handle);
	if (!opposite) return null;
	const oppositeLength = distance(opposite, anchor);
	if (oppositeLength < epsilon) return null;
	const ux = (opposite.x - anchor.x) / oppositeLength;
	const uy = (opposite.y - anchor.y) / oppositeLength;
	const dot = ux * (dx / length) + uy * (dy / length);
	const angle = (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
	// Keep the guide oriented toward the neighbor even when dragging away from it.
	if (angle <= tolerance) return snapAlong(anchor, ux, uy, length, 'collinear', bounds);
	if (angle >= 180 - tolerance) return snapAlong(anchor, ux, uy, -length, 'collinear', bounds);
	return null;
}
