import { moveOrigin, moveUnit } from '../core/coordinate';
import type { CubicBezierSegment, CurvePath, ImageTransformSnapshot, Point } from '../core/types';
import { createHistory, type HistoryAction } from './history';
import { createSelection } from './selection';
import type { EditorState, StatusDescriptor } from './state.svelte';

export type Change = 'curves' | 'style' | 'image' | 'opacity' | 'calibration' | 'restore';

export function createEditor(
	state: EditorState,
	curveName: (count: number) => string,
	render: (change: Change) => void
) {
	const history = createHistory(state);
	const selection = createSelection(state, () => render('curves'));

	function finish(key: string, values?: StatusDescriptor['values']) {
		if (history.commit()) state.setStatus(key, values);
	}

	function restore(action: HistoryAction) {
		const applied = history.restore(action);
		if (!applied) return false;
		render('restore');
		state.setStatus(`status.${applied}`);
		return true;
	}

	function addCurve(segments: CubicBezierSegment[], closed: boolean) {
		if (!segments.length) return;
		const curve: CurvePath = {
			id: crypto.randomUUID(),
			name: curveName(state.curves.length + 1),
			segments,
			stroke: state.stroke,
			strokeWidth: state.strokeWidth,
			closed
		};
		history.begin();
		state.curves = [...state.curves, curve];
		selection.setCurves([curve.id]);
		finish(closed ? 'status.closedBezierCurveCreated' : 'status.bezierCurveCreated', {
			count: segments.length
		});
		render('curves');
	}

	function replaceCurve(updated: CurvePath) {
		state.curves = state.curves.map((curve) => (curve.id === updated.id ? updated : curve));
		render('curves');
	}

	function renameSelectedCurve(name: string) {
		const curve = state.selectedCurveObject;
		const next = name.trim();
		if (!curve || !next || next === curve.name) return;
		history.begin();
		state.curves = state.curves.map((item) =>
			item.id === curve.id ? { ...item, name: next } : item
		);
		finish('status.pathNameUpdated');
	}

	// Continuous inputs begin on the first input and commit only on change.
	function updateStyle(
		changes: Partial<Pick<CurvePath, 'stroke' | 'strokeWidth'>>,
		status?: StatusDescriptor
	) {
		if (!state.selectedCurveIds.length) return;
		history.begin();
		state.curves = state.curves.map((curve) =>
			state.selectedCurveIdSet.has(curve.id) ? { ...curve, ...changes } : curve
		);
		render('style');
		if (status) finish(status.key, status.values);
	}

	function removeSelectedCurves() {
		const ids = state.selectedCurveIdSet;
		if (!ids.size) return;
		history.begin();
		state.curves = state.curves.filter((curve) => !ids.has(curve.id));
		const last = state.curves.at(-1);
		selection.setCurves(last ? [last.id] : []);
		finish('status.curvesDeleted', { count: ids.size });
		render('curves');
	}

	function clearCurves() {
		if (!state.curves.length) return;
		history.begin();
		state.curves = [];
		if (state.selectedObject?.type === 'curve') selection.setCurves([]);
		finish('status.curvesCleared');
		render('curves');
	}

	function removeImage() {
		if (!state.selectedImage) return;
		history.begin();
		state.image = null;
		state.imageNaturalSize = null;
		selection.setCurves([]);
		finish('status.imageDeleted');
		render('image');
	}

	function updateOpacity(opacity: number) {
		if (!state.selectedImage || state.selectedImage.opacity === opacity) return;
		history.begin();
		state.image = { ...state.selectedImage, opacity };
		render('opacity');
	}

	function toggleImageLock() {
		if (!state.selectedImage) return;
		const locked = !state.selectedImage.locked;
		history.begin();
		state.image = { ...state.selectedImage, locked };
		finish(locked ? 'status.imageLocked' : 'status.imageUnlocked');
		render('image');
	}

	function transformImage(transform: Partial<ImageTransformSnapshot>) {
		if (!state.selectedImage) return;
		state.image = { ...state.selectedImage, ...transform };
		render('image');
	}

	function moveImage(delta: Point) {
		const image = state.selectedImage;
		if (!image || image.locked) return;
		transformImage({ x: image.x + delta.x, y: image.y + delta.y });
	}

	function unitValues() {
		const { unitCanvasLength, axisUnits } = state.coordinateSystem;
		return { length: unitCanvasLength.toFixed(1), ...axisUnits };
	}

	function calibrate(handle: 'origin' | 'unit', point: Point) {
		if (handle === 'origin') {
			state.coordinateSystem = moveOrigin(state.coordinateSystem, point);
			state.setStatus('status.originUpdated', { x: Math.round(point.x), y: Math.round(point.y) });
		} else {
			state.coordinateSystem = moveUnit(state.coordinateSystem, point);
			state.setStatus('status.unitLengthUpdated', unitValues());
		}
		render('calibration');
	}

	function updateAxisUnit(axis: keyof Point, value: number) {
		const { coordinateSystem } = state;
		if (value === coordinateSystem.axisUnits[axis]) return;
		history.begin();
		state.coordinateSystem = {
			...coordinateSystem,
			axisUnits: { ...coordinateSystem.axisUnits, [axis]: value }
		};
		finish('status.unitLengthUpdated', unitValues());
		render('calibration');
	}

	function updateShowGrid(value: boolean) {
		history.begin();
		state.showGrid = value;
		finish(value ? 'status.gridShown' : 'status.gridHidden');
		render('calibration');
	}

	return {
		state,
		selection,
		begin: history.begin,
		finish,
		restore,
		addCurve,
		replaceCurve,
		renameSelectedCurve,
		updateStyle,
		removeSelectedCurves,
		clearCurves,
		removeImage,
		updateOpacity,
		toggleImageLock,
		transformImage,
		moveImage,
		calibrate,
		updateAxisUnit,
		updateShowGrid
	};
}

// The canvas can drive gestures but doesn't need panel or export commands.
export interface CanvasEditor {
	state: EditorState;
	selection: {
		selectImage(): void;
		selectCurves(ids: string[]): void;
		toggleCurve(id: string): void;
		clear(): void;
	};
	begin(): void;
	finish(key: string, values?: StatusDescriptor['values']): void;
	restore(action: HistoryAction): boolean;
	addCurve(segments: CubicBezierSegment[], closed: boolean): void;
	replaceCurve(curve: CurvePath): void;
	removeSelectedCurves(): void;
	removeImage(): void;
	moveImage(delta: Point): void;
	transformImage(transform: Partial<ImageTransformSnapshot>): void;
	calibrate(handle: 'origin' | 'unit', point: Point): void;
}
