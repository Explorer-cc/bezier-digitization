import { distance } from '../core/coordinate';
import type { CurveHandle, ImageHandle, ImageResizeHandle, Point } from '../core/types';
import type { EditorState } from '../editor/state.svelte';
import type { Renderer } from './renderer';

export function getCursorClassForImageHandle(handle: ImageResizeHandle) {
	switch (handle) {
		case 'nw':
		case 'se':
			return 'cursor-nwse-resize';
		case 'ne':
		case 'sw':
			return 'cursor-nesw-resize';
		case 'n':
		case 's':
			return 'cursor-ns-resize';
		case 'e':
		case 'w':
			return 'cursor-ew-resize';
	}
}

export function createHitTest(paper: paper.PaperScope, state: EditorState, renderer: Renderer) {
	const { selection, curves } = renderer.layers;

	function hitCalibrationHandle(point: Point): 'origin' | 'unit' | null {
		const threshold = 12 / paper.view.zoom;
		const { originCanvas, xAxisPoint } = state.coordinateSystem;
		const originDistance = distance(point, originCanvas);
		const unitDistance = distance(point, xAxisPoint);
		if (Math.min(originDistance, unitDistance) > threshold) return null;
		// The hit areas overlap when the unit handle is near its lower limit.
		return unitDistance < originDistance ? 'unit' : 'origin';
	}

	function hitImageHandle(point: paper.Point): Exclude<ImageHandle, 'move'> | null {
		const hit = selection.hitTest(point, {
			fill: true,
			stroke: true,
			tolerance: 10 / paper.view.zoom,
			match: (result: paper.HitResult) => typeof result.item.data?.imageHandle === 'string'
		});
		return hit?.item.data.imageHandle ?? null;
	}

	function hitCurveHandle(point: paper.Point): CurveHandle | null {
		const hit = selection.hitTest(point, {
			fill: true,
			stroke: true,
			segments: false,
			tolerance: 10 / paper.view.zoom,
			match: (result: paper.HitResult) => !!result.item.data.handleKind
		});
		const data = hit?.item.data;
		if (!data?.curveId || !data.handleKind || typeof data.handleIndex !== 'number') return null;
		return { curveId: data.curveId, kind: data.handleKind, index: data.handleIndex };
	}

	function hitCurve(point: paper.Point) {
		const hit = curves.hitTest(point, {
			stroke: true,
			curves: true,
			tolerance: 8 / paper.view.zoom,
			match: (result: paper.HitResult) => !!result.item.data.curveId
		});
		const curveId = hit?.item.data.curveId;
		return typeof curveId === 'string' ? curveId : null;
	}

	function resolvePanPointerTarget(point: Point) {
		const position = point instanceof paper.Point ? point : new paper.Point(point.x, point.y);
		const curveHandle = hitCurveHandle(position);
		if (curveHandle) return { kind: 'curve-handle' as const, curveHandle };

		const { image, selectedObject } = state;
		const imageSelected = selectedObject?.type === 'image' && image && !image.locked;
		if (imageSelected) {
			const imageHandle = hitImageHandle(position);
			if (imageHandle) return { kind: 'image-handle' as const, imageHandle };
		}

		const imageBodyHit = image && renderer.referenceRaster?.contains(position);
		if (imageBodyHit && (imageSelected || image?.locked)) return { kind: 'image-body' as const };
		const curveId = hitCurve(position);
		if (curveId) return { kind: 'curve' as const, curveId };
		return imageBodyHit ? { kind: 'image-body' as const } : null;
	}

	return { hitCalibrationHandle, resolvePanPointerTarget };
}
