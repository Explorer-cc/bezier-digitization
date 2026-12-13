import { moveCurveAnchor, moveCurveControlHandle } from '../core/curve';
import { getImageCenter, resizeImage, rotateImage } from '../core/image';
import { closeSnap } from '../core/snapping';
import type { CurveHandle, ImageHandle, ImageTransformSnapshot, Point } from '../core/types';
import type { CanvasEditor } from '../editor/editor';
import { createDrawing, plainPoint } from './drawing';
import { createHitTest, getCursorClassForImageHandle } from './hit-test';
import type { Renderer } from './renderer';
import { oppositeEndpoint, SnapPreview } from './snapping';

type Gesture =
	| { kind: 'pan' }
	| { kind: 'calibration'; handle: 'origin' | 'unit' }
	| { kind: 'curve'; handle: CurveHandle }
	| { kind: 'image'; handle: ImageHandle; start: ImageTransformSnapshot; angle: number };

export function bindPointer(scope: paper.PaperScope, editor: CanvasEditor, renderer: Renderer) {
	const { state, selection } = editor;
	const hit = createHitTest(scope, state, renderer);
	const snap = new SnapPreview(state, scope.view, renderer.overlays);
	const drawing = createDrawing(scope, editor, renderer, snap);
	const tool = new scope.Tool();
	let gesture: Gesture | null = null;

	function hover(point: Point) {
		if (gesture || state.activeTool !== 'pan' || hit.hitCalibrationHandle(point)) {
			state.hoverCanvasCursor = null;
			return;
		}
		const target = hit.resolvePanPointerTarget(point);
		if (target?.kind === 'image-handle') {
			state.hoverCanvasCursor =
				target.imageHandle === 'rotate'
					? 'cursor-rotate-tool'
					: getCursorClassForImageHandle(target.imageHandle);
		} else state.hoverCanvasCursor = target?.kind === 'curve' ? 'cursor-pointer' : null;
	}

	function startImage(handle: ImageHandle, point: Point) {
		const image = state.selectedImage;
		if (!image || image.locked) return;
		editor.begin();
		// Every update replaces the image, so this initial transform stays stable.
		const center = getImageCenter(image);
		const angle = (Math.atan2(point.y - center.y, point.x - center.x) * 180) / Math.PI;
		gesture = { kind: 'image', handle, start: image, angle };
	}

	tool.onMouseDown = (event: paper.ToolEvent) => {
		const point = plainPoint(event.point);
		state.hoverCanvasCursor = null;
		if (state.activeTool === 'point') return drawing.pointMode(point, true);
		if (state.activeTool === 'brush') return drawing.brush(point, true);
		const handle = hit.hitCalibrationHandle(point);
		if (handle) {
			editor.begin();
			gesture = { kind: 'calibration', handle };
			document.body.classList.add('cursor-pan-tool');
			editor.calibrate(handle, point);
			return;
		}

		const { shift, control, command } = event.modifiers;
		const additive = shift || control || command;
		const target = hit.resolvePanPointerTarget(point);
		switch (target?.kind) {
			case 'curve-handle':
				editor.begin();
				gesture = { kind: 'curve', handle: target.curveHandle };
				snap.clear();
				selection.selectCurves([target.curveHandle.curveId]);
				return;
			case 'image-handle':
				return startImage(target.imageHandle, point);
			case 'image-body':
				selection.selectImage();
				if (!state.image?.locked) return startImage('move', point);
				break; // A locked reference pans the viewport, not the image underneath.
			case 'curve':
				if (additive) selection.toggleCurve(target.curveId);
				else selection.selectCurves([target.curveId]);
				return;
			default:
				if (state.selectedObject && !additive) selection.clear();
		}
		gesture = { kind: 'pan' };
		document.body.classList.add('cursor-pan-tool');
	};

	tool.onMouseDrag = (event: paper.ToolEvent) => {
		if (state.activeTool === 'brush') return drawing.brush(plainPoint(event.point), false);
		switch (gesture?.kind) {
			case 'pan':
				scope.view.center = scope.view.center.subtract(event.delta);
				renderer.drawCalibration();
				break;
			case 'calibration':
				editor.calibrate(gesture.handle, plainPoint(event.point));
				break;
			case 'curve': {
				const { handle } = gesture;
				const curve = state.selectedCurveObject;
				if (!curve || handle.curveId !== curve.id) return;
				const point = snap.curvePoint(curve, handle, plainPoint(event.point));
				editor.replaceCurve(
					handle.kind === 'anchor'
						? moveCurveAnchor(curve, handle.index, point)
						: moveCurveControlHandle(curve, handle.kind, handle.index, point)
				);
				break;
			}
			case 'image': {
				const { handle, start, angle } = gesture;
				if (handle === 'move') editor.moveImage(event.delta);
				else
					editor.transformImage(
						handle === 'rotate'
							? rotateImage(start, angle, event.point)
							: resizeImage(start, handle, event.point, !!event.modifiers.shift, scope.view.zoom)
					);
				break;
			}
		}
	};

	function clearGesture() {
		gesture = null;
		snap.clear();
		document.body.classList.remove('cursor-pan-tool');
	}

	function cancelGesture() {
		if (gesture?.kind === 'pan') clearGesture();
		else if (gesture) editor.restore('cancel');
	}

	scope.view.element.addEventListener('pointercancel', cancelGesture);
	window.addEventListener('blur', cancelGesture);

	function finishCurve(handle: CurveHandle) {
		const curve = state.selectedCurveObject;
		if (!state.snapClosedPaths || curve?.id !== handle.curveId) return;
		const other = oppositeEndpoint(curve, handle);
		if (!other) return;
		const dragged =
			handle.index === 0 ? curve.segments[0].start : curve.segments[curve.segments.length - 1].end;
		if (closeSnap(dragged, other, snap.radius)) {
			editor.replaceCurve({ ...moveCurveAnchor(curve, handle.index, other), closed: true });
		}
	}

	tool.onMouseUp = (event: paper.ToolEvent) => {
		if (state.activeTool === 'brush') drawing.finishBrush();
		if (!gesture) return;
		const { kind } = gesture;
		if (gesture.kind === 'curve') finishCurve(gesture.handle);
		if (kind !== 'pan')
			editor.finish(kind === 'curve' ? 'status.pathUpdated' : `status.${kind}Updated`);
		clearGesture();
		if (kind === 'calibration') renderer.drawCalibration();
		hover(event.point);
	};

	tool.onMouseMove = (event: paper.ToolEvent) => {
		if (state.activeTool === 'point') drawing.pointMode(plainPoint(event.point), false);
		else hover(event.point);
	};

	return {
		drawing,
		clearGesture,
		get calibrationHandle() {
			return gesture?.kind === 'calibration' ? gesture.handle : null;
		},
		destroy() {
			scope.view.element.removeEventListener('pointercancel', cancelGesture);
			window.removeEventListener('blur', cancelGesture);
			clearGesture();
			drawing.cancelDraft();
			tool.remove();
		}
	};
}
