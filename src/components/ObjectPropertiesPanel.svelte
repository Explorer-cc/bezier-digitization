<script lang="ts">
	import type { CanvasImage, CurvePath } from '$lib/core/types';
	import { Lock, Settings2, Unlock } from '@lucide/svelte';
	import { _ } from 'svelte-i18n';

	let {
		selectedImage,
		selectedCurves,
		selectedCurveObject,
		onStartImageOpacityEdit,
		onUpdateImageOpacity,
		onCommitImageOpacityEdit,
		onToggleImageLock,
		onFitImageToCanvas,
		onResetImageTransform,
		onRenameSelectedCurve,
		onUpdateSelectedCurveStyle,
		onUpdateSelectedCurveStrokeWidth,
		onCommitSelectedCurveStrokeWidth
	}: {
		selectedImage: CanvasImage | null;
		selectedCurves: CurvePath[];
		selectedCurveObject: CurvePath | null;
		onStartImageOpacityEdit: () => void;
		onUpdateImageOpacity: (value: number) => void;
		onCommitImageOpacityEdit: () => void;
		onToggleImageLock: () => void;
		onFitImageToCanvas: () => void;
		onResetImageTransform: () => void;
		onRenameSelectedCurve: (name: string) => void;
		onUpdateSelectedCurveStyle: (
			changes: Partial<Pick<CurvePath, 'stroke' | 'strokeWidth'>>,
			nextStatus: { key: string }
		) => void;
		onUpdateSelectedCurveStrokeWidth: (value: number) => void;
		onCommitSelectedCurveStrokeWidth: () => void;
	} = $props();

	let selectedCurveCount = $derived(selectedCurves.length);
	const selectedCurveCommonStroke = $derived(selectedCurves[0]?.stroke ?? '#111827');
	const selectedCurveCommonStrokeWidth = $derived(selectedCurves[0]?.strokeWidth ?? 0.4);
</script>

{#if selectedImage || selectedCurveCount}
	<section class="space-y-3">
		<h2 class="section-title"><Settings2 size={16} />{$_('objects.title')}</h2>
		{#if selectedImage}
			<div class="object-detail">
				<div class="truncate font-medium">{selectedImage.name}</div>
				<div class="mt-1 text-xs text-zinc-500">{$_('objects.referenceImage')}</div>
				<label class="slider-row mt-3">
					{$_('objects.opacity', { values: { value: Math.round(selectedImage.opacity * 100) } })}
					<input
						max="1"
						min="0.1"
						step="0.05"
						type="range"
						value={selectedImage.opacity}
						onpointerdown={onStartImageOpacityEdit}
						oninput={(event) =>
							onUpdateImageOpacity(Number((event.currentTarget as HTMLInputElement).value))}
						onchange={onCommitImageOpacityEdit}
					/>
				</label>
				<div class="mt-3 flex flex-wrap gap-1">
					<button
						class="action small"
						aria-pressed={selectedImage.locked}
						onclick={onToggleImageLock}
						type="button"
					>
						{#if selectedImage.locked}<Lock size={14} />{:else}<Unlock size={14} />{/if}
						{selectedImage.locked ? $_('objects.locked') : $_('objects.unlocked')}
					</button>
					<button class="action small" onclick={onFitImageToCanvas} type="button">
						{$_('objects.fitToCanvas')}
					</button>
					<button class="action small" onclick={onResetImageTransform} type="button">
						{$_('objects.resetTransform')}
					</button>
				</div>
			</div>
		{:else}
			<div class="object-detail">
				{#if selectedCurveCount > 1}
					<div class="font-medium">
						{$_('objects.selectedPaths', { values: { count: selectedCurveCount } })}
					</div>
				{/if}
				<div class="flex flex-wrap justify-between gap-x-2 text-xs leading-5 text-slate-600">
					<div>
						{$_('objects.bezierSegmentCount', {
							values: {
								count: selectedCurves.reduce((total, curve) => total + curve.segments.length, 0)
							}
						})}
					</div>
					{#if selectedCurveCount === 1 && selectedCurveObject}
						<div>
							{selectedCurveObject.closed ? $_('objects.closedPath') : $_('objects.openPath')}
						</div>
					{:else}
						<div>{$_('objects.batchEditPathStyle')}</div>
					{/if}
				</div>
				{#if selectedCurveCount === 1 && selectedCurveObject}
					<label class="field-row mt-3">
						{$_('objects.name')}
						<input
							class="h-8 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2"
							type="text"
							value={selectedCurveObject.name}
							onchange={(event) =>
								onRenameSelectedCurve((event.currentTarget as HTMLInputElement).value)}
						/>
					</label>
				{/if}
				<label class="field-row mt-3">
					{selectedCurveCount > 1 ? $_('objects.colorBatch') : $_('objects.color')}
					<input
						type="color"
						value={selectedCurveCommonStroke}
						onchange={(event) =>
							onUpdateSelectedCurveStyle(
								{ stroke: (event.currentTarget as HTMLInputElement).value },
								selectedCurveCount > 1
									? { key: 'status.pathColorBatchUpdated' }
									: { key: 'status.pathColorUpdated' }
							)}
					/>
				</label>
				<label class="slider-row mt-3">
					{selectedCurveCount > 1
						? $_('objects.strokeWidthBatch', { values: { value: selectedCurveCommonStrokeWidth } })
						: $_('objects.strokeWidth', { values: { value: selectedCurveCommonStrokeWidth } })}
					<input
						max="3"
						min="0.1"
						step="0.1"
						type="range"
						value={selectedCurveCommonStrokeWidth}
						oninput={(event) =>
							onUpdateSelectedCurveStrokeWidth(
								Number((event.currentTarget as HTMLInputElement).value)
							)}
						onchange={onCommitSelectedCurveStrokeWidth}
					/>
				</label>
			</div>
		{/if}
	</section>
{/if}

<style>
	.object-detail {
		border-radius: 12px;
		padding: 12px;
		background: var(--tint);
	}
</style>
