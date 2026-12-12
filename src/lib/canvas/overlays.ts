import { getImageSelectionGeometry } from '../core/image';
import type { CanvasImage, CubicBezierSegment, CurveHandle, CurvePath, Point } from '../core/types';
import type { EditorState } from '../editor/state.svelte';

export interface Overlays {
	drawObjectSelectionOverlay(): void;
	updateSnapPreviewCircle(center: Point, radius: number): void;
	clearSnapPreviewCircle(): void;
	updateCollinearControlSnapPreview(start: Point, end: Point): void;
	clearCollinearControlSnapPreview(): void;
	updatePointModePreview(segments: CubicBezierSegment[]): void;
	clearPointModePreview(): void;
}

export function createOverlays(
	paper: paper.PaperScope,
	state: EditorState,
	{ selection, preview }: { selection: paper.Layer; preview: paper.Layer },
	syncLayerOrder: () => void
): Overlays {
	let pointPreviewPath: paper.Path | null = null;
	let collinearSnapGuideLine: paper.Path | null = null;
	let snapPreviewCircle: paper.Path | null = null;

	function drawImageSelection(image: CanvasImage) {
		const { zoom } = paper.view;
		const { corners, handles, rotationStemStart, rotationHandle } = getImageSelectionGeometry(
			image,
			zoom
		);
		const outline = { strokeColor: '#16a34a', strokeWidth: 2 / zoom, parent: selection };
		new paper.Path({
			...outline,
			segments: [corners.nw, corners.ne, corners.se, corners.sw],
			closed: true,
			dashArray: [8 / zoom, 5 / zoom]
		});
		if (image.locked) return;

		new paper.Path.Line({ ...outline, from: rotationStemStart, to: rotationHandle });
		const handleStyle = { ...outline, fillColor: '#ffffff' };
		new paper.Path.Circle({
			...handleStyle,
			center: rotationHandle,
			radius: 6 / zoom,
			data: { imageHandle: 'rotate' }
		});
		const size = 6 / zoom;
		for (const imageHandle of ['nw', 'ne', 'se', 'sw'] as const) {
			const { x, y } = handles[imageHandle];
			new paper.Path.Rectangle({
				...handleStyle,
				rectangle: new paper.Rectangle(x - size, y - size, size * 2, size * 2),
				data: { imageHandle }
			});
		}
		for (const imageHandle of ['n', 'e', 's', 'w'] as const) {
			new paper.Path.Circle({
				...handleStyle,
				center: handles[imageHandle],
				radius: 5 / zoom,
				data: { imageHandle }
			});
		}
	}

	function drawCurveSelection(curve: CurvePath) {
		const { zoom } = paper.view;
		function drawHandle(center: Point, handleKind: CurveHandle['kind'], handleIndex: number) {
			const anchor = handleKind === 'anchor';
			new paper.Path.Circle({
				center,
				radius: (anchor ? 5 : 4) / zoom,
				fillColor: anchor ? '#2563eb' : '#dbeafe',
				strokeColor: anchor ? '#ffffff' : '#2563eb',
				strokeWidth: (anchor ? 2 : 1.5) / zoom,
				parent: selection,
				data: { objectType: 'curve', curveId: curve.id, handleKind, handleIndex }
			});
		}

		const line = { strokeColor: '#60a5fa', strokeWidth: 1.5 / zoom, parent: selection };
		curve.segments.forEach(({ start, control1, control2, end }, index) => {
			new paper.Path.Line({ ...line, from: start, to: control1 });
			new paper.Path.Line({ ...line, from: end, to: control2 });
			drawHandle(control1, 'control1', index);
			drawHandle(control2, 'control2', index);
			drawHandle(start, 'anchor', index);
			if (index === curve.segments.length - 1 && !curve.closed) {
				drawHandle(end, 'anchor', index + 1);
			}
		});
	}

	function drawObjectSelectionOverlay() {
		selection.removeChildren();
		const { selectedImage, selectedCurveObject, selectedCurveIds } = state;
		if (selectedImage) drawImageSelection(selectedImage);
		if (selectedCurveObject && selectedCurveIds.length === 1)
			drawCurveSelection(selectedCurveObject);
		syncLayerOrder();
	}

	function clearPointModePreview() {
		pointPreviewPath?.remove();
		pointPreviewPath = null;
	}

	function updatePointModePreview(segments: CubicBezierSegment[]) {
		clearPointModePreview();
		if (!segments.length) return;
		const { zoom } = paper.view;
		pointPreviewPath = new paper.Path({
			strokeColor: '#f59e0b',
			strokeWidth: 2 / zoom,
			dashArray: [8 / zoom, 5 / zoom],
			parent: preview
		});
		pointPreviewPath.moveTo(segments[0].start);
		for (const segment of segments) {
			pointPreviewPath.cubicCurveTo(segment.control1, segment.control2, segment.end);
		}
		syncLayerOrder();
	}

	function clearCollinearControlSnapPreview() {
		collinearSnapGuideLine?.remove();
		collinearSnapGuideLine = null;
	}

	function updateCollinearControlSnapPreview(start: Point, end: Point) {
		clearCollinearControlSnapPreview();
		const { zoom } = paper.view;
		collinearSnapGuideLine = new paper.Path.Line({
			from: start,
			to: end,
			strokeColor: '#86efac',
			strokeWidth: 2 / zoom,
			dashArray: [8 / zoom, 5 / zoom],
			parent: preview
		});
		collinearSnapGuideLine.locked = true;
		syncLayerOrder();
	}

	function clearSnapPreviewCircle() {
		snapPreviewCircle?.remove();
		snapPreviewCircle = null;
	}

	function updateSnapPreviewCircle(center: Point, radius: number) {
		clearSnapPreviewCircle();
		snapPreviewCircle = new paper.Path.Circle({
			center,
			radius,
			parent: preview,
			strokeColor: new paper.Color(0.52, 0.82, 0.58, 0.95),
			fillColor: new paper.Color(0.74, 0.94, 0.78, 0.18),
			strokeWidth: 2 / paper.view.zoom
		});
		snapPreviewCircle.locked = true;
		syncLayerOrder();
	}

	return {
		drawObjectSelectionOverlay,
		updateSnapPreviewCircle,
		clearSnapPreviewCircle,
		updateCollinearControlSnapPreview,
		clearCollinearControlSnapPreview,
		updatePointModePreview,
		clearPointModePreview
	};
}
