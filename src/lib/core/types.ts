export type Point = {
	x: number;
	y: number;
};

export type CubicBezierSegment = {
	start: Point;
	control1: Point;
	control2: Point;
	end: Point;
};

export type CurvePath = {
	id: string;
	name: string;
	segments: CubicBezierSegment[];
	stroke: string;
	strokeWidth: number;
	closed: boolean;
};

export type CoordinateSystem = {
	originCanvas: Point;
	xAxisPoint: Point;
	unitCanvasLength: number;
	/** Coordinate units along each axis for the same canvas reference length. */
	axisUnits: Point;
};

export type CanvasImage = {
	id: string;
	name: string;
	src: string;
	x: number;
	y: number;
	width: number;
	height: number;
	rotation: number;
	opacity: number;
	locked: boolean;
};

export type CanvasObjectType = 'image' | 'curve';

export type ToolMode = 'brush' | 'point' | 'pan';

export type ExportFormat = 'tikz' | 'luadraw' | 'cetz';

export type ExportOptions = {
	precision: number;
	format: ExportFormat;
};

export type ImageResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
export type ImageHandle = 'move' | 'rotate' | ImageResizeHandle;
export type ImageTransformSnapshot = Pick<CanvasImage, 'x' | 'y' | 'width' | 'height' | 'rotation'>;

export type CurveHandle = {
	curveId: string;
	kind: 'anchor' | 'control1' | 'control2';
	index: number;
};
