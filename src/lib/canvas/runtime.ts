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
	let pendingImport: string | null = null;
	let resizeFrame = 0;

	function render(change: Change) {
		switch (change) {
			case 'restore':
				cancelImport();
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
				if (!state.image) cancelImport();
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

	function cancelImport() {
		if (!pendingImport) return;
		URL.revokeObjectURL(pendingImport);
		pendingImport = null;
	}

	async function loadImage(file: File) {
		cancelImport();
		const src = URL.createObjectURL(file);
		pendingImport = src;
		const decoded = new Image();
		decoded.src = src;
		const loaded = await decoded.decode().then(
			() => true,
			() => false
		);
		// A newer import, undo or teardown may have invalidated this request.
		if (pendingImport !== src) return;
		if (!loaded || !decoded.naturalWidth || !decoded.naturalHeight) {
			cancelImport();
			state.setStatus('status.imageLoadFailed', { name: file.name });
			return;
		}

		pendingImport = null;
		urls.add(src);
		const size = { width: decoded.naturalWidth, height: decoded.naturalHeight };
		editor.restore('cancel');
		editor.begin();
		state.imageNaturalSize = size;
		state.image = {
			id: crypto.randomUUID(),
			name: file.name,
			src,
			...fitImage(size, view.center, view.bounds),
			opacity: 0.65,
			locked: false
		};
		renderer.syncReferenceRasterToImageState(decoded);
		editor.selection.selectImage();
		editor.finish('status.imageLoaded', { name: file.name });
	}

	const observer = new ResizeObserver(scheduleResize);
	observer.observe(host);
	observer.observe(rightPanel);
	renderer.syncLayerOrder();
	resize(true);

	function destroy() {
		cancelImport();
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
