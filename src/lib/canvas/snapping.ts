import { closeSnap, controlSnap, getSnapRadius, gridSnap } from '../core/snapping';
import type { CurveHandle, CurvePath, Point } from '../core/types';
import type { EditorState } from '../editor/state.svelte';
import type { Renderer } from './renderer';

const guideStatus = {
	horizontal: 'status.controlHorizontalSnap',
	vertical: 'status.controlVerticalSnap',
	collinear: 'status.controlCollinearSnap'
};

export function oppositeEndpoint(curve: CurvePath, handle: CurveHandle) {
	if (curve.closed || handle.kind !== 'anchor') return null;
	if (handle.index === 0) return curve.segments[curve.segments.length - 1].end;
	if (handle.index === curve.segments.length) return curve.segments[0].start;
	return null;
}

export class SnapPreview {
	constructor(
		private state: EditorState,
		private view: paper.View,
		private overlays: Renderer['overlays']
	) {}

	get radius() {
		return getSnapRadius(this.state.closedPathSnapDistance, this.view.zoom);
	}

	clear() {
		this.overlays.clearSnapPreviewCircle();
		this.overlays.clearCollinearControlSnapPreview();
		this.state.clearSnapPreviewStatus();
	}

	grid(point: Point) {
		if (!this.state.snapToGridPoints) return null;
		return gridSnap(point, this.state.coordinateSystem, this.radius);
	}

	showGrid(target: Point, coordinate: Point) {
		this.overlays.updateSnapPreviewCircle(target, this.radius);
		this.state.setSnapPreviewStatus('status.gridSnap', { x: coordinate.x, y: coordinate.y });
	}

	curvePoint(curve: CurvePath, handle: CurveHandle, raw: Point) {
		const grid = this.grid(raw);
		const point = grid?.targetPoint ?? raw;
		if (handle.kind === 'anchor') {
			const other = oppositeEndpoint(curve, handle);
			if (other && this.state.snapClosedPaths && closeSnap(raw, other, this.radius)) {
				this.overlays.updateSnapPreviewCircle(other, this.radius);
				this.state.clearSnapPreviewStatus();
				return other;
			}
		} else {
			const guide = controlSnap(
				curve,
				{ kind: handle.kind, index: handle.index },
				point,
				this.state,
				this.view.bounds
			);
			if (guide) {
				this.overlays.clearSnapPreviewCircle();
				this.overlays.updateCollinearControlSnapPreview(guide.guideStart, guide.guideEnd);
				this.state.setSnapPreviewStatus(guideStatus[guide.orientation]);
				return guide.snappedPoint;
			}
		}
		if (grid) {
			this.overlays.clearCollinearControlSnapPreview();
			this.showGrid(grid.targetPoint, grid.gridCoordinate);
		} else this.clear();
		return point;
	}
}
