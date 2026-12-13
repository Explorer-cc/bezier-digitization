import { describe, expect, it } from 'vitest';
import {
	fitImage,
	getImageNudgeDelta,
	getImageSelectionGeometry,
	resizeImage,
	rotateImage
} from './image';
import type { CanvasImage, ImageTransformSnapshot, Point } from './types';

describe('image keyboard nudging', () => {
	it('maps arrow keys to one screen pixel in project coordinates', () => {
		expect(getImageNudgeDelta('ArrowUp', 2)).toEqual({ x: 0, y: -0.5 });
		expect(getImageNudgeDelta('ArrowDown', 2)).toEqual({ x: 0, y: 0.5 });
		expect(getImageNudgeDelta('ArrowLeft', 2)).toEqual({ x: -0.5, y: 0 });
		expect(getImageNudgeDelta('ArrowRight', 2)).toEqual({ x: 0.5, y: 0 });
	});

	it('uses ten screen pixels for accelerated nudging', () => {
		expect(getImageNudgeDelta('ArrowRight', 2, true)).toEqual({ x: 5, y: 0 });
	});

	it('ignores unsupported keys and invalid zoom values', () => {
		expect(getImageNudgeDelta('Enter', 1)).toBeNull();
		expect(getImageNudgeDelta('ArrowUp', 0)).toBeNull();
	});
});

const start: ImageTransformSnapshot = { x: 10, y: 20, width: 100, height: 50, rotation: 0 };
const rotated = { ...start, rotation: 90 };

function expectPoint(point: Point, x: number, y: number) {
	expect(point.x).toBeCloseTo(x);
	expect(point.y).toBeCloseTo(y);
}

describe('image selection', () => {
	const image: CanvasImage = {
		...rotated,
		id: 'ref',
		name: 'reference',
		src: '',
		opacity: 1,
		locked: false
	};

	it('rotates corners, edge midpoints and the rotation stem about the image center', () => {
		const { corners, handles, rotationStemStart, rotationHandle } = getImageSelectionGeometry(
			image,
			2
		);
		expectPoint(corners.nw, 85, -5);
		expectPoint(corners.ne, 85, 95);
		expectPoint(corners.se, 35, 95);
		expectPoint(corners.sw, 35, -5);
		expect(handles).toMatchObject(corners);
		expectPoint(handles.n, 85, 45);
		expectPoint(handles.e, 60, 95);
		expectPoint(handles.s, 35, 45);
		expectPoint(handles.w, 60, -5);
		expectPoint(rotationStemStart, 85, 45);
		expectPoint(rotationHandle, 99, 45);
		expectPoint(getImageSelectionGeometry(image, 0.5).rotationHandle, 141, 45);
	});
});

describe('image resizing', () => {
	it.each([
		['nw', 0, 0, 0, 0, 110, 70],
		['n', 0, 0, 10, 0, 100, 70],
		['ne', 140, 0, 10, 0, 130, 70],
		['e', 140, 0, 10, 20, 130, 50],
		['se', 140, 90, 10, 20, 130, 70],
		['s', 0, 90, 10, 20, 100, 70],
		['sw', 0, 90, 0, 20, 110, 70],
		['w', 0, 0, 0, 20, 110, 50]
	] as const)('moves only the sides selected by %s', (handle, px, py, x, y, width, height) => {
		expect(resizeImage(start, handle, { x: px, y: py }, false, 1)).toEqual({
			x,
			y,
			width,
			height,
			rotation: 0
		});
	});

	it.each([
		['ne', 105, 155, -5, 35, 160, 80],
		['sw', -15, -15, -65, -55, 200, 100],
		['n', 115, 300, -5, 5, 160, 80],
		['e', 300, 155, -20, 35, 160, 80],
		['se', 100, -15, 67, 1, 24, 12],
		['e', 60, -15, 48, 1, 24, 12],
		['w', 60, 77, 48, 77, 24, 12]
	] as const)(
		'anchors the opposite rotated handle on Shift-drag of %s to (%i, %i)',
		(handle, px, py, x, y, width, height) => {
			const result = resizeImage(rotated, handle, { x: px, y: py }, true, 2);
			expectPoint(result, x, y);
			expect(result.width).toBeCloseTo(width);
			expect(result.height).toBeCloseTo(height);
			expect(result.rotation).toBe(90);
		}
	);

	it.each([
		['n', 300, 250, 36, 124],
		['s', -100, 0, 36, 20],
		['nw', 120, 240, 62, 124]
	] as const)('clamps a portrait Shift-drag from %s proportionally', (handle, px, py, x, y) => {
		const portrait = { ...start, width: 100, height: 200 };
		expect(resizeImage(portrait, handle, { x: px, y: py }, true, 0.5)).toEqual({
			x,
			y,
			width: 48,
			height: 96,
			rotation: 0
		});
	});

	it('stops a free corner drag at 24 screen pixels rather than flipping the image', () => {
		expect(resizeImage(start, 'nw', { x: 150, y: 120 }, false, 0.5)).toEqual({
			x: 62,
			y: 22,
			width: 48,
			height: 48,
			rotation: 0
		});
	});
});

describe('image rotation', () => {
	it.each([
		[170, -90, 61, 45, -100],
		[-170, 90, 61, 45, 100],
		[-90, 0, 60, 44, 180],
		[30, 135, 59, 44, 120]
	])('wraps %i degrees after dragging from %i degrees', (rotation, angle, x, y, expected) => {
		expect(rotateImage({ ...start, rotation }, angle, { x, y })).toEqual({
			...start,
			rotation: expected
		});
	});
});

describe('image fit and reset', () => {
	const size = { width: 400, height: 200 };
	const center = { x: 100, y: 80 };

	it('fits inside the padded viewport and retains a minimum available size', () => {
		expect(fitImage(size, center, { width: 264, height: 240 })).toEqual({
			x: 0,
			y: 30,
			width: 200,
			height: 100,
			rotation: 0
		});
		expect(fitImage(size, center, { width: 400, height: 50 })).toEqual({
			x: 36,
			y: 48,
			width: 128,
			height: 64,
			rotation: 0
		});
	});

	it('centers at natural size on reset or when fitting into a larger view', () => {
		const natural = { x: -100, y: -20, ...size, rotation: 0 };
		expect(fitImage(size, center)).toEqual(natural);
		expect(fitImage(size, center, { width: 800, height: 600 })).toEqual(natural);
	});
});
