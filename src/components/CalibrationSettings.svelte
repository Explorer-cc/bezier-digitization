<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Axis3d } from '@lucide/svelte';

	let {
		unitRealLength,
		showGrid,
		onUpdateUnitRealLength,
		onUpdateShowGrid
	}: {
		unitRealLength: number;
		showGrid: boolean;
		onUpdateUnitRealLength: (value: number) => void;
		onUpdateShowGrid: (value: boolean) => void;
	} = $props();
</script>

<section class="space-y-3">
	<h2 class="section-title"><Axis3d size={16} />{$_('calibration.title')}</h2>
	<label class="field-row">
		{$_('calibration.unitRealLength')}
		<input
			class="number-field"
			min="0.0001"
			onchange={(event) =>
				onUpdateUnitRealLength((event.currentTarget as HTMLInputElement).valueAsNumber)}
			step="0.1"
			type="number"
			value={unitRealLength}
		/>
	</label>
	<label class="switch-row">
		<input
			checked={showGrid}
			onchange={(event) => onUpdateShowGrid((event.currentTarget as HTMLInputElement).checked)}
			type="checkbox"
		/>
		{$_('calibration.showGrid')}
	</label>
</section>
