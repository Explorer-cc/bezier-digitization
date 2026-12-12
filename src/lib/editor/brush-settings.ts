import { browser } from '$app/environment';
import { screenPixelsPerPoint } from '../core/snapping';
import type { EditorState } from './state.svelte';

const storageKey = 'tikz-curve-digitizer:brush-settings';

type BrushSettings = Pick<
	EditorState,
	| 'simplifyTolerance'
	| 'smoothDrawnPath'
	| 'snapToGridPoints'
	| 'snapOrthogonalControlPoints'
	| 'snapCollinearControlPoints'
	| 'snapAngleTolerance'
	| 'closedPathSnapDistance'
> & { closedPathSnapDistanceUnit: 'px' | 'pt' };

function clamp(value: number, min: number, max: number) {
	return Math.min(max, Math.max(min, value));
}

export function persistBrushSettings(state: EditorState) {
	if (!browser) return;
	const settings: BrushSettings = {
		simplifyTolerance: state.simplifyTolerance,
		smoothDrawnPath: state.smoothDrawnPath,
		snapToGridPoints: state.snapToGridPoints,
		snapOrthogonalControlPoints: state.snapOrthogonalControlPoints,
		snapCollinearControlPoints: state.snapCollinearControlPoints,
		snapAngleTolerance: state.snapAngleTolerance,
		closedPathSnapDistance: state.closedPathSnapDistance,
		closedPathSnapDistanceUnit: 'pt'
	};
	localStorage.setItem(storageKey, JSON.stringify(settings));
}

export function loadBrushSettings(state: EditorState) {
	if (!browser) return;
	const raw = localStorage.getItem(storageKey);
	if (!raw) return;

	try {
		const parsed: Partial<BrushSettings> = JSON.parse(raw);
		state.simplifyTolerance = clamp(parsed.simplifyTolerance ?? state.simplifyTolerance, 0, 5);
		state.smoothDrawnPath = parsed.smoothDrawnPath ?? state.smoothDrawnPath;
		state.snapToGridPoints = parsed.snapToGridPoints ?? state.snapToGridPoints;
		state.snapOrthogonalControlPoints =
			parsed.snapOrthogonalControlPoints ?? state.snapOrthogonalControlPoints;
		state.snapCollinearControlPoints =
			parsed.snapCollinearControlPoints ?? state.snapCollinearControlPoints;
		state.snapAngleTolerance = clamp(parsed.snapAngleTolerance ?? state.snapAngleTolerance, 5, 30);
		const distance = parsed.closedPathSnapDistance ?? state.closedPathSnapDistance;
		state.closedPathSnapDistance = clamp(
			parsed.closedPathSnapDistanceUnit === 'pt' ? distance : distance / screenPixelsPerPoint,
			4,
			38
		);
	} catch {
		localStorage.removeItem(storageKey);
	}
}
