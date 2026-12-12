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
	const west = handle.includes('w');
	const east = handle.includes('e');
	const north = handle.includes('n');
	const south = handle.includes('s');
	let left = -start.width / 2;
	let right = start.width / 2;
	let top = -start.height / 2;
	let bottom = start.height / 2;

	if (preserveAspectRatio) {
		const aspect = start.width / start.height;
		let width = Math.max(west ? right - localX : localX - left, minSize);
		let height = Math.max(north ? bottom - localY : localY - top, minSize);
		// An edge drives one dimension; a corner uses the larger proportional change.
		if (handle === 'e' || handle === 'w' || ((west || east) && width / aspect >= height)) {
			height = Math.max(width / aspect, minSize);
		} else {
			width = Math.max(height * aspect, minSize);
		}
		if (west) left = right - width;
		else if (east) right = left + width;
		else {
			left = -width / 2;
			right = width / 2;
		}
		if (north) top = bottom - height;
		else if (south) bottom = top + height;
		else {
			top = -height / 2;
			bottom = height / 2;
		}
	} else {
		if (west) left = Math.min(localX, right - minSize);
		if (east) right = Math.max(localX, left + minSize);
		if (north) top = Math.min(localY, bottom - minSize);
		if (south) bottom = Math.max(localY, top + minSize);
	}

	const width = right - left;
	const height = bottom - top;
	const offsetX = (left + right) / 2;
	const offsetY = (top + bottom) / 2;
	return {
		x: center.x + (offsetX * cos - offsetY * sin) - width / 2,
		y: center.y + (offsetX * sin + offsetY * cos) - height / 2,
		width: Math.max(width, minSize),
		height: Math.max(height, minSize),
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
