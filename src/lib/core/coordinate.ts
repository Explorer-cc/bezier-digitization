import type { CoordinateSystem, Point } from './types';

export const defaultCoordinateSystem: CoordinateSystem = {
	originCanvas: { x: 0, y: 0 },
	xAxisPoint: { x: 100, y: 0 },
	unitCanvasLength: 100,
	axisUnits: { x: 1, y: 1 }
};

export function initialCoordinates(size: { width: number; height: number }): CoordinateSystem {
	return moveOrigin(defaultCoordinateSystem, { x: size.width / 2, y: size.height / 2 });
}

export function moveOrigin(system: CoordinateSystem, point: Point): CoordinateSystem {
	return {
		...system,
		originCanvas: point,
		xAxisPoint: { x: point.x + system.unitCanvasLength, y: point.y }
	};
}

export function moveUnit(system: CoordinateSystem, point: Point): CoordinateSystem {
	const { x, y } = system.originCanvas;
	const length = Math.max(point.x - x, 8);
	return {
		...system,
		xAxisPoint: { x: x + length, y },
		unitCanvasLength: length
	};
}

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function unitSpacing(system: CoordinateSystem, axis: keyof Point): number {
	return system.unitCanvasLength / system.axisUnits[axis];
}

export function canvasToCoordinate(point: Point, system: CoordinateSystem): Point {
	return {
		x: (point.x - system.originCanvas.x) / unitSpacing(system, 'x'),
		y: -(point.y - system.originCanvas.y) / unitSpacing(system, 'y')
	};
}

export function coordinateToCanvas(point: Point, system: CoordinateSystem): Point {
	return {
		x: system.originCanvas.x + point.x * unitSpacing(system, 'x'),
		y: system.originCanvas.y - point.y * unitSpacing(system, 'y')
	};
}
