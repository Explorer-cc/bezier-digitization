import type { CanvasImage, ImageResizeHandle, ImageTransformSnapshot, Point } from './types';

const imageNudgeDirections: Record<string, Point> = {
	arrowup: { x: 0, y: -1 },
	arrowdown: { x: 0, y: 1 },
	arrowleft: { x: -1, y: 0 },
	arrowright: { x: 1, y: 0 }
};

export function getImageNudgeDelta(key: string, zoom: number, accelerated = false): Point | null {
	const direction = imageNudgeDirections[key.toLowerCase()];
	if (!direction || zoom <= 0) return null;
	const projectStep = (accelerated ? 10 : 1) / zoom;
	return {
		x: direction.x * projectStep,
		y: direction.y * projectStep
	};
}

type Size = Pick<CanvasImage, 'width' | 'height'>;

export function getImageCenter(source: Pick<CanvasImage, 'x' | 'y' | 'width' | 'height'>): Point {
	return {
		x: source.x + source.width / 2,
		y: source.y + source.height / 2
	};
}

function midpoint(a: Point, b: Point): Point {
	return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function getImageSelectionGeometry(source: CanvasImage, zoom: number) {
	const center = getImageCenter(source);
	const radians = (source.rotation * Math.PI) / 180;
	const cos = Math.cos(radians);
	const sin = Math.sin(radians);
	function corner(x: number, y: number): Point {
		const dx = x - center.x;
		const dy = y - center.y;
		return {
			x: center.x + dx * cos - dy * sin,
			y: center.y + dx * sin + dy * cos
		};
	}

	const { x, y, width, height } = source;
	const corners = {
		nw: corner(x, y),
		ne: corner(x + width, y),
		se: corner(x + width, y + height),
		sw: corner(x, y + height)
	};
	const handles = {
		...corners,
		n: midpoint(corners.nw, corners.ne),
		e: midpoint(corners.ne, corners.se),
		s: midpoint(corners.sw, corners.se),
		w: midpoint(corners.nw, corners.sw)
	};
	const stemLength = 28 / zoom;
	return {
		corners,
		handles,
		rotationStemStart: handles.n,
		rotationHandle: {
			x: handles.n.x + stemLength * sin,
			y: handles.n.y - stemLength * cos
		}
	};
}

export function resizeImage(
	start: ImageTransformSnapshot,
	handle: ImageResizeHandle,
	point: Point,
	preserveAspectRatio: boolean,
	zoom: number
): ImageTransformSnapshot {
	// Work in axes centered on the unrotated image, keeping the opposite handle fixed.
	const center = getImageCenter(start);
	const radians = (start.rotation * Math.PI) / 180;
	const cos = Math.cos(radians);
	const sin = Math.sin(radians);
	const dx = point.x - center.x;
	const dy = point.y - center.y;
	const localX = dx * cos + dy * sin;
	const localY = dy * cos - dx * sin;
	const minSize = 24 / zoom;
	const dirX = handle.includes('w') ? -1 : handle.includes('e') ? 1 : 0;
	const dirY = handle.includes('n') ? -1 : handle.includes('s') ? 1 : 0;
	const dragWidth = dirX ? start.width / 2 + dirX * localX : 0;
	const dragHeight = dirY ? start.height / 2 + dirY * localY : 0;
	let width: number;
	let height: number;

	if (preserveAspectRatio) {
		// Edges drive one axis, corners drive both. Clamp the scale, not each side.
		const scale = Math.max(
			dragWidth / start.width,
			dragHeight / start.height,
			minSize / Math.min(start.width, start.height)
		);
		width = start.width * scale;
		height = start.height * scale;
	} else {
		width = Math.max(dirX ? dragWidth : start.width, minSize);
		height = Math.max(dirY ? dragHeight : start.height, minSize);
	}

	// Shift the center by half the size change to keep the opposite handle fixed.
	const offsetX = (dirX * (width - start.width)) / 2;
	const offsetY = (dirY * (height - start.height)) / 2;
	return {
		x: center.x + (offsetX * cos - offsetY * sin) - width / 2,
		y: center.y + (offsetX * sin + offsetY * cos) - height / 2,
		width,
		height,
		rotation: start.rotation
	};
}

export function rotateImage(
	start: ImageTransformSnapshot,
	startAngle: number,
	point: Point
): ImageTransformSnapshot {
	const center = getImageCenter(start);
	const angle = Math.atan2(point.y - center.y, point.x - center.x) * (180 / Math.PI);
	let rotation = (start.rotation + (angle - startAngle)) % 360;
	if (rotation > 180) rotation -= 360;
	if (rotation <= -180) rotation += 360;
	return { ...start, rotation };
}

export function fitImage(size: Size, center: Point, view?: Size): ImageTransformSnapshot {
	const padding = 32;
	const scale = view
		? Math.min(
				Math.max(view.width - padding * 2, 64) / size.width,
				Math.max(view.height - padding * 2, 64) / size.height,
				1
			)
		: 1;
	const width = size.width * scale;
	const height = size.height * scale;
	return {
		x: center.x - width / 2,
		y: center.y - height / 2,
		width,
		height,
		rotation: 0
	};
}
