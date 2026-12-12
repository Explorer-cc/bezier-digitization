import { buildSegmentsFromPoints } from '../core/curve';
import { closeSnap } from '../core/snapping';
import type { CubicBezierSegment, Point, ToolMode } from '../core/types';
import type { CanvasEditor } from '../editor/editor';
import type { Renderer } from './renderer';
import type { SnapPreview } from './snapping';

export function plainPoint({ x, y }: Point): Point {
	return { x, y };
}

function segmentsFromPath(path: paper.Path) {
	const segments: CubicBezierSegment[] = [];
	const count = path.closed ? path.segments.length : path.segments.length - 1;
	for (let index = 0; index < count; index++) {
		const current = path.segments[index];
		const next = path.segments[(index + 1) % path.segments.length];
		segments.push({
			start: plainPoint(current.point),
			control1: plainPoint(current.point.add(current.handleOut)),
			control2: plainPoint(next.point.add(next.handleIn)),
			end: plainPoint(next.point)
		});
	}
	return segments;
}

export function createDrawing(
	scope: paper.PaperScope,
	editor: CanvasEditor,
	renderer: Renderer,
	snap: SnapPreview
) {
	const { state } = editor;
	const { overlays } = renderer;
	let path: paper.Path | null = null;
	const anchors: Point[] = [];
	let hover: Point | null = null;
	let lastClick: number | null = null;

	function cancelDraft() {
		const hadDraft = anchors.length > 0;
		anchors.length = 0;
		lastClick = null;
		hover = null;
		overlays.clearPointModePreview();
		snap.clear();
		return hadDraft;
	}

	function setTool(mode: ToolMode) {
		if (mode !== state.activeTool) {
			path?.remove();
			path = null;
			cancelDraft();
		} else snap.clear();
		state.activeTool = mode;
		state.hoverCanvasCursor = null;
		state.setStatus(`status.${mode}Tool`);
	}

	function redrawDraft() {
		if (hover && anchors.length)
			overlays.updatePointModePreview(buildSegmentsFromPoints([...anchors, hover]));
	}

	function pointMode(raw: Point, click: boolean) {
		const closed =
			state.snapClosedPaths && anchors.length >= 2 && closeSnap(raw, anchors[0], snap.radius);
		const grid = closed ? null : snap.grid(raw);
		const point = closed ? anchors[0] : (grid?.targetPoint ?? raw);
		if (click) {
			// Endpoint closure wins over double-click. The finishing click isn't a new anchor.
			const now = Date.now();
			if (closed || (lastClick !== null && now - lastClick <= 200)) {
				if (closed) anchors.push(anchors[0]);
				const segments = buildSegmentsFromPoints(anchors);
				setTool('pan');
				if (segments.length) {
					editor.addCurve(segments, closed);
					state.setStatus('status.curveSelected');
				}
				return;
			}
			lastClick = now;
			const last = anchors.at(-1);
			if (last && Math.hypot(point.x - last.x, point.y - last.y) < 0.5) return;
			anchors.push(point);
			if (anchors.length === 1) state.setStatus('status.pointStartAdded');
			else state.setStatus('status.pointAnchorAdded', { count: anchors.length });
		}
		if (closed) {
			overlays.updateSnapPreviewCircle(point, snap.radius);
			state.setSnapPreviewStatus('status.closeSnapPreview');
		} else if (grid) snap.showGrid(point, grid.gridCoordinate);
		else snap.clear();
		hover = point;
		redrawDraft();
	}

	function canClose(stroke: paper.Path) {
		return (
			state.snapClosedPaths &&
			stroke.segments.length >= 3 &&
			closeSnap(stroke.firstSegment.point, stroke.lastSegment.point, snap.radius)
		);
	}

	function brush(raw: Point, start: boolean) {
		if (start) {
			path = new scope.Path({
				strokeColor: state.stroke,
				strokeWidth: state.strokeWidth,
				strokeCap: 'round',
				strokeJoin: 'round',
				parent: renderer.layers.curves
			});
		}
		if (!path) return;
		const grid = snap.grid(raw);
		const point = grid?.targetPoint ?? raw;
		path.add(new scope.Point(point.x, point.y));
		if (grid) snap.showGrid(point, grid.gridCoordinate);
		else if (canClose(path)) {
			state.clearSnapPreviewStatus();
			overlays.updateSnapPreviewCircle(point, snap.radius);
		} else snap.clear();
	}

	function finishBrush() {
		if (!path) return;
		snap.clear();
		if (state.simplifyTolerance > 0) path.simplify(state.simplifyTolerance);
		if (state.smoothDrawnPath) path.smooth({ type: 'continuous' });
		const closed = canClose(path);
		if (closed) {
			path.lastSegment.point = path.firstSegment.point.clone();
			path.closed = true;
		}
		const segments = segmentsFromPath(path);
		path.remove();
		path = null;
		editor.addCurve(segments, closed);
	}

	return { cancelDraft, setTool, redrawDraft, pointMode, brush, finishBrush };
}
