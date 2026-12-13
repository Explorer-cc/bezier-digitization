<script lang="ts">
	import type { CurvePath } from '$lib/core/types';
	import { Check, Layers, Spline, Trash2 } from '@lucide/svelte';
	import { _ } from 'svelte-i18n';

	let {
		curves,
		selectedCurveIdSet,
		onSelectAllCurves,
		onClearCurveSelection,
		onRemoveSelectedCurve,
		onClearCurves,
		onToggleCurveSelection
	}: {
		curves: CurvePath[];
		selectedCurveIdSet: ReadonlySet<string>;
		onSelectAllCurves: () => void;
		onClearCurveSelection: () => void;
		onRemoveSelectedCurve: () => void;
		onClearCurves: () => void;
		onToggleCurveSelection: (id: string) => void;
	} = $props();
</script>

<section class="curve-panel flex h-full min-h-0 flex-col overflow-hidden">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h2 class="section-title"><Layers size={16} />{$_('curves.title')}</h2>
		<div class="flex gap-1">
			<button
				class="action small"
				disabled={!curves.length || selectedCurveIdSet.size === curves.length}
				onclick={onSelectAllCurves}
				type="button"
			>
				{$_('curves.selectAll')}
			</button>
			<button
				class="action small"
				disabled={!selectedCurveIdSet.size}
				onclick={onClearCurveSelection}
				type="button"
			>
				{$_('curves.selectNone')}
			</button>
			<button
				class="action small danger"
				disabled={!selectedCurveIdSet.size}
				aria-label={$_('curves.deleteSelected')}
				onclick={onRemoveSelectedCurve}
				title={$_('curves.deleteSelected')}
				type="button"
			>
				<Trash2 size={15} />
			</button>
			<button
				class="action small danger"
				disabled={!curves.length}
				onclick={onClearCurves}
				type="button"
			>
				{$_('curves.clear')}
			</button>
		</div>
	</div>
	<p class="mt-2 text-xs text-slate-500">
		{selectedCurveIdSet.size
			? $_('curves.selectedCount', { values: { count: selectedCurveIdSet.size } })
			: $_('curves.noneSelected')}
	</p>
	<div class="mt-2 min-h-0 flex-1 overflow-y-auto">
		{#if curves.length}
			{#each curves as curve (curve.id)}
				{@const selected = selectedCurveIdSet.has(curve.id)}
				<button
					aria-pressed={selected}
					class="curve-row"
					onclick={() => onToggleCurveSelection(curve.id)}
					type="button"
				>
					<span class="flex min-w-0 items-center gap-2">
						<span aria-hidden="true" class="curve-swatch" style:background-color={curve.stroke}
						></span>
						<span class="truncate">{curve.name}</span>
					</span>
					<span class="flex shrink-0 items-center gap-2 text-xs">
						{#if selected}<Check size={14} />{/if}
						{$_('curves.segmentCount', { values: { count: curve.segments.length } })}
					</span>
				</button>
			{/each}
		{:else}
			<div class="empty-curves">
				<Spline size={25} strokeWidth={1.6} />
				<p class="text-sm font-medium">{$_('curves.empty')}</p>
				<p class="text-xs text-slate-500">{$_('curves.emptyHint')}</p>
			</div>
		{/if}
	</div>
</section>

<style>
	.curve-panel {
		padding: 16px 16px 8px;
	}

	.curve-row {
		width: 100%;
		padding: 9px;
		border-radius: 10px;
		margin-bottom: 3px;
	}

	.curve-swatch {
		width: 19px;
		height: 5px;
		flex-shrink: 0;
		border-radius: 4px;
		box-shadow: 0 0 0 1px #263a521a;
	}

	.empty-curves {
		display: grid;
		place-items: center;
		align-content: center;
		gap: 6px;
		min-height: 100%;
		padding: 8px;
		color: var(--muted);
		text-align: center;
	}
</style>
