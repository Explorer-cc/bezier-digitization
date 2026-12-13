import { describe, expect, it } from 'vitest';
import { buildSegmentsFromPoints } from '../core/curve';
import { createHistory, type HistoryState } from './history';

function makeState(): HistoryState {
	return {
		curves: [
			{
				id: 'c',
				name: 'Curve',
				stroke: '#000',
				strokeWidth: 1,
				closed: false,
				segments: buildSegmentsFromPoints([
					{ x: 0, y: 0 },
					{ x: 6, y: 3 }
				])
			}
		],
		image: {
			id: 'i',
			name: 'Reference',
			src: 'ref.png',
			x: 5,
			y: 10,
			width: 80,
			height: 60,
			rotation: 15,
			opacity: 0.5,
			locked: false
		},
		imageNaturalSize: { width: 800, height: 600 },
		coordinateSystem: {
			originCanvas: { x: 0, y: 0 },
			xAxisPoint: { x: 100, y: 0 },
			unitCanvasLength: 100,
			axisUnits: { x: 2, y: 1 }
		},
		showGrid: true,
		selectedCurveIds: ['c'],
		selectedObject: { type: 'curve', id: 'c' },
		canUndo: false,
		canRedo: false
	};
}

describe('editor history', () => {
	it('groups repeated begins into one edit and consumes it only once', () => {
		const state = makeState();
		const history = createHistory(state);
		history.begin();
		state.curves[0].segments[0].control1.x = 4;
		history.begin();
		state.curves[0].segments[0].control1.x = 7;
		expect(history.commit()).toBe(true);
		expect(history.commit()).toBe(false);
		expect(state.canUndo).toBe(true);
		expect(history.restore('undo')).toBe('undo');
		expect(state.curves[0].segments[0].control1.x).toBe(2);
		expect(state.canUndo).toBe(false);
		expect(history.restore('undo')).toBeNull();
		expect(history.restore('redo')).toBe('redo');
		expect(state.curves[0].segments[0].control1.x).toBe(7);
		expect(state.canRedo).toBe(false);
	});

	it('restores independent image, geometry, selection and calibration snapshots in both directions', () => {
		const state = makeState();
		const history = createHistory(state);
		history.begin();
		state.image = null;
		state.imageNaturalSize = null;
		state.curves[0].segments[0].end.y = -5;
		state.selectedCurveIds.pop();
		state.selectedObject = null;
		state.coordinateSystem.originCanvas.x = 10;
		state.coordinateSystem.xAxisPoint.x = 160;
		state.coordinateSystem.unitCanvasLength = 150;
		state.coordinateSystem.axisUnits.x = 5;
		state.coordinateSystem.axisUnits.y = 0.5;
		state.showGrid = false;
		history.commit();
		const edited = structuredClone(state);

		history.restore('undo');
		expect(state).toEqual({ ...makeState(), canRedo: true });
		history.restore('redo');
		expect(state).toEqual(edited);
	});

	it('cancels a live drag before traversing history, even without a previous edit', () => {
		const state = makeState();
		const history = createHistory(state);
		history.begin();
		state.image!.x = 60;
		expect(history.restore('undo')).toBe('cancel');
		expect(state).toEqual(makeState());
		expect(history.commit()).toBe(false);

		history.begin();
		state.image!.x = 20;
		history.commit();
		history.begin();
		state.image!.x = 40;
		expect(history.restore('undo')).toBe('cancel');
		expect(state.image!.x).toBe(20);
		expect(state.canRedo).toBe(false);
		expect(history.restore('undo')).toBe('undo');
		expect(state.image!.x).toBe(5);

		history.begin();
		state.image!.x = 80;
		expect(history.restore('redo')).toBe('cancel');
		expect(state.image!.x).toBe(5);
		expect(state.canRedo).toBe(true);
		expect(history.restore('redo')).toBe('redo');
		expect(state.image!.x).toBe(20);
	});

	it('retains redo across a reverted gesture but discards it on a new branch', () => {
		const state = makeState();
		const history = createHistory(state);
		history.begin();
		state.imageNaturalSize = { width: 1024, height: 768 };
		expect(history.commit()).toBe(true);
		history.restore('undo');
		history.begin();
		state.selectedCurveIds = [];
		state.selectedCurveIds = ['c'];
		expect(history.commit()).toBe(false);
		expect(state.canUndo).toBe(false);
		expect(state.canRedo).toBe(true);
		expect(history.restore('redo')).toBe('redo');
		expect(state.imageNaturalSize).toEqual({ width: 1024, height: 768 });

		history.restore('undo');
		history.begin();
		state.selectedCurveIds = [];
		expect(history.commit()).toBe(true);
		expect(state.canRedo).toBe(false);
		expect(history.restore('redo')).toBeNull();
		expect(state.imageNaturalSize).toEqual({ width: 800, height: 600 });
	});
});
