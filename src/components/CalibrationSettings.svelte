<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Axis3d } from '@lucide/svelte';
	import type { Point } from '$lib/core/types';

	const axes = ['x', 'y'] as const;

	let {
		disabled,
		unitCanvasLength,
		axisUnits,
		showGrid,
		onUpdateAxisUnit,
		onUpdateShowGrid
	}: {
		disabled: boolean;
		unitCanvasLength: number;
		axisUnits: Point;
		showGrid: boolean;
		onUpdateAxisUnit: (axis: keyof Point, value: number) => void;
		onUpdateShowGrid: (value: boolean) => void;
	} = $props();
	const length = $derived(Number(unitCanvasLength.toFixed(1)));

	function handleUnitChange(axis: keyof Point, input: HTMLInputElement) {
		const value = input.valueAsNumber;
		if (Number.isFinite(value) && value > 0) onUpdateAxisUnit(axis, value);
		else input.value = String(axisUnits[axis]);
	}
</script>

<section class="space-y-3">
	<h2 class="section-title"><Axis3d size={16} />{$_('calibration.title')}</h2>
	<fieldset class="min-w-0" {disabled}>
		<legend class="mb-2 text-xs text-(--muted)">
			{$_('calibration.unitsPerLength', { values: { length } })}
		</legend>
		<div class="grid grid-cols-2 gap-3">
			{#each axes as axis (axis)}
				{@const name = axis.toUpperCase()}
				<label class="relative flex min-w-0 items-center">
					<span class="absolute left-3 font-semibold text-(--accent)">{name}</span>
					<input
						class="number-field w-full min-w-0 pl-7"
						aria-label={$_('calibration.axisUnits', { values: { axis: name } })}
						min="0"
						step="any"
						type="number"
						value={axisUnits[axis]}
						onchange={(event) => handleUnitChange(axis, event.currentTarget)}
					/>
				</label>
			{/each}
		</div>
	</fieldset>
	<label class="switch-row">
		<input
			checked={showGrid}
			onchange={(event) => onUpdateShowGrid((event.currentTarget as HTMLInputElement).checked)}
			type="checkbox"
		/>
		{$_('calibration.showGrid')}
	</label>
</section>
