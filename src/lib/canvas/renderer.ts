import { getBasis } from '../core/coordinate';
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

type ImageSize = { width: number; height: number };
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
	syncReferenceRasterToImageState(): void;
	loadReference(src: string, onLoad: (size: ImageSize) => void): void;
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
		referenceRaster.remove();
		referenceRaster = null;
	}

	function loadReference(src: string, onLoad: (size: ImageSize) => void) {
		removeReference();
		const raster = new paper.Raster({ source: src, parent: layers.reference });
		referenceRaster = raster;
		raster.onLoad = () => {
			raster.onLoad = null;
			if (referenceRaster !== raster || state.image?.src !== src) return;
			onLoad({ width: raster.width, height: raster.height });
		};
	}

	function syncReferenceRasterToImageState() {
		const { image } = state;
		if (!image) {
			removeReference();
		} else if (!referenceRaster || referenceRaster.source !== image.src) {
			loadReference(image.src, syncReferenceRasterToImageState);
		} else if (referenceRaster.loaded) {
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
		const { originCanvas, xAxisPoint, yAxisPoint, unitCanvasLength, unitRealLength } =
			coordinateSystem;
		const { bounds, zoom } = paper.view;
		return [
			originCanvas.x,
			originCanvas.y,
			xAxisPoint.x,
			xAxisPoint.y,
			yAxisPoint ? `${yAxisPoint.x},${yAxisPoint.y}` : '',
			unitCanvasLength,
			unitRealLength,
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
		const { zoom } = paper.view;
		const origin = new paper.Point(coordinateSystem.originCanvas);
		const xPoint = new paper.Point(coordinateSystem.xAxisPoint);
		const { xAxis, yAxis } = getBasis(coordinateSystem);
		const xDirection = new paper.Point(xAxis);
		const yDirection = new paper.Point(-yAxis.x, -yAxis.y);
		const rawStep =
			coordinateSystem.unitCanvasLength /
			Math.max(Math.abs(coordinateSystem.unitRealLength), 0.0001);
		const gridStep = rawStep * Math.max(1, Math.ceil(32 / rawStep));
		const bounds = paper.view.bounds.expand(gridStep * 2);
		const diagonal = Math.hypot(bounds.width, bounds.height) + gridStep * 4;
		const xSpan = xDirection.multiply(diagonal);
		const ySpan = yDirection.multiply(diagonal);

		if (state.showGrid && Number.isFinite(gridStep) && gridStep > 0) {
			const centerDelta = paper.view.center.subtract(origin);
			const halfCount = diagonal / gridStep / 2;
			const drawGrid = (direction: paper.Point, span: paper.Point) => {
				const center = centerDelta.dot(direction) / gridStep;
				const start = Math.floor(center - halfCount);
				const end = Math.ceil(center + halfCount);
				for (let index = start; index <= end; index++) {
					if (index === 0) continue;
					const base = origin.add(direction.multiply(index * gridStep));
					new paper.Path.Line({
						from: base.subtract(span),
						to: base.add(span),
						strokeColor: '#e4e4e7',
						strokeWidth: 1 / zoom,
						parent: layer
					});
				}
			};
			drawGrid(xDirection, ySpan);
			drawGrid(yDirection, xSpan);
		}

		for (const span of [xSpan, ySpan]) {
			new paper.Path.Line({
				from: origin.subtract(span),
				to: origin.add(span),
				strokeColor: '#111827',
				strokeWidth: 2 / zoom,
				parent: layer
			});
		}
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
			point: origin.add([8 / zoom, -8 / zoom]),
			content: '(0,0)',
			fillColor: '#111827',
			fontSize: 12 / zoom,
			parent: layer
		});
		new paper.PointText({
			point: xPoint.add([8 / zoom, -8 / zoom]),
			content: `x = ${coordinateSystem.unitRealLength}`,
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
			if (rendered) {
				path.insertAbove(rendered.path);
				rendered.path.remove();
			}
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
			parent: layers.curves,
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
		loadReference,
		syncLayerOrder,
		destroy
	};
}
