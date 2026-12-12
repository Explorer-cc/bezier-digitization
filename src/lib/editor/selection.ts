import type { EditorState } from './state.svelte';

export function createSelection(state: EditorState, redraw: () => void) {
	// Mutations can change selection and geometry in the same history entry.
	function setCurves(ids: string[]) {
		state.selectedCurveIds = ids;
		state.selectedObject = ids.length ? { type: 'curve', id: ids[0] } : null;
	}

	function selectCurves(ids: string[]) {
		setCurves(ids);
		redraw();
		if (!ids.length) state.setStatus('status.curveSelectionCleared');
		else if (ids.length === 1) state.setStatus('status.curveSelected');
		else state.setStatus('status.curvesSelected', { count: ids.length });
	}

	function toggleCurve(id: string) {
		selectCurves(
			state.selectedCurveIdSet.has(id)
				? state.selectedCurveIds.filter((selectedId) => selectedId !== id)
				: [...state.selectedCurveIds, id]
		);
	}

	function selectImage() {
		if (!state.image) return;
		state.selectedObject = { type: 'image', id: state.image.id };
		state.selectedCurveIds = [];
		redraw();
		state.setStatus('status.imageSelected');
	}

	function clear() {
		setCurves([]);
		redraw();
		state.setStatus('status.objectSelectionCleared');
	}

	return { setCurves, selectCurves, toggleCurve, selectImage, clear };
}
