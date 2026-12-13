import type { EditorState } from './state.svelte';

type EditorSnapshot = Pick<
	EditorState,
	| 'curves'
	| 'image'
	| 'imageNaturalSize'
	| 'coordinateSystem'
	| 'showGrid'
	| 'selectedCurveIds'
	| 'selectedObject'
>;

export type HistoryState = EditorSnapshot & Pick<EditorState, 'canUndo' | 'canRedo'>;
export type HistoryAction = 'undo' | 'redo' | 'cancel';

// Copy plain data explicitly: the live editor can contain nested reactive proxies.
function snapshot(state: EditorSnapshot): EditorSnapshot {
	const { coordinateSystem } = state;
	return {
		curves: state.curves.map((curve) => ({
			...curve,
			segments: curve.segments.map((segment) => ({
				start: { ...segment.start },
				control1: { ...segment.control1 },
				control2: { ...segment.control2 },
				end: { ...segment.end }
			}))
		})),
		image: state.image && { ...state.image },
		imageNaturalSize: state.imageNaturalSize && { ...state.imageNaturalSize },
		coordinateSystem: {
			...coordinateSystem,
			originCanvas: { ...coordinateSystem.originCanvas },
			xAxisPoint: { ...coordinateSystem.xAxisPoint },
			axisUnits: { ...coordinateSystem.axisUnits }
		},
		showGrid: state.showGrid,
		selectedCurveIds: [...state.selectedCurveIds],
		selectedObject: state.selectedObject && { ...state.selectedObject }
	};
}

// Compare just the captured fields, without serializing image data or cloning the live state.
function matchesSnapshot<T>(before: T, current: T): boolean {
	if (before === current) return true;
	if (!before || !current || typeof before !== 'object' || typeof current !== 'object')
		return false;
	if (Array.isArray(before)) {
		return (
			Array.isArray(current) &&
			before.length === current.length &&
			before.every((item, i) => matchesSnapshot(item, current[i]))
		);
	}
	for (const key in before) {
		if (!matchesSnapshot(before[key], current[key])) return false;
	}
	return true;
}

export function createHistory(state: HistoryState) {
	const undoStack: EditorSnapshot[] = [];
	const redoStack: EditorSnapshot[] = [];
	let pending: EditorSnapshot | null = null;

	function updateFlags() {
		state.canUndo = undoStack.length > 0;
		state.canRedo = redoStack.length > 0;
	}

	function begin() {
		pending ??= snapshot(state);
	}

	function commit(): boolean {
		const before = pending;
		pending = null;
		if (!before || matchesSnapshot(before, state)) return false;
		undoStack.push(before);
		redoStack.length = 0;
		updateFlags();
		return true;
	}

	function restore(action: HistoryAction): HistoryAction | null {
		// An interrupted edit belongs to neither stack, even on an empty canvas.
		if (pending) {
			Object.assign(state, pending);
			pending = null;
			return 'cancel';
		}
		if (action === 'cancel') return null;

		const from = action === 'undo' ? undoStack : redoStack;
		const to = action === 'undo' ? redoStack : undoStack;
		const target = from.pop();
		if (!target) return null;
		to.push(snapshot(state));
		Object.assign(state, target);
		updateFlags();
		return action;
	}

	return { begin, commit, restore };
}
