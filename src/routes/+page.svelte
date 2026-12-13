<script lang="ts">
	import { mountCanvas, type CanvasRuntime } from '$lib/canvas/runtime';
	import { loadBrushSettings, persistBrushSettings } from '$lib/editor/brush-settings';
	import { createEditor } from '$lib/editor/editor';
	import { copyExport, downloadExport } from '$lib/editor/export-actions';
	import { PanelLayout } from '$lib/editor/panel-layout.svelte';
	import { EditorState } from '$lib/editor/state.svelte';
	import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from '@lucide/svelte';
	import { onMount } from 'svelte';
	import { _ } from 'svelte-i18n';
	import BrushSettings from '../components/BrushSettings.svelte';
	import CalibrationSettings from '../components/CalibrationSettings.svelte';
	import CanvasWorkspace from '../components/CanvasWorkspace.svelte';
	import CurveListPanel from '../components/CurveListPanel.svelte';
	import ExportPanel from '../components/ExportPanel.svelte';
	import Header from '../components/Header.svelte';
	import ObjectPropertiesPanel from '../components/ObjectPropertiesPanel.svelte';
	import Toolbar from '../components/Toolbar.svelte';

	let canvas = $state<HTMLCanvasElement>();
	let canvasHost = $state<HTMLElement>();
	let runtime = $state.raw<CanvasRuntime>();
	const layout = new PanelLayout(() => runtime?.scheduleResize());
	const model = new EditorState();
	const editor = createEditor(
		model,
		(count) => $_('curves.defaultName', { values: { count } }),
		(change) => runtime?.render(change)
	);
	const status = $derived($_(model.status.key, { values: model.status.values }));
	const overlayStatus = $derived(
		model.snapPreview
			? `${status} | ${$_(model.snapPreview.key, { values: model.snapPreview.values })}`
			: status
	);

	onMount(() => {
		loadBrushSettings(model);
		const unwatchViewport = layout.watchViewport();
		let disposed = false;
		void import('paper').then(({ default: paper }) => {
			if (disposed) return;
			runtime = mountCanvas(
				new paper.PaperScope(),
				editor,
				canvas!,
				canvasHost!,
				layout.rightPanelHost!,
				layout.fitRightPanelLayoutToAvailableHeight
			);
		});
		return () => {
			disposed = true;
			unwatchViewport();
			layout.destroy();
			runtime?.destroy();
		};
	});

	// Read saved preferences before tracking changes, including on hydration.
	$effect(() => {
		if (runtime) persistBrushSettings(model);
	});
</script>

<svelte:head>
	<title>{$_('app.title')}</title>
</svelte:head>

<main class="workbench flex h-dvh flex-col overflow-hidden">
	<Header onSelectImageFile={(file) => runtime?.loadImage(file)} />

	<div
		class="workspace"
		class:compact={layout.compact}
		class:resizing={layout.resizingPanel !== null}
		style:grid-template-columns={layout.workspaceGridColumns}
	>
		<aside id="tool-panel" class="surface side-panel tool-panel" inert={layout.leftPanelCollapsed}>
			<Toolbar
				activeTool={model.activeTool}
				canUndo={model.canUndo}
				canRedo={model.canRedo}
				onSetTool={(mode) => runtime?.setTool(mode)}
				onUndo={() => editor.restore('undo')}
				onRedo={() => editor.restore('redo')}
			/>
			<ObjectPropertiesPanel
				selectedImage={model.selectedImage}
				selectedCurves={model.selectedCurves}
				selectedCurveObject={model.selectedCurveObject}
				onStartImageOpacityEdit={editor.begin}
				onUpdateImageOpacity={editor.updateOpacity}
				onCommitImageOpacityEdit={() => editor.finish('status.imageOpacityUpdated')}
				onToggleImageLock={editor.toggleImageLock}
				onFitImageToCanvas={() => runtime?.placeImage('fit')}
				onResetImageTransform={() => runtime?.placeImage('reset')}
				onRenameSelectedCurve={editor.renameSelectedCurve}
				onUpdateSelectedCurveStyle={editor.updateStyle}
				onUpdateSelectedCurveStrokeWidth={(strokeWidth) => editor.updateStyle({ strokeWidth })}
				onCommitSelectedCurveStrokeWidth={() =>
					editor.finish(
						model.selectedCurveIds.length > 1
							? 'status.pathStrokeWidthBatchUpdated'
							: 'status.pathStrokeWidthUpdated'
					)}
			/>
			<BrushSettings
				bind:stroke={model.stroke}
				bind:strokeWidth={model.strokeWidth}
				bind:simplifyTolerance={model.simplifyTolerance}
				bind:smoothDrawnPath={model.smoothDrawnPath}
				bind:snapToGridPoints={model.snapToGridPoints}
				bind:snapClosedPaths={model.snapClosedPaths}
				bind:snapOrthogonalControlPoints={model.snapOrthogonalControlPoints}
				bind:snapCollinearControlPoints={model.snapCollinearControlPoints}
				bind:snapAngleTolerance={model.snapAngleTolerance}
				bind:closedPathSnapDistance={model.closedPathSnapDistance}
			/>
			<CalibrationSettings
				disabled={!runtime}
				unitCanvasLength={model.coordinateSystem.unitCanvasLength}
				axisUnits={model.coordinateSystem.axisUnits}
				showGrid={model.showGrid}
				onUpdateAxisUnit={editor.updateAxisUnit}
				onUpdateShowGrid={editor.updateShowGrid}
			/>
		</aside>

		<div class="panel-rail left-rail">
			<button
				class="panel-toggle"
				aria-expanded={!layout.leftPanelCollapsed}
				aria-controls="tool-panel"
				aria-label={layout.leftPanelCollapsed
					? $_('layout.showLeftPanel')
					: $_('layout.hideLeftPanel')}
				title={layout.leftPanelCollapsed ? $_('layout.showLeftPanel') : $_('layout.hideLeftPanel')}
				onclick={(event) => layout.togglePanel('left', event)}
				type="button"
			>
				{#if layout.leftPanelCollapsed}
					<PanelLeftOpen size={15} />
				{:else}
					<PanelLeftClose size={15} />
				{/if}
			</button>
		</div>

		<div
			role="separator"
			aria-orientation="vertical"
			aria-label={$_('layout.resizeLeftPanel')}
			class="column-grip"
			class:active={layout.resizingPanel === 'left'}
			aria-disabled={layout.leftPanelCollapsed}
			onpointerdown={(event) => layout.startPanelResize('left', event)}
		></div>

		<CanvasWorkspace
			bind:canvas
			bind:hostElement={canvasHost}
			canvasReady={!!runtime}
			{overlayStatus}
			canvasCursorClass={model.canvasCursorClass}
			onResetView={() => runtime?.resetView()}
			onWheel={(event) => runtime?.zoom(event)}
		/>

		<div
			role="separator"
			aria-orientation="vertical"
			aria-label={$_('layout.resizeRightPanel')}
			class="column-grip"
			class:active={layout.resizingPanel === 'right'}
			aria-disabled={layout.rightPanelCollapsed}
			onpointerdown={(event) => layout.startPanelResize('right', event)}
		></div>

		<div class="panel-rail right-rail">
			<button
				class="panel-toggle"
				aria-expanded={!layout.rightPanelCollapsed}
				aria-controls="export-panel"
				aria-label={layout.rightPanelCollapsed
					? $_('layout.showRightPanel')
					: $_('layout.hideRightPanel')}
				title={layout.rightPanelCollapsed
					? $_('layout.showRightPanel')
					: $_('layout.hideRightPanel')}
				onclick={(event) => layout.togglePanel('right', event)}
				type="button"
			>
				{#if layout.rightPanelCollapsed}
					<PanelRightOpen size={15} />
				{:else}
					<PanelRightClose size={15} />
				{/if}
			</button>
		</div>

		<aside
			bind:this={layout.rightPanelHost}
			id="export-panel"
			class="surface side-panel export-panel"
			inert={layout.rightPanelCollapsed}
		>
			<div
				class="min-h-0 shrink-0 overflow-hidden"
				style:height={`${layout.rightCurvesPanelHeight}px`}
			>
				<CurveListPanel
					curves={model.curves}
					selectedCurveIdSet={model.selectedCurveIdSet}
					onSelectAllCurves={() =>
						editor.selection.selectCurves(model.curves.map((curve) => curve.id))}
					onClearCurveSelection={() => editor.selection.selectCurves([])}
					onRemoveSelectedCurve={editor.removeSelectedCurves}
					onClearCurves={editor.clearCurves}
					onToggleCurveSelection={editor.selection.toggleCurve}
				/>
			</div>
			<ExportPanel
				exportFormat={model.exportFormat}
				precision={model.precision}
				exportCode={model.exportCode}
				settingsHeight={layout.rightSettingsPanelHeight}
				resizing={layout.resizingRightSection}
				onResizeStart={layout.startRightSectionResize}
				onUpdateFormat={(v) => (model.exportFormat = v)}
				onUpdatePrecision={(v) => (model.precision = v)}
				onDownload={() => downloadExport(model)}
				onCopy={() => copyExport(model)}
			/>
		</aside>
	</div>
</main>
