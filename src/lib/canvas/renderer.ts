import { unitSpacing } from '../core/coordinate';
import { getImageCenter } from '../core/image';
import type { CurvePath } from '../core/types';
import type { EditorState } from '../editor/state.svelte';
import { createOverlays, type Overlays } from './overlays';

interface SceneLayers {
	curves: paper.Layer;
	calibration: paper.Layer;
	reference: paper.Layer;
	preview: paper.Layer;
	selection: paper.Layer;
}

type CalibrationHandle = 'origin' | 'unit';
interface RenderedCurve {
	path: paper.Path;
	curve: CurvePath;
}

export interface Renderer {
	readonly layers: SceneLayers;
	readonly referenceRaster: paper.Raster | null;
	readonly overlays: Overlays;
	drawCalibration(activeHandle?: CalibrationHandle | null): void;
	redrawCurves(): void;
	updateSelectedCurveStyles(): void;
	syncReferenceRasterToImageState(decoded?: HTMLImageElement): void;
	syncLayerOrder(): void;
	destroy(): void;
}

export function createRenderer(paper: paper.PaperScope, state: EditorState): Renderer {
	const layers = {
		curves: new paper.Layer({ name: 'curves' }),
		calibration: new paper.Layer({ name: 'calibration' }),
		reference: new paper.Layer({ name: 'reference' }),
		preview: new paper.Layer({ name: 'preview' }),
		selection: new paper.Layer({ name: 'selection' })
	};
	const overlays = createOverlays(paper, state, layers, syncLayerOrder);
	let referenceRaster: paper.Raster | null = null;
	let calibrationKey = '';
	const renderedCurves = new Map<string, RenderedCurve>();

	function syncLayerOrder() {
		layers.curves.sendToBack();
		layers.calibration.insertAbove(layers.curves);
		layers.reference.insertAbove(layers.calibration);
		layers.preview.bringToFront();
		layers.selection.bringToFront();
	}

	function removeReference() {
		if (!referenceRaster) return;
		referenceRaster.onLoad = null;
		referenceRaster.onError = null;
		referenceRaster.remove();
		referenceRaster = null;
	}

	function syncReferenceRasterToImageState(decoded?: HTMLImageElement) {
		const { image } = state;
		if (referenceRaster && referenceRaster.source !== image?.src) removeReference();
		if (image && !referenceRaster) {
			const raster = new paper.Raster({ parent: layers.reference });
			referenceRaster = raster;
			if (decoded) {
				raster.image = decoded;
			} else {
				// History stores the original blob URL, not a decoded bitmap per edit.
				raster.onLoad = () => {
					raster.onLoad = null;
					raster.onError = null;
					syncReferenceRasterToImageState();
				};
				raster.onError = () => {
					removeReference();
					state.setStatus('status.imageLoadFailed', { name: image.name });
				};
				raster.source = image.src;
			}
		}
		if (image && referenceRaster?.loaded) {
			const naturalSize = state.imageNaturalSize ?? referenceRaster;
			const minSize = 24 / paper.view.zoom;
			const center = new paper.Point(getImageCenter(image));
			referenceRaster.matrix = new paper.Matrix();
			referenceRaster.position = center;
			referenceRaster.scale(
				Math.max(image.width, minSize) / naturalSize.width,
				Math.max(image.height, minSize) / naturalSize.height
			);
			referenceRaster.position = center;
			if (image.rotation !== 0) referenceRaster.rotate(image.rotation, center);
			referenceRaster.opacity = image.opacity;
		}
		overlays.drawObjectSelectionOverlay();
	}

	function drawCalibration(activeHandle: CalibrationHandle | null = null) {
		const key = calibrationSignature(activeHandle);
		if (key !== calibrationKey) {
			calibrationKey = key;
			rebuildCalibration(activeHandle);
		}
		overlays.drawObjectSelectionOverlay();
	}

	function calibrationSignature(activeHandle: CalibrationHandle | null) {
		const { coordinateSystem, showGrid } = state;
		const { originCanvas, xAxisPoint, unitCanvasLength, axisUnits } = coordinateSystem;
		const { bounds, zoom } = paper.view;
		return [
			originCanvas.x,
			originCanvas.y,
			xAxisPoint.x,
			xAxisPoint.y,
			unitCanvasLength,
			axisUnits.x,
			axisUnits.y,
			showGrid,
			zoom,
			bounds.x,
			bounds.y,
			bounds.width,
			bounds.height,
			activeHandle ?? ''
		].join('|');
	}

	function rebuildCalibration(activeHandle: CalibrationHandle | null) {
		const layer = layers.calibration;
		layer.removeChildren();
		const { coordinateSystem } = state;
		const { unitCanvasLength, axisUnits } = coordinateSystem;
		const { zoom, bounds } = paper.view;
		const { left, right, top, bottom } = bounds;
		const origin = new paper.Point(coordinateSystem.originCanvas);
		const xPoint = new paper.Point(coordinateSystem.xAxisPoint);

		function line(from: [number, number], to: [number, number], isAxis = false) {
			new paper.Path.Line({
				from,
				to,
				strokeColor: isAxis ? '#111827' : '#e4e4e7',
				strokeWidth: (isAxis ? 2 : 1) / zoom,
				parent: layer
			});
		}

		function drawGrid(axis: 'x' | 'y', min: number, max: number) {
			const spacing = unitSpacing(coordinateSystem, axis);
			// Thin dense lines independently, always at integer coordinates.
			const step = spacing * Math.max(1, Math.ceil(8 / (spacing * zoom)));
			const start = Math.ceil((min - origin[axis]) / step);
			const end = Math.floor((max - origin[axis]) / step);
			for (let index = start; index <= end; index++) {
				if (index === 0) continue;
				const position = origin[axis] + index * step;
				if (axis === 'x') line([position, top], [position, bottom]);
				else line([left, position], [right, position]);
			}
		}

		if (state.showGrid) {
			drawGrid('x', left, right);
			drawGrid('y', top, bottom);
		}
		line([left, origin.y], [right, origin.y], true);
		line([origin.x, top], [origin.x, bottom], true);
		new paper.Path.Circle({
			center: origin,
			radius: (activeHandle === 'origin' ? 8 : 5) / zoom,
			fillColor: '#111827',
			strokeColor: '#ffffff',
			strokeWidth: 2 / zoom,
			parent: layer
		});
		new paper.Path.Line({
			from: origin,
			to: xPoint,
			strokeColor: '#16a34a',
			strokeWidth: 3 / zoom,
			dashArray: [8 / zoom, 5 / zoom],
			parent: layer
		});
		new paper.Path.Circle({
			center: xPoint,
			radius: (activeHandle === 'unit' ? 8 : 6) / zoom,
			fillColor: '#2563eb',
			strokeColor: '#ffffff',
			strokeWidth: 2 / zoom,
			parent: layer
		});
		new paper.PointText({
			point: origin.add([-8 / zoom, 16 / zoom]),
			justification: 'right',
			content: '(0,0)',
			fillColor: '#111827',
			fontSize: 12 / zoom,
			parent: layer
		});
		new paper.PointText({
			point: xPoint.add([8 / zoom, -8 / zoom]),
			content: `x = ${axisUnits.x}`,
			fillColor: '#2563eb',
			fontSize: 12 / zoom,
			parent: layer
		});
		const yPoint = origin.subtract([0, unitCanvasLength]);
		new paper.Path.Line({
			from: yPoint.subtract([4 / zoom, 0]),
			to: yPoint.add([4 / zoom, 0]),
			strokeColor: '#2563eb',
			strokeWidth: 2 / zoom,
			parent: layer
		});
		new paper.PointText({
			point: yPoint.add([-8 / zoom, -4 / zoom]),
			justification: 'right',
			content: `y = ${axisUnits.y}`,
			fillColor: '#2563eb',
			fontSize: 12 / zoom,
			parent: layer
		});
	}

	function redrawCurves() {
		syncCurvePaths();
		overlays.drawObjectSelectionOverlay();
	}

	function syncCurvePaths() {
		const { selectedCurveIdSet, curves } = state;
		const next = new Map<string, RenderedCurve>();
		for (const curve of curves) {
			const selected = selectedCurveIdSet.has(curve.id);
			const rendered = renderedCurves.get(curve.id);
			if (
				rendered &&
				rendered.curve.segments === curve.segments &&
				rendered.curve.closed === curve.closed
			) {
				applyCurveStyle(rendered.path, curve, selected);
				next.set(curve.id, { path: rendered.path, curve });
				continue;
			}
			const path = createCurvePath(curve, selected);
			rendered?.path.remove();
			// A restored curve may belong below paths that never left the layer.
			layers.curves.insertChild(next.size, path);
			next.set(curve.id, { path, curve });
		}
		for (const [id, rendered] of renderedCurves) {
			if (!next.has(id)) rendered.path.remove();
		}
		renderedCurves.clear();
		for (const [id, rendered] of next) renderedCurves.set(id, rendered);
	}

	function createCurvePath(curve: CurvePath, selected: boolean) {
		const path = new paper.Path({
			insert: false,
			data: { curveId: curve.id, objectType: 'curve' }
		});
		if (curve.segments.length) path.moveTo(curve.segments[0].start);
		for (const segment of curve.segments) {
			path.cubicCurveTo(segment.control1, segment.control2, segment.end);
		}
		path.closed = curve.closed;
		applyCurveStyle(path, curve, selected);
		return path;
	}

	function applyCurveStyle(path: paper.Path, curve: CurvePath, selected: boolean) {
		path.strokeColor = new paper.Color(selected ? '#2563eb' : curve.stroke);
		path.strokeWidth = selected ? curve.strokeWidth + 1 : curve.strokeWidth;
	}

	function updateSelectedCurveStyles() {
		const { selectedCurveIdSet, curves } = state;
		for (const curve of curves) {
			if (!selectedCurveIdSet.has(curve.id)) continue;
			const rendered = renderedCurves.get(curve.id);
			if (!rendered) {
				syncCurvePaths();
				overlays.drawObjectSelectionOverlay();
				return;
			}
			applyCurveStyle(rendered.path, curve, true);
			rendered.curve = curve;
		}
	}

	function destroy() {
		removeReference();
		renderedCurves.clear();
		overlays.clearPointModePreview();
		overlays.clearCollinearControlSnapPreview();
		overlays.clearSnapPreviewCircle();
		for (const layer of Object.values(layers)) layer.remove();
	}

	return {
		layers,
		get referenceRaster() {
			return referenceRaster;
		},
		overlays,
		drawCalibration,
		redrawCurves,
		updateSelectedCurveStyles,
		syncReferenceRasterToImageState,
		syncLayerOrder,
		destroy
	};
}
