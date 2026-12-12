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

<main class="flex h-screen flex-col overflow-hidden bg-zinc-100 text-zinc-950">
	<Header onSelectImageFile={(file) => runtime?.loadImage(file)} />

	<div class="grid min-h-0 flex-1" style:grid-template-columns={layout.workspaceGridColumns}>
		<aside
			class={`min-h-0 overflow-y-auto border-r border-zinc-300 bg-white p-4 ${
				layout.leftPanelCollapsed ? 'pointer-events-none invisible' : ''
			}`}
		>
			<Toolbar
				activeTool={model.activeTool}
				canUndo={model.canUndo}
				canRedo={model.canRedo}
				onSetTool={(mode) => runtime?.setTool(mode)}
				onUndo={() => editor.restore('undo')}
				onRedo={() => editor.restore('redo')}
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
				unitRealLength={model.coordinateSystem.unitRealLength}
				showGrid={model.showGrid}
				onUpdateUnitRealLength={editor.updateUnitRealLength}
				onUpdateShowGrid={editor.updateShowGrid}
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
		</aside>

		<div class="grid place-items-center border-r border-zinc-300 bg-zinc-100">
			<button
				class="grid h-7 w-7 place-items-center rounded border border-zinc-300 bg-white shadow-sm hover:bg-zinc-50"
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
			class={`border-r border-zinc-300 bg-zinc-100 transition-colors ${
				layout.leftPanelCollapsed
					? 'cursor-default opacity-60'
					: 'cursor-col-resize hover:bg-blue-200'
			} ${layout.resizingPanel === 'left' ? 'bg-blue-300' : ''}`}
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
			class={`border-l border-zinc-300 bg-zinc-100 transition-colors ${
				layout.rightPanelCollapsed
					? 'cursor-default opacity-60'
					: 'cursor-col-resize hover:bg-blue-200'
			} ${layout.resizingPanel === 'right' ? 'bg-blue-300' : ''}`}
			onpointerdown={(event) => layout.startPanelResize('right', event)}
		></div>

		<div class="grid place-items-center border-l border-zinc-300 bg-zinc-100">
			<button
				class="grid h-7 w-7 place-items-center rounded border border-zinc-300 bg-white shadow-sm hover:bg-zinc-50"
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
			class={`flex min-h-0 flex-col border-l border-zinc-300 bg-white ${
				layout.rightPanelCollapsed ? 'pointer-events-none invisible' : ''
			}`}
		>
			<div
				class="min-h-0 shrink-0 overflow-hidden"
				style:height={`${layout.rightCurvesPanelHeight}px`}
			>
				<CurveListPanel
					curves={model.curves}
					selectedCurveIds={model.selectedCurveIds}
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
