import { initialCoordinates } from '../core/coordinate';
import { fitImage } from '../core/image';
import type { ToolMode } from '../core/types';
import type { CanvasEditor, Change } from '../editor/editor';
import { bindKeyboard } from './keyboard';
import { bindPointer } from './pointer';
import { createRenderer } from './renderer';

export interface CanvasRuntime {
	render(change: Change): void;
	setTool(tool: ToolMode): void;
	scheduleResize(): void;
	resetView(): void;
	zoom(event: WheelEvent): void;
	loadImage(file: File): void;
	placeImage(mode: 'fit' | 'reset'): void;
	destroy(): void;
}

export function mountCanvas(
	scope: paper.PaperScope,
	editor: CanvasEditor,
	canvas: HTMLCanvasElement,
	host: HTMLElement,
	rightPanel: HTMLElement,
	fitPanel: () => void
): CanvasRuntime {
	const { state } = editor;
	scope.setup(canvas);
	const { view, project } = scope;
	const renderer = createRenderer(scope, state);
	const pointer = bindPointer(scope, editor, renderer);
	const unbindKeyboard = bindKeyboard(editor, view, pointer.drawing.cancelDraft);
	// A replaced blob can still be referenced by either stack until teardown.
	const urls = new Set<string>();
	let resizeFrame = 0;

	function render(change: Change) {
		switch (change) {
			case 'restore':
				pointer.clearGesture();
				renderer.syncReferenceRasterToImageState();
				renderer.redrawCurves();
				renderer.drawCalibration(pointer.calibrationHandle);
				break;
			case 'curves':
				renderer.redrawCurves();
				break;
			case 'style':
				renderer.updateSelectedCurveStyles();
				break;
			case 'calibration':
				renderer.drawCalibration(pointer.calibrationHandle);
				break;
			case 'image':
				renderer.syncReferenceRasterToImageState();
				break;
			case 'opacity':
				if (renderer.referenceRaster && state.image)
					renderer.referenceRaster.opacity = state.image.opacity;
				break;
		}
	}

	function refreshView() {
		renderer.drawCalibration(pointer.calibrationHandle);
		pointer.drawing.redrawDraft();
	}

	function resize(initial = false) {
		fitPanel();
		const bounds = host.getBoundingClientRect();
		const width = Math.max(1, Math.floor(bounds.width));
		const height = Math.max(1, Math.floor(bounds.height));
		if (!initial && width === view.viewSize.width && height === view.viewSize.height) return;
		const center = view.center;
		view.viewSize = new scope.Size(width, height);
		if (initial) state.coordinateSystem = initialCoordinates({ width, height });
		view.center = initial ? new scope.Point(state.coordinateSystem.originCanvas) : center;
		refreshView();
	}

	function scheduleResize() {
		cancelAnimationFrame(resizeFrame);
		resizeFrame = requestAnimationFrame(() => resize());
	}

	function resetView() {
		view.zoom = 1;
		view.center = new scope.Point(state.coordinateSystem.originCanvas);
		refreshView();
	}

	function zoom(event: WheelEvent) {
		event.preventDefault();
		const next = Math.min(8, Math.max(0.2, view.zoom * (event.deltaY < 0 ? 1.1 : 0.9)));
		if (next === view.zoom) return;
		const mouse = new scope.Point(event.offsetX, event.offsetY);
		const before = view.viewToProject(mouse);
		view.zoom = next;
		view.center = view.center.add(before.subtract(view.viewToProject(mouse)));
		refreshView();
	}

	function placeImage(mode: 'fit' | 'reset') {
		if (!state.selectedImage || !state.imageNaturalSize) return;
		editor.begin();
		editor.transformImage(
			fitImage(state.imageNaturalSize, view.center, mode === 'fit' ? view.bounds : undefined)
		);
		editor.finish(mode === 'fit' ? 'status.imageFitToCanvas' : 'status.imageTransformReset');
	}

	function loadImage(file: File) {
		const src = URL.createObjectURL(file);
		urls.add(src);
		const image = {
			id: crypto.randomUUID(),
			name: file.name,
			src,
			x: 0,
			y: 0,
			width: 0,
			height: 0,
			rotation: 0,
			opacity: 0.65,
			locked: false
		};
		state.imageNaturalSize = null;
		state.image = image;
		renderer.loadReference(src, (size) => {
			state.imageNaturalSize = size;
			state.image = { ...image, ...fitImage(size, view.center, view.bounds) };
			editor.selection.selectImage();
			renderer.syncReferenceRasterToImageState();
			state.setStatus('status.imageLoaded', { name: file.name });
		});
	}

	const observer = new ResizeObserver(scheduleResize);
	observer.observe(host);
	observer.observe(rightPanel);
	renderer.syncLayerOrder();
	resize(true);

	function destroy() {
		observer.disconnect();
		cancelAnimationFrame(resizeFrame);
		unbindKeyboard();
		pointer.destroy();
		renderer.destroy();
		project.remove();
		for (const url of urls) URL.revokeObjectURL(url);
	}

	return {
		render,
		setTool: pointer.drawing.setTool,
		scheduleResize,
		resetView,
		zoom,
		loadImage,
		placeImage,
		destroy
	};
}
