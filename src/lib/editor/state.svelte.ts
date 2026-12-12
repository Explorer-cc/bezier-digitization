import { SvelteSet } from 'svelte/reactivity';
import { defaultCoordinateSystem } from '../core/coordinate';
import { exportCurves } from '../core/exporter';
import type {
	CanvasObjectType,
	CanvasImage,
	CoordinateSystem,
	CurvePath,
	ExportFormat,
	ToolMode
} from '../core/types';

type TranslationValues = Record<string, string | number | boolean | Date | null | undefined>;
export type StatusDescriptor = {
	key: string;
	values?: TranslationValues;
};

export class EditorState {
	activeTool = $state<ToolMode>('pan');
	image = $state<CanvasImage | null>(null);
	selectedObject = $state<{ type: CanvasObjectType; id: string } | null>(null);
	curves = $state<CurvePath[]>([]);
	selectedCurveIds = $state<string[]>([]);
	coordinateSystem = $state<CoordinateSystem>({
		...defaultCoordinateSystem
	});
	precision = $state(3);
	exportFormat = $state<ExportFormat>('tikz');
	stroke = $state('#111827');
	strokeWidth = $state(0.4);
	simplifyTolerance = $state(2.5);
	smoothDrawnPath = $state(true);
	snapToGridPoints = $state(false);
	snapClosedPaths = $state(true);
	snapOrthogonalControlPoints = $state(false);
	snapCollinearControlPoints = $state(true);
	snapAngleTolerance = $state(10);
	closedPathSnapDistance = $state(15);
	showGrid = $state(true);
	imageNaturalSize: { width: number; height: number } | null = null;
	canUndo = $state(false);
	canRedo = $state(false);
	hoverCanvasCursor = $state<string | null>(null);
	status = $state.raw<StatusDescriptor>({ key: 'status.ready' });
	snapPreview = $state.raw<StatusDescriptor | null>(null);
	readonly selectedCurveIdSet = $derived(new SvelteSet(this.selectedCurveIds));
	readonly selectedCurves = $derived(
		this.curves.filter((curve) => this.selectedCurveIdSet.has(curve.id))
	);
	readonly selectedImage = $derived(
		this.selectedObject?.type === 'image' && this.image?.id === this.selectedObject.id
			? this.image
			: null
	);
	readonly selectedCurveObject = $derived(
		this.selectedObject?.type === 'curve'
			? (this.curves.find((c) => c.id === this.selectedObject?.id) ?? null)
			: null
	);
	readonly exportCode = $derived(
		exportCurves(this.selectedCurves, this.coordinateSystem, {
			precision: this.precision,
			format: this.exportFormat
		})
	);
	readonly canvasCursorClass = $derived(
		this.hoverCanvasCursor ?? (this.activeTool === 'pan' ? 'cursor-pan-tool' : 'cursor-crosshair')
	);
	setStatus(key: string, values?: TranslationValues) {
		this.status = { key, values };
	}
	setSnapPreviewStatus(key: string, values?: TranslationValues) {
		this.snapPreview = { key, values };
	}
	clearSnapPreviewStatus() {
		this.snapPreview = null;
	}
}
