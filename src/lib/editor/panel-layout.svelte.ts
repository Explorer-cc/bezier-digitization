type Panel = 'left' | 'right';

type Resize = {
	panel: Panel | 'curves';
	pointerId: number;
	target: HTMLElement;
	start: number;
	size: number;
	cursor: string;
	userSelect: string;
};

const leftPanelMinWidth = 296;
const minCurvesHeight = 140;
const minSettingsHeight = 120;
const preferredSettingsHeight = 164;
const minOutputHeight = 160;
const separatorHeight = 16;

function clamp(value: number, min: number, max: number) {
	return Math.min(max, Math.max(min, value));
}

export class PanelLayout {
	rightPanelHost = $state<HTMLElement>();
	compact = $state(false);
	leftPanelWidth = $state(leftPanelMinWidth);
	rightPanelWidth = $state(360);
	leftPanelCollapsed = $state(false);
	rightPanelCollapsed = $state(false);
	rightCurvesPanelHeight = $state(220);
	rightSettingsPanelHeight = $state(preferredSettingsHeight);

	#resize = $state.raw<Resize | null>(null);
	readonly resizingPanel = $derived(
		this.#resize && this.#resize.panel !== 'curves' ? this.#resize.panel : null
	);
	readonly resizingRightSection = $derived(this.#resize?.panel === 'curves');
	readonly workspaceGridColumns = $derived(
		this.compact
			? '0 34px 0 minmax(0, 1fr) 0 34px 0'
			: `${this.leftPanelCollapsed ? 0 : this.leftPanelWidth}px 32px 6px minmax(0, 1fr) 6px 32px ${this.rightPanelCollapsed ? 0 : this.rightPanelWidth}px`
	);

	readonly #scheduleCanvasResize: () => void;

	constructor(scheduleCanvasResize: () => void) {
		this.#scheduleCanvasResize = scheduleCanvasResize;
	}

	watchViewport() {
		const media = window.matchMedia('(max-width: 1023px)');
		const update = () => {
			this.#stopResize();
			this.compact = media.matches;
			this.leftPanelCollapsed = this.rightPanelCollapsed = this.compact;
		};
		update();
		media.addEventListener('change', update);
		return () => media.removeEventListener('change', update);
	}

	fitRightPanelLayoutToAvailableHeight = () => {
		if (!this.rightPanelHost) return;
		const height = this.rightPanelHost.clientHeight;
		const maxSettingsHeight = Math.max(
			minSettingsHeight,
			height - minCurvesHeight - minOutputHeight - separatorHeight
		);
		this.rightSettingsPanelHeight = clamp(
			preferredSettingsHeight,
			minSettingsHeight,
			maxSettingsHeight
		);
		this.#setCurvesHeight(this.rightCurvesPanelHeight, height);
	};

	#setCurvesHeight(height: number, availableHeight: number) {
		const maxHeight = Math.max(
			minCurvesHeight,
			availableHeight - this.rightSettingsPanelHeight - minOutputHeight - separatorHeight
		);
		this.rightCurvesPanelHeight = clamp(height, minCurvesHeight, maxHeight);
	}

	togglePanel = (panel: Panel, event: MouseEvent) => {
		event.stopPropagation();
		if (panel === 'left') {
			this.leftPanelCollapsed = !this.leftPanelCollapsed;
			if (this.compact) this.rightPanelCollapsed = true;
		} else {
			this.rightPanelCollapsed = !this.rightPanelCollapsed;
			if (this.compact) this.leftPanelCollapsed = true;
		}
		this.#scheduleCanvasResize();
	};

	startPanelResize = (panel: Panel, event: PointerEvent) => {
		if (panel === 'left' ? this.leftPanelCollapsed : this.rightPanelCollapsed) return;
		this.#startResize(panel, event, panel === 'left' ? this.leftPanelWidth : this.rightPanelWidth);
	};

	startRightSectionResize = (event: PointerEvent) => {
		if (this.rightPanelCollapsed) return;
		this.#startResize('curves', event, this.rightCurvesPanelHeight);
	};

	#startResize(panel: Resize['panel'], event: PointerEvent, size: number) {
		if (this.#resize) return;
		const target = event.currentTarget as HTMLElement;
		target.setPointerCapture(event.pointerId);
		const { style } = document.body;
		this.#resize = {
			panel,
			pointerId: event.pointerId,
			target,
			start: panel === 'curves' ? event.clientY : event.clientX,
			size,
			cursor: style.cursor,
			userSelect: style.userSelect
		};
		style.cursor = panel === 'curves' ? 'row-resize' : 'col-resize';
		style.userSelect = 'none';
		window.addEventListener('pointermove', this.#moveResize);
		window.addEventListener('pointerup', this.#stopResize);
		window.addEventListener('pointercancel', this.#stopResize);
		target.addEventListener('lostpointercapture', this.#stopResize);
	}

	#moveResize = (event: PointerEvent) => {
		const resize = this.#resize;
		if (!resize || event.pointerId !== resize.pointerId) return;
		if (resize.panel === 'curves') {
			if (!this.rightPanelHost) return;
			this.#setCurvesHeight(
				resize.size + event.clientY - resize.start,
				this.rightPanelHost.getBoundingClientRect().height
			);
			return;
		}
		const delta = event.clientX - resize.start;
		if (resize.panel === 'left') {
			this.leftPanelWidth = clamp(resize.size + delta, leftPanelMinWidth, 460);
		} else {
			this.rightPanelWidth = clamp(resize.size - delta, 300, 620);
		}
		this.#scheduleCanvasResize();
	};

	#stopResize = (event?: PointerEvent) => {
		const resize = this.#resize;
		if (!resize || (event && event.pointerId !== resize.pointerId)) return;
		this.#resize = null;
		window.removeEventListener('pointermove', this.#moveResize);
		window.removeEventListener('pointerup', this.#stopResize);
		window.removeEventListener('pointercancel', this.#stopResize);
		resize.target.removeEventListener('lostpointercapture', this.#stopResize);
		if (resize.target.hasPointerCapture(resize.pointerId)) {
			resize.target.releasePointerCapture(resize.pointerId);
		}
		document.body.style.cursor = resize.cursor;
		document.body.style.userSelect = resize.userSelect;
		if (event && resize.panel !== 'curves') this.#scheduleCanvasResize();
	};

	destroy() {
		this.#stopResize();
	}
}
